/* Uniform 24x24 Lucide-style stroke icons (zero external icon library dependency). */

import { getCategoryMeta } from '../utils/categories'

function Svg({ children, className = 'w-5 h-5', strokeWidth = 1.75 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function CheckIcon({ className = 'w-5 h-5' }) {
  return (
    <Svg className={className}>
      <path d="M20 6 9 17l-5-5" />
    </Svg>
  )
}

export function CheckCircleIcon({ className = 'w-5 h-5' }) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  )
}

export function AlertIcon({ className = 'w-5 h-5' }) {
  return (
    <Svg className={className}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </Svg>
  )
}

export function XIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Svg>
  )
}

export function InfoIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </Svg>
  )
}

/* ---- Navigation & Shell Icons ---- */

export function DashboardIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <rect width="7" height="9" x="3" y="3" rx="1.5" />
      <rect width="7" height="5" x="14" y="3" rx="1.5" />
      <rect width="7" height="9" x="14" y="12" rx="1.5" />
      <rect width="7" height="5" x="3" y="16" rx="1.5" />
    </Svg>
  )
}

export function TransactionsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 6h18" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 18H3" />
    </Svg>
  )
}

export function AccountsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M3 22h18" />
      <path d="M6 18v-7" />
      <path d="M10 18v-7" />
      <path d="M14 18v-7" />
      <path d="M18 18v-7" />
      <path d="m12 2 9 5H3l9-5Z" />
    </Svg>
  )
}

export function BudgetsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5" />
      <path d="M16 14h.01" />
    </Svg>
  )
}

export function GoalsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" />
    </Svg>
  )
}

export function RecurringIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </Svg>
  )
}

export function CopilotIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
    </Svg>
  )
}

export function InvestmentsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m22 7-8.5 8.5-5-5L2 17" />
      <path d="M16 7h6v6" />
    </Svg>
  )
}

export function ReportsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M3 3v18h18" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </Svg>
  )
}

export function AlertsIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </Svg>
  )
}

export function CategoriesIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42l-8.704-8.704Z" />
      <circle cx="7.5" cy="7.5" r="1" fill="currentColor" />
    </Svg>
  )
}

export function HistoryIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </Svg>
  )
}

/* ---- Action & Fintech Utility Icons ---- */

export function PanelCollapseIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
      <path d="m16 15-3-3 3-3" />
    </Svg>
  )
}

export function PanelExpandIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
      <path d="m14 9 3 3-3 3" />
    </Svg>
  )
}

export function MenuIcon({ className = 'w-5 h-5' }) {
  return (
    <Svg className={className}>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </Svg>
  )
}

export function LogOutIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </Svg>
  )
}

export function UploadIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5" />
      <path d="M12 3v12" />
    </Svg>
  )
}

export function PlusIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </Svg>
  )
}

export function SearchIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </Svg>
  )
}

export function PencilIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    </Svg>
  )
}

export function TrashIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </Svg>
  )
}

export function ChevronRightIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m9 18 6-6-6-6" />
    </Svg>
  )
}

export function ChevronDownIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m6 9 6 6 6-6" />
    </Svg>
  )
}

export function ChevronLeftIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m15 18-6-6 6-6" />
    </Svg>
  )
}

export function SendIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </Svg>
  )
}

export function ShieldCheckIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  )
}

export function LockIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </Svg>
  )
}

export function CreditCardIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <path d="M2 10h20" />
    </Svg>
  )
}

export function ArrowUpRightIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </Svg>
  )
}

export function ArrowDownLeftIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M17 7 7 17" />
      <path d="M17 17H7V7" />
    </Svg>
  )
}

export function SlidersIcon({ className = 'w-4 h-4' }) {
  return (
    <Svg className={className}>
      <path d="M21 4h-7" />
      <path d="M10 4H3" />
      <path d="M21 12h-9" />
      <path d="M8 12H3" />
      <path d="M21 20h-5" />
      <path d="M12 20H3" />
      <path d="M14 2v4" />
      <path d="M12 10v4" />
      <path d="M16 18v4" />
    </Svg>
  )
}

function CategoryGlyph({ iconKey, className = 'w-3.5 h-3.5' }) {
  switch (iconKey) {
    case 'utensils':
      return (
        <Svg className={className}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </Svg>
      )
    case 'shoppingBag':
      return (
        <Svg className={className}>
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </Svg>
      )
    case 'home':
      return (
        <Svg className={className}>
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M9 22V12h6v10" />
        </Svg>
      )
    case 'receipt':
      return (
        <Svg className={className}>
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <path d="M8 7h8" />
          <path d="M8 11h8" />
          <path d="M8 15h5" />
        </Svg>
      )
    case 'car':
      return (
        <Svg className={className}>
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2-4H8L6 10l-2.5 1.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2" />
          <circle cx="7" cy="17" r="2" />
          <path d="M9 17h6" />
          <circle cx="17" cy="17" r="2" />
        </Svg>
      )
    case 'film':
      return (
        <Svg className={className}>
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M7 3v18" />
          <path d="M17 3v18" />
          <path d="M3 12h18" />
        </Svg>
      )
    case 'heartPulse':
      return (
        <Svg className={className}>
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </Svg>
      )
    case 'plane':
      return (
        <Svg className={className}>
          <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
        </Svg>
      )
    case 'graduationCap':
      return (
        <Svg className={className}>
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </Svg>
      )
    case 'trendingUp':
      return <InvestmentsIcon className={className} />
    case 'shieldCheck':
      return <ShieldCheckIcon className={className} />
    case 'arrowLeftRight':
      return <TransactionsIcon className={className} />
    case 'arrowDownLeft':
      return <ArrowDownLeftIcon className={className} />
    case 'landmark':
      return <AccountsIcon className={className} />
    case 'banknote':
      return (
        <Svg className={className}>
          <rect width="20" height="12" x="2" y="6" rx="2" />
          <circle cx="12" cy="12" r="2" />
          <path d="M6 12h.01M18 12h.01" />
        </Svg>
      )
    case 'circleDot':
      return (
        <Svg className={className}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="2" />
        </Svg>
      )
    default:
      return <CategoriesIcon className={className} />
  }
}

export function CategoryIcon({ category, className = 'w-3.5 h-3.5' }) {
  const meta = getCategoryMeta(category)
  return <CategoryGlyph iconKey={meta.iconKey} className={className} />
}
