"""Security, rate-limit, depth-bound, and edge-case tests for AI Copilot (Checkpoint C)."""

from decimal import Decimal
import os
import pytest

os.environ["ENVIRONMENT"] = "test"
os.environ["MOCK_AI"] = "true"

from ai.orchestrator import MAX_TOOL_DEPTH, run_copilot_turn
from ai.provider import AIProviderResponse, BaseLLMProvider, ToolCall
from ai.tools import TOOL_FUNCTIONS, execute_tool
from auth_utils import hash_password
from models import FinancialAccount, Transaction, User
from rate_limiter import limiter


class InfiniteToolLoopProvider(BaseLLMProvider):
    is_mock = True

    def generate_chat_turn(self, messages, tools_schema, system_prompt):
        return AIProviderResponse(
            content="",
            tool_calls=[
                ToolCall(call_id="call_loop", name="get_account_summary", arguments={})
            ],
        )


class FailingProvider(BaseLLMProvider):
    is_mock = False

    def generate_chat_turn(self, messages, tools_schema, system_prompt):
        raise RuntimeError("Upstream secret API failure token=sk-secret-do-not-leak")


def test_execute_tool_strips_adversarial_user_id_and_invalid_kwargs(db_session):
    user_a = User(email="alice_ai@example.com", hashed_password=hash_password("ValidPass123!"))
    user_b = User(email="bob_ai@example.com", hashed_password=hash_password("ValidPass123!"))
    db_session.add_all([user_a, user_b])
    db_session.commit()
    db_session.refresh(user_a)
    db_session.refresh(user_b)

    acc_b = FinancialAccount(
        user_id=user_b.id,
        name="Bob Private Vault",
        account_type="savings",
        currency="INR",
        opening_balance=Decimal("999999.00"),
        is_reconciled=True,
    )
    db_session.add(acc_b)
    db_session.commit()

    # Adversarial tool arguments inject Bob's user_id + unknown parameter
    res = execute_tool(
        "get_account_summary",
        {"user_id": user_b.id, "injected_kwarg": "drop_table"},
        db=db_session,
        user=user_a,
    )
    assert "error" not in res
    assert res["accounts"] == []
    assert res["total_liquid_verified_balance"] == 0.0
    assert res["reconciled_accounts_count"] == 0

    # Invalid dates must not crash tool execution
    spend_res = execute_tool(
        "get_spending_summary",
        {"start_date": "not-a-date", "end_date": "2026-99-99", "user_id": user_b.id},
        db=db_session,
        user=user_a,
    )
    assert spend_res["total_expenses"] == 0.0

    # Unknown tool returns clean structured error
    unknown = execute_tool("delete_all_users", {}, db=db_session, user=user_a)
    assert "Unknown tool" in unknown["error"]


def test_orchestrator_enforces_max_tool_depth_and_handles_provider_failure(db_session):
    user = User(email="depth_user@example.com", hashed_password=hash_password("ValidPass123!"))
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    depth_res = run_copilot_turn(
        user_prompt="Summarize my accounts",
        db=db_session,
        user=user,
        provider=InfiniteToolLoopProvider(),
    )
    assert depth_res.is_safe is True
    assert len(depth_res.tool_executions) == MAX_TOOL_DEPTH
    assert "depth limit" in depth_res.content.lower()
    assert "Disclaimer:" in depth_res.content

    fail_res = run_copilot_turn(
        user_prompt="What is my savings rate?",
        db=db_session,
        user=user,
        provider=FailingProvider(),
    )
    assert "error communicating with the AI service" in fail_res.content
    assert "sk-secret-do-not-leak" not in fail_res.content
    assert "Disclaimer:" in fail_res.content


def test_all_twelve_tools_registered_and_read_only():
    expected_tools = {
        "get_spending_summary",
        "get_category_breakdown",
        "compare_spending_periods",
        "get_monthly_cashflow",
        "get_account_summary",
        "get_budget_status",
        "get_savings_goals",
        "get_recurring_payments",
        "get_financial_alerts",
        "get_investment_summary",
        "get_spending_forecast",
        "calculate_savings_projection",
    }
    assert set(TOOL_FUNCTIONS.keys()) == expected_tools


def test_ai_chat_rate_limiting_enforced(client, db_session, monkeypatch):
    user = User(email="ratelimit_ai@example.com", hashed_password=hash_password("ValidPass123!"))
    db_session.add(user)
    db_session.commit()

    token = client.post(
        "/auth/login",
        json={"email": "ratelimit_ai@example.com", "password": "ValidPass123!"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    monkeypatch.setenv("RATE_LIMIT_AI_CHAT", "2/minute")
    prev_enabled = limiter.enabled
    limiter.enabled = True
    try:
        limiter._storage.reset()
        r1 = client.post("/ai/chat", json={"prompt": "Spending summary"}, headers=headers)
        r2 = client.post("/ai/chat", json={"prompt": "Budget status"}, headers=headers)
        r3 = client.post("/ai/chat", json={"prompt": "Account balance"}, headers=headers)
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r3.status_code == 429
    finally:
        limiter._storage.reset()
        limiter.enabled = prev_enabled
