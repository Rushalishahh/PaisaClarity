import { useCallback, useMemo, useRef, useState } from 'react'
import { ToastContext } from './ToastContext'
import { AlertIcon, CheckCircleIcon, InfoIcon, XIcon } from './Icons'

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idCounter = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (message, kind) => {
      const id = ++idCounter.current
      setToasts((prev) => [...prev, { id, message, kind }])
      setTimeout(() => dismiss(id), 4000)
    },
    [dismiss],
  )

  const toast = useMemo(
    () => ({
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error'),
      info: (message) => push(message, 'info'),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-[calc(100vw-2rem)] pointer-events-none">
        {toasts.map((t) => {
          const isErr = t.kind === 'error'
          const isInfo = t.kind === 'info'
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 shadow-lg border bg-[#FFFFFF] text-sm font-medium text-[#172B26] transition-all ${
                isErr
                  ? 'border-[#DC2626]/30'
                  : isInfo
                    ? 'border-[#E4E7EC]'
                    : 'border-[#047857]/30'
              }`}
            >
              {t.kind === 'success' && (
                <CheckCircleIcon className="w-4 h-4 shrink-0 text-[#047857]" />
              )}
              {isErr && <AlertIcon className="w-4 h-4 shrink-0 text-[#DC2626]" />}
              {isInfo && <InfoIcon className="w-4 h-4 shrink-0 text-[#667085]" />}
              <span className="leading-snug">{t.message}</span>
              <button
                onClick={() => dismiss(t.id)}
                className="ml-2 p-1 rounded-md text-[#667085] hover:text-[#172B26] hover:bg-[#F6F8FA] transition-colors"
                aria-label="Dismiss notification"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
