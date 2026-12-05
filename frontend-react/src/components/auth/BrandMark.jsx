export default function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="w-8 h-8 rounded-full bg-[#103B2B] text-[#F8F7F3] flex items-center justify-center shadow-xs">
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 5h6.5a4 4 0 010 8H7V5z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 13v6M11 9h3" />
        </svg>
      </span>
      <span className="font-semibold text-[17px] tracking-tight text-[#103B2B]">
        PaisaClarity
      </span>
    </span>
  )
}

