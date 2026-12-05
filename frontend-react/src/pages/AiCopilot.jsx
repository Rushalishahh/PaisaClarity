import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api'
import AppShell from '../components/AppShell'
import {
  AccountsIcon,
  BudgetsIcon,
  ChevronDownIcon,
  CopilotIcon,
  GoalsIcon,
  InvestmentsIcon,
  PanelCollapseIcon,
  PanelExpandIcon,
  PlusIcon,
  RecurringIcon,
  ReportsIcon,
  SendIcon,
  ShieldCheckIcon,
  TrashIcon,
  XIcon,
} from '../components/Icons'
import { SafeMarkdown, ToolResultCard } from '../components/copilot/CopilotVisuals'
import { Badge, Button, ConfirmDialog, ErrorPanel, IconButton } from '../components/ds'
import { getHumanToolLabel, splitCopilotDisclaimer } from '../utils/copilotHelpers'

const PROMPT_SUGGESTIONS = [
  {
    title: 'Spending Summary',
    prompt: 'How much did I spend and earn recently? What is my savings rate?',
    Icon: ReportsIcon,
  },
  {
    title: 'Budget Status',
    prompt: 'Am I on track with my monthly budget limit?',
    Icon: BudgetsIcon,
  },
  {
    title: 'Recurring Bills',
    prompt: 'What recurring bills and subscriptions do I have coming up?',
    Icon: RecurringIcon,
  },
  {
    title: 'Account Balances',
    prompt: 'What are my verified account balances and total liquid savings?',
    Icon: AccountsIcon,
  },
  {
    title: 'Spending Forecast',
    prompt: 'What is my spending forecast for the rest of this month?',
    Icon: InvestmentsIcon,
  },
  {
    title: 'Goal Projection',
    prompt: 'If I want to reach a goal of 100000 saving 5000 a month, how many months will it take?',
    Icon: GoalsIcon,
  },
]

