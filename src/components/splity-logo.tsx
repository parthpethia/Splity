import { cn } from '@/lib/utils'

export function SplityIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-8 w-8 shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="splity-bg"
          x1="4"
          y1="4"
          x2="60"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#splity-bg)" />
      {/* Balanced split halves representing equal sharing */}
      <path
        d="M20 22C20 18.6863 22.6863 16 26 16H30V48H26C22.6863 48 20 45.3137 20 42V22Z"
        fill="white"
        fillOpacity="0.95"
      />
      <path
        d="M34 16H38C41.3137 16 44 18.6863 44 22V42C44 45.3137 41.3137 48 38 48H34V16Z"
        fill="white"
        fillOpacity="0.65"
      />
      {/* Equal sign accent in the middle */}
      <rect x="25" y="27" width="14" height="3.5" rx="1.75" fill="#047857" />
      <rect x="25" y="33.5" width="14" height="3.5" rx="1.75" fill="#047857" />
    </svg>
  )
}

export function SplityLogo({
  className,
  showTagline = false,
}: {
  className?: string
  showTagline?: boolean
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <SplityIcon className="h-8 w-8" />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-extrabold tracking-tight text-foreground">
          Splitsy
        </span>
        {showTagline && (
          <span className="text-[10px] font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Free Expense Sharing
          </span>
        )}
      </span>
    </span>
  )
}
