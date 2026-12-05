import { useEffect } from 'react'
import { AlertIcon, XIcon } from '../Icons'

const BUTTON_VARIANTS = {
  primary: 'bg-[#047857] hover:bg-[#064E3B] text-white border border-transparent shadow-xs',
  secondary: 'bg-[#FFFFFF] hover:bg-[#F6F8FA] text-[#172B26] border border-[#E4E7EC] shadow-xs',
  soft: 'bg-[#E7F5EE] hover:bg-[#D1EBDF] text-[#064E3B] border border-[#047857]/15',
  ghost: 'bg-transparent hover:bg-[#F6F8FA] text-[#667085] hover:text-[#172B26] border border-transparent',
  danger: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-transparent shadow-xs',
  'danger-outline': 'bg-[#FFFFFF] hover:bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/30',
}

const BUTTON_SIZES = {
  sm: 'px-2.5 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-3.5 py-2 text-sm rounded-lg gap-2',
  lg: 'px-4 py-2.5 text-sm rounded-xl gap-2',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap ${
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary
      } ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function IconButton({
  children,
  variant = 'ghost',
  size = 'sm',
  label,
  className = '',
  type = 'button',
  ...props
}) {
  const pad = size === 'md' ? 'p-2 rounded-lg' : 'p-1.5 rounded-lg'
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 disabled:opacity-50 ${
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.ghost
      } ${pad} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function PageHeader({ title, description, badge, actions, className = '' }) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E4E7EC] ${className}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#172B26]">{title}</h1>
          {badge}
        </div>
        {description && <p className="text-sm text-[#667085] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  )
}

export function SurfaceCard({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
  noPadding = false,
}) {
  return (
    <section className={`min-w-0 bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
      {(title || action || subtitle) && (
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-[#172B26] tracking-tight">{title}</h2>}
            {subtitle && <p className="text-xs text-[#667085] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={`${noPadding ? '' : 'p-5'} ${bodyClassName}`}>{children}</div>
    </section>
  )
}

export function MetricCard({
  label,
  value,
  subtext,
  tone = 'default',
  icon,
  badge,
  footer,
  className = '',
}) {
  const valueTone =
    tone === 'positive'
      ? 'text-[#047857]'
      : tone === 'danger'
        ? 'text-[#DC2626]'
        : tone === 'warning'
          ? 'text-[#D97706]'
          : 'text-[#172B26]'

  return (
    <div className={`min-w-0 bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between ${className}`}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#667085]">{label}</span>
          {icon ? (
            <span className="w-7 h-7 rounded-lg bg-[#F6F8FA] border border-[#E4E7EC] flex items-center justify-center text-[#667085]">
              {icon}
            </span>
          ) : (
            badge
          )}
        </div>
        <div className={`mt-2 text-xl sm:text-2xl font-semibold tracking-tight tabular-nums ${valueTone}`}>
          {value}
        </div>
        {subtext && <p className="text-xs text-[#667085] mt-1 leading-relaxed">{subtext}</p>}
      </div>
      {footer && <div className="mt-3 pt-2.5 border-t border-[#E4E7EC] text-xs">{footer}</div>}
    </div>
  )
}

const BADGE_VARIANTS = {
  neutral: 'bg-[#F6F8FA] text-[#475467] border-[#E4E7EC]',
  primary: 'bg-[#E7F5EE] text-[#064E3B] border-[#047857]/20',
  success: 'bg-[#E7F5EE] text-[#047857] border-[#047857]/25',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]/30',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
}

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
    >
      {children}
    </span>
  )
}

export function ProgressBar({ value = 0, tone = 'primary', className = '' }) {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0))
  const fill =
    tone === 'danger'
      ? 'bg-[#DC2626]'
      : tone === 'warning'
        ? 'bg-[#D97706]'
        : 'bg-[#047857]'
  return (
    <div className={`w-full h-2 rounded-full bg-[#E4E7EC] overflow-hidden ${className}`}>
      <div className={`h-full rounded-full transition-all duration-300 ${fill}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

export function FieldGroup({ label, htmlFor, hint, error, required = false, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="block text-xs font-medium text-[#172B26] mb-1.5">
          {label}
          {required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && <p className="text-xs text-[#DC2626] mt-1">{error}</p>}
      {!error && hint && <p className="text-xs text-[#667085] mt-1">{hint}</p>}
    </div>
  )
}

const CONTROL_BASE =
  'w-full bg-[#FFFFFF] border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-[#172B26] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/15 transition-colors disabled:bg-[#F6F8FA] disabled:text-[#667085]'

export function Input({ className = '', ...props }) {
  return <input className={`${CONTROL_BASE} ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={`${CONTROL_BASE} ${className}`} {...props}>
      {children}
    </select>
  )
}

export function FilterBar({ children, className = '' }) {
  return (
    <div className={`bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
      {children}
    </div>
  )
}

export function DataTable({ children, className = '' }) {
  return (
    <div className={`bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden ${className}`}>
      {children}
    </div>
  )
}

export function ChartCard({ title, subtitle, action, children, className = '' }) {
  return (
    <SurfaceCard title={title} subtitle={subtitle} action={action} className={className} bodyClassName="overflow-hidden">
      {children}
    </SurfaceCard>
  )
}

export function Modal({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', children }) {
  useEffect(() => {
    if (!open) return undefined
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#172B26]/40 backdrop-blur-[1px] p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`bg-[#FFFFFF] border border-[#E4E7EC] rounded-xl shadow-xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#172B26]">{title}</h3>
            {subtitle && <p className="text-xs text-[#667085] mt-0.5">{subtitle}</p>}
          </div>
          <IconButton label="Close dialog" onClick={onClose}>
            <XIcon className="w-4 h-4" />
          </IconButton>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, subtitle, maxWidth = 'max-w-xl', children }) {
  useEffect(() => {
    if (!open) return undefined
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[90] flex justify-end bg-[#172B26]/40 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`bg-[#FFFFFF] border-l border-[#E4E7EC] shadow-2xl w-full ${maxWidth} h-full flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-base font-semibold text-[#172B26]">{title}</h3>
            {subtitle && <p className="text-xs text-[#667085] mt-0.5">{subtitle}</p>}
          </div>
          <IconButton label="Close drawer" onClick={onClose}>
            <XIcon className="w-4 h-4" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[#667085] leading-relaxed">{message}</p>
      <div className="flex justify-end gap-2.5 mt-6">
        <Button variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-[#E4E7EC]/70 ${className}`} />
}

export function EmptyPanel({ icon, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center text-center py-12 px-6 ${className}`}>
      {icon && (
        <div className="w-11 h-11 rounded-xl bg-[#E7F5EE] text-[#047857] flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#172B26]">{title}</h3>
      {description && <p className="text-sm text-[#667085] mt-1 max-w-md leading-relaxed">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorPanel({ message, action, className = '' }) {
  return (
    <div className={`rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626] flex items-start justify-between gap-3 ${className}`}>
      <div className="flex items-start gap-2.5">
        <AlertIcon className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{message}</span>
      </div>
      {action}
    </div>
  )
}

