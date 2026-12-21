"""FastAPI routes for PaisaClarity Secure AI Financial Copilot (Phase 9)."""

import datetime as dt
import os
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from auth_dependency import get_current_user
from database import get_db
from models import User, AIConversation, AIMessage
from schemas import (
    AIChatRequest,
    AIChatResponse,
    AIConversationResponse,
    AIConversationDetailResponse,
    AIMessageResponse,
)
from ai.orchestrator import run_copilot_turn
from ai.provider import get_llm_provider
from rate_limiter import limiter

router = APIRouter(prefix="/ai", tags=["ai-copilot"])


def get_ai_chat_rate_limit() -> str:
    """Read AI chat rate limit from environment or default to 15/minute."""
    return os.getenv("RATE_LIMIT_AI_CHAT", "15/minute").strip()


@router.post("/chat", response_model=AIChatResponse)
@limiter.limit(get_ai_chat_rate_limit)
def chat_with_copilot(
    request: Request,
    req: AIChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Chat with the AI Financial Copilot with conversation persistence, rate limiting, and secure tool execution."""
    if not req.prompt or not req.prompt.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prompt cannot be empty.",
        )
    if len(req.prompt) > 2000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prompt cannot exceed 2000 characters.",
        )

    conversation = None
    if req.conversation_id:
        conversation = (
            db.query(AIConversation)
            .filter(
                AIConversation.id == req.conversation_id,
                AIConversation.user_id == current_user.id,
            )
            .first()
        )
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
    else:
        # Create a new conversation with a descriptive title from first prompt
        title_snippet = req.prompt.strip()
        if len(title_snippet) > 40:
            title_snippet = title_snippet[:37] + "..."
        conversation = AIConversation(
            user_id=current_user.id,
            title=title_snippet or "Financial Discussion",
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    # Load recent conversation history (last 10 messages for context)
    recent_msgs = (
        db.query(AIMessage)
        .filter(AIMessage.conversation_id == conversation.id)
        .order_by(AIMessage.created_at.desc())
        .limit(10)
        .all()
    )
    # Reverse to chronological order
    history = [{"role": m.role, "content": m.content} for m in reversed(recent_msgs)]

    # Persist user prompt in database
    user_msg = AIMessage(
        conversation_id=conversation.id,
        user_id=current_user.id,
        role="user",
        content=req.prompt,
    )
    db.add(user_msg)
    db.commit()

    # Execute orchestrator
    result = run_copilot_turn(
        user_prompt=req.prompt,
        db=db,
        user=current_user,
        conversation_history=history,
    )

    # Persist assistant's response with tool executions log
    assistant_msg = AIMessage(
        conversation_id=conversation.id,
        user_id=current_user.id,
        role="assistant",
        content=result.content,
        tool_calls=result.tool_executions if result.tool_executions else None,
    )
    db.add(assistant_msg)

    # Update conversation's updated_at timestamp
    conversation.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()

    return AIChatResponse(
        conversation_id=conversation.id,
        title=conversation.title,
        response=result.content,
        tool_calls=result.tool_executions,
        is_mock=result.is_mock,
    )


@router.get("/conversations", response_model=list[AIConversationResponse])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all AI conversations for the logged-in user."""
    conversations = (
        db.query(AIConversation)
        .filter(AIConversation.user_id == current_user.id)
        .order_by(AIConversation.updated_at.desc())
        .all()
    )

    results = []
    for c in conversations:
        msg_count = db.query(AIMessage).filter(AIMessage.conversation_id == c.id).count()
        results.append(
            AIConversationResponse(
                id=c.id,
                title=c.title,
                is_archived=c.is_archived,
                created_at=c.created_at,
                updated_at=c.updated_at,
                message_count=msg_count,
            )
        )
    return results


@router.get("/conversations/{conversation_id}", response_model=AIConversationDetailResponse)
def get_conversation_detail(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve full message history for a specific conversation."""
    conv = (
        db.query(AIConversation)
        .filter(
            AIConversation.id == conversation_id,
            AIConversation.user_id == current_user.id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )

    messages = (
        db.query(AIMessage)
        .filter(AIMessage.conversation_id == conv.id)
        .order_by(AIMessage.created_at.asc())
        .all()
    )

    is_mock_mode = bool(getattr(get_llm_provider(), "is_mock", False))
    msg_responses = [
        AIMessageResponse(
            id=m.id,
            conversation_id=m.conversation_id,
            role=m.role,
            content=m.content,
            tool_calls=m.tool_calls,
            is_mock=m.role == "assistant" and (is_mock_mode or "[Mock AI" in (m.content or "")),
            created_at=m.created_at,
        )
        for m in messages
    ]

    return AIConversationDetailResponse(
        id=conv.id,
        title=conv.title,
        is_archived=conv.is_archived,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=msg_responses,
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a conversation and all its messages."""
    conv = (
        db.query(AIConversation)
        .filter(
            AIConversation.id == conversation_id,
            AIConversation.user_id == current_user.id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )

    db.delete(conv)
    db.commit()
    return {"message": "Conversation deleted successfully"}

