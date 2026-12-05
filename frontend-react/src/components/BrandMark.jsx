import { APP_NAME } from '../config'

const SIZE_CLASSES = {
  sm: { badge: 'w-7 h-7', text: 'text-[16px]' },
  md: { badge: 'w-8 h-8', text: 'text-[17px]' },
}

export default function BrandMark({ compact = false, size = 'md' }) {
  const { badge, text } = SIZE_CLASSES[size] || SIZE_CLASSES.md

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 32 32"
        className={`${badge} shrink-0 drop-shadow-2xs`}
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="16" fill="#103B2B" />
        <path
          d="M12 10h5.4a3.4 3.4 0 0 1 0 6.8H12V10z"
          fill="none"
          stroke="#F8F7F3"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12 16.8v5.2M15.4 13.4h2.4"
          fill="none"
          stroke="#F8F7F3"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span className={`font-semibold ${text} tracking-tight text-[#103B2B]`}>
          {APP_NAME}
        </span>
      )}
    </span>
  )
}