export default function AiCopilot() {
  const [conversations, setConversations] = useState([])
  const [activeConvId, setActiveConvId] = useState(null)
  const [messages, setMessages] = useState([])
  const [inputPrompt, setInputPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [historyCollapsed, setHistoryCollapsed] = useState(false)
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)
  const [deleteConvTarget, setDeleteConvTarget] = useState(null)
  const [openTechDetails, setOpenTechDetails] = useState({})

  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    let ignore = false
    api('/ai/conversations')
      .then((data) => {
        if (!ignore) {
          setConversations(data || [])
          if (data && data.length > 0) {
            setActiveConvId(data[0].id)
          }
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load conversations')
        }
      })
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    if (!activeConvId) return
    let ignore = false
    api(`/ai/conversations/${activeConvId}`)
      .then((data) => {
        if (!ignore) {
          setMessages(data.messages || [])
          setError(null)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof ApiError ? err.message : 'Failed to load message history')
        }
      })
    return () => {
      ignore = true
    }
  }, [activeConvId])

  async function handleSendMessage(promptToSend) {
    const text = (promptToSend || inputPrompt).trim()
    if (!text || loading) return

    setInputPrompt('')
    setError(null)

    const tempUserMsg = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])
    setLoading(true)

    try {
      const res = await api('/ai/chat', {
        method: 'POST',
        body: {
          prompt: text,
          conversation_id: activeConvId || undefined,
        },
      })

      const assistantMsg = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.response,
        tool_calls: res.tool_calls || [],
        is_mock: Boolean(res.is_mock),
        created_at: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, assistantMsg])

      if (!activeConvId && res.conversation_id) {
        setActiveConvId(res.conversation_id)
      }

      api('/ai/conversations')
        .then((data) => setConversations(data || []))
        .catch(() => {})
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to get response from AI Copilot')
    } finally {
      setLoading(false)
    }
  }

  function handleNewChat() {
    setActiveConvId(null)
    setMessages([])
    setError(null)
    setInputPrompt('')
  }

  async function handleConfirmDeleteConversation() {
    if (!deleteConvTarget) return
    const convId = deleteConvTarget
    setDeleteConvTarget(null)
    try {
      await api(`/ai/conversations/${convId}`, { method: 'DELETE' })
      setConversations((prev) => prev.filter((c) => c.id !== convId))
      if (activeConvId === convId) {
        handleNewChat()
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete conversation')
    }
  }

  function toggleTechDetails(msgId) {
    setOpenTechDetails((prev) => ({ ...prev, [msgId]: !prev[msgId] }))
  }

  const conversationListContent = (
    <>
      <div className="p-3.5 border-b border-[#E4E7EC] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-[#E7F5EE] text-[#047857] flex items-center justify-center">
            <CopilotIcon className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-semibold text-[#172B26] uppercase tracking-wider">Discussions</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileHistoryOpen(false)}
          className="lg:hidden p-1 rounded-md text-[#667085] hover:text-[#172B26]"
          aria-label="Close discussions"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 shrink-0">
        <Button
          variant="soft"
          className="w-full"
          size="sm"
          onClick={() => {
            handleNewChat()
            setMobileHistoryOpen(false)
          }}
        >
          <PlusIcon className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
        {conversations.length === 0 ? (
          <p className="text-xs text-[#667085] text-center py-8 px-2">
            Start a new conversation to save your financial analysis threads.
          </p>
        ) : (
          conversations.map((c) => {
            const isActive = c.id === activeConvId
            return (
              <div
                key={c.id}
                onClick={() => {
                  setActiveConvId(c.id)
                  setMobileHistoryOpen(false)
                }}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#E7F5EE] text-[#064E3B] font-semibold'
                    : 'text-[#667085] hover:bg-[#F6F8FA] hover:text-[#172B26]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate">{c.title || 'Financial Inquiry'}</div>
                  <div className="text-[10px] opacity-75 mt-0.5 tabular-nums">
                    {c.message_count || 0} messages
                  </div>
                </div>
                <IconButton
                  label="Delete conversation"
                  variant="danger-outline"
                  className="border-0 opacity-70 md:opacity-0 group-hover:opacity-100 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteConvTarget(c.id)
                  }}
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            )
          })
        )}
      </div>
    </>
  )

  return (
    <AppShell surface="light" fullHeight>
      <div className="max-w-[1380px] w-full mx-auto flex-1 min-h-[540px] flex gap-4 overflow-hidden">
        {/* Desktop Collapsible Discussions Rail (>= lg so tablet 768px stays spacious) */}
        {!historyCollapsed && (
          <aside className="hidden lg:flex flex-col w-72 shrink-0 bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
            {conversationListContent}
          </aside>
        )}

        {/* Mobile & Tablet Discussions Drawer */}
        {mobileHistoryOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex bg-[#172B26]/40 backdrop-blur-[1px]"
            onClick={() => setMobileHistoryOpen(false)}
          >
            <div
              className="w-72 max-w-[85vw] h-full bg-[#FFFFFF] border-r border-[#E4E7EC] flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {conversationListContent}
            </div>
          </div>
        )}

        {/* Main Chat Surface */}
        <div className="flex-1 flex flex-col bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden min-w-0">
          {/* Header Bar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#E4E7EC] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                aria-label="Open chat history"
                className="lg:hidden p-1.5 rounded-lg border border-[#E4E7EC] text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA]"
              >
                <PanelExpandIcon className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setHistoryCollapsed((c) => !c)}
                aria-label={historyCollapsed ? 'Show discussions sidebar' : 'Hide discussions sidebar'}
                title={historyCollapsed ? 'Show discussions sidebar' : 'Hide discussions sidebar'}
                className="hidden lg:inline-flex p-1.5 rounded-lg border border-[#E4E7EC] text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
              >
                {historyCollapsed ? <PanelExpandIcon className="w-4 h-4" /> : <PanelCollapseIcon className="w-4 h-4" />}
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-semibold text-[#172B26] truncate">PaisaClarity Copilot</h1>
                  <Badge variant="primary">
                    <ShieldCheckIcon className="w-3 h-3" />
                    <span>Read-Only &amp; Verified</span>
                  </Badge>
                </div>
                <p className="text-xs text-[#667085] hidden sm:block">
                  Answers grounded directly in your recorded accounts, budgets, goals, and transactions.
                </p>
              </div>
            </div>

            {messages.length > 0 && (
              <Button variant="secondary" size="sm" onClick={handleNewChat}>
                Reset Chat
              </Button>
            )}
          </div>

          {error && (
            <div className="px-4 pt-3 shrink-0">
              <ErrorPanel
                message={error}
                action={
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    className="text-xs font-medium hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                }
              />
            </div>
          )}

          {/* Message Stream or Empty Welcome State */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F6F8FA]/60 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center py-6">
                <div className="w-12 h-12 rounded-2xl bg-[#E7F5EE] border border-[#047857]/20 text-[#047857] flex items-center justify-center mb-4">
                  <CopilotIcon className="w-6 h-6" />
                </div>
                <h2 className="text-lg sm:text-xl font-semibold text-[#172B26]">
                  Ask anything about your finances
                </h2>
                <p className="text-sm text-[#667085] mt-1.5 mb-6 max-w-lg leading-relaxed">
                  PaisaClarity Copilot queries read-only server tools to compute exact totals for spending, budgets, recurring bills, goals, and forecasts.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full text-left">
                  {PROMPT_SUGGESTIONS.map(({ title, prompt, Icon }) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#E4E7EC] hover:border-[#047857] hover:shadow-sm text-left transition-all group"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="w-7 h-7 rounded-lg bg-[#E7F5EE] text-[#047857] flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-[#172B26] group-hover:text-[#047857]">
                          {title}
                        </span>
                      </div>
                      <p className="text-xs text-[#667085] line-clamp-2 leading-relaxed">{prompt}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user'
                const showMockBadge = !isUser && (m.is_mock || (m.content || '').includes('[Mock AI'))
                const formatted = isUser ? { body: m.content, disclaimer: '' } : splitCopilotDisclaimer(m.content)
                const toolCalls = !isUser && Array.isArray(m.tool_calls) ? m.tool_calls : []
                const techOpen = Boolean(openTechDetails[m.id])

                if (isUser) {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[70%] rounded-2xl rounded-br-sm bg-[#047857] text-white px-4 py-3 text-sm leading-relaxed shadow-xs">
                        <p className="whitespace-pre-wrap">{m.content}</p>
                        <div className="mt-1.5 text-[10px] text-white/75 text-right tabular-nums">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  )
                }

                return (
                  <div key={m.id} className="flex justify-start">
                    <div className="max-w-[92%] sm:max-w-[82%] rounded-2xl rounded-bl-sm bg-[#FFFFFF] border border-[#E4E7EC] px-4 py-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
                      {/* Trust, Mode & Human-Readable Tool Status Strip */}
                      {(showMockBadge || toolCalls.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b border-[#E4E7EC]">
                          {showMockBadge && (
                            <Badge variant="warning">Mock AI (Offline Demo)</Badge>
                          )}
                          {toolCalls.map((tc, idx) => (
                            <Badge key={idx} variant="primary">
                              {getHumanToolLabel(tc.tool_name)}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {/* Primary Verified Response Narrative (Safe Markdown) */}
                      <SafeMarkdown content={formatted.body} />

                      {/* Validated Structured Tool Visuals */}
                      {toolCalls.map((tc, idx) => (
                        <ToolResultCard key={idx} toolCall={tc} />
                      ))}

                      {/* Expandable Technical Details Section */}
                      {toolCalls.length > 0 && (
                        <div className="pt-1">
                          <button
                            type="button"
                            aria-expanded={techOpen}
                            onClick={() => toggleTechDetails(m.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#667085] hover:text-[#172B26]"
                          >
                            <ChevronDownIcon className={`w-3 h-3 transition-transform ${techOpen ? 'rotate-180' : ''}`} />
                            <span>Technical details ({toolCalls.length} tool{toolCalls.length === 1 ? '' : 's'})</span>
                          </button>

                          {techOpen && (
                            <div className="mt-2 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] p-3 space-y-2 text-[11px] font-mono text-[#475467] overflow-x-auto">
                              {toolCalls.map((tc, idx) => (
                                <div key={idx} className="border-b border-[#E4E7EC] last:border-0 pb-2 last:pb-0">
                                  <div className="font-semibold text-[#064E3B]">{tc.tool_name}</div>
                                  {tc.arguments && Object.keys(tc.arguments).length > 0 && (
                                    <div className="text-[#667085] mt-0.5">
                                      args: {JSON.stringify(tc.arguments)}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Clean Disclaimer & Timestamp Footer */}
                      <div className="pt-2 border-t border-[#E4E7EC] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                        {formatted.disclaimer ? (
                          <p className="text-[11px] text-[#667085] leading-relaxed">{formatted.disclaimer}</p>
                        ) : (
                          <span />
                        )}
                        <span className="text-[10px] text-[#98A2B3] tabular-nums shrink-0">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-[#FFFFFF] border border-[#E4E7EC] text-[#667085] rounded-2xl rounded-bl-sm px-4 py-3 text-xs flex items-center gap-2 shadow-xs">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#047857] animate-pulse" />
                  <span>Querying verified financial records…</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3.5 sm:px-5 border-t border-[#E4E7EC] bg-[#FFFFFF] shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSendMessage()
              }}
              className="flex items-center gap-2.5"
            >
              <input
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                placeholder="Ask about spending, budgets, savings goals, or recurring bills..."
                disabled={loading}
                className="flex-1 bg-[#F6F8FA] border border-[#E4E7EC] text-[#172B26] rounded-xl px-3.5 py-2.5 text-sm placeholder:text-[#98A2B3] focus:outline-none focus:bg-[#FFFFFF] focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/15 transition-colors disabled:opacity-60"
              />
              <Button type="submit" disabled={loading || !inputPrompt.trim()} size="lg">
                <span>Send</span>
                <SendIcon className="w-4 h-4" />
              </Button>
            </form>
            <p className="text-[11px] text-[#667085] text-center mt-2">
              PaisaClarity Copilot summarizes figures computed from your ledger and accounts. Informational only, not certified financial advice.
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteConvTarget !== null}
        title="Delete conversation?"
        message="This conversation and its message history will be permanently deleted."
        confirmLabel="Delete"
        danger
        onConfirm={handleConfirmDeleteConversation}
        onCancel={() => setDeleteConvTarget(null)}
      />
    </AppShell>
  )
}
