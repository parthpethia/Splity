import { cn } from '@/lib/utils'
import Image from 'next/image'

export function SplityIcon({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-tr from-orange-400/35 via-pink-500/35 to-indigo-500/35 opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-100"
      />
      <Image
        src="/splitsy-logo.png"
        alt="Splitsy"
        width={64}
        height={64}
        priority
        className="relative h-full w-full object-contain drop-shadow-sm"
      />
    </span>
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
    <span
      className={cn(
        'group inline-flex items-center gap-2.5 select-none',
        className,
      )}
    >
      <SplityIcon className="h-9 w-9" />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-violet-800 to-pink-600 dark:from-white dark:via-violet-300 dark:to-pink-300 bg-clip-text text-transparent transition-all duration-300 group-hover:from-orange-500 group-hover:via-pink-500 group-hover:to-violet-600">
          Splitsy
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
            Free Expense Sharing
          </span>
        )}
      </span>
    </span>
  )
}
