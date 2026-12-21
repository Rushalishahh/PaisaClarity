import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

let lastOutsideFocus = null
let listenerAttached = false

function ensureOutsideFocusTracker() {
  if (listenerAttached || typeof document === 'undefined') return
  listenerAttached = true
  document.addEventListener(
    'focusin',
    (e) => {
      const target = e.target
      if (target instanceof HTMLElement && !target.closest('[role="dialog"][aria-modal="true"]')) {
        lastOutsideFocus = target
      }
    },
    true
  )
}

function getFocusableElements(container) {
  if (!container) return []
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  )
}

export function useDialogAccessibility({ open, containerRef, onClose, lockScroll = false }) {
  ensureOutsideFocusTracker()
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined

    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previouslyFocused =
      active && !active.closest('[role="dialog"][aria-modal="true"]') ? active : lastOutsideFocus

    const prevOverflow = lockScroll ? document.body.style.overflow : null
    if (lockScroll) {
      document.body.style.overflow = 'hidden'
    }

    const container = containerRef.current
    if (container && !container.contains(document.activeElement)) {
      const focusables = getFocusableElements(container)
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        container.focus()
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current?.()
        return
      }
      if (e.key !== 'Tab') return

      const box = containerRef.current
      if (!box) return
      const focusables = getFocusableElements(box)
      if (focusables.length === 0) {
        e.preventDefault()
        return
      }

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey) {
        if (!box.contains(document.activeElement) || document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else if (!box.contains(document.activeElement) || document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (lockScroll && prevOverflow !== null) {
        document.body.style.overflow = prevOverflow
      }
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus()
      }
    }
  }, [open, containerRef, lockScroll])
}
