'use client'

import { cn } from '@/lib/utils'
import { LayoutGrid, Plus, User, Users } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function MobileBottomNav({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname()
  if (!isAuthenticated) return null

  const groupMatch = pathname.match(/^\/groups\/([^/]+)/)
  const currentGroupId =
    groupMatch && groupMatch[1] !== 'create' ? groupMatch[1] : null
  const quickCreateHref = currentGroupId
    ? `/groups/${currentGroupId}/expenses/create`
    : '/groups/create'

  const items = [
    {
      href: '/groups',
      label: 'Home',
      icon: LayoutGrid,
      active: pathname === '/groups',
    },
    {
      href: '/friends',
      label: 'Friends',
      icon: Users,
      active: pathname.startsWith('/friends'),
    },
    {
      href: quickCreateHref,
      label: currentGroupId ? 'Split' : 'New',
      icon: Plus,
      active: pathname.endsWith('/create'),
      primary: true,
    },
    {
      href: '/account',
      label: 'Account',
      icon: User,
      active: pathname.startsWith('/account'),
    },
  ]

  return (
    <nav
      aria-label="Mobile navigation"
      className="sm:hidden fixed bottom-3 left-3 right-3 z-40 rounded-2xl splity-glass shadow-lg px-2 py-1.5"
    >
      <ul className="grid grid-cols-4 items-center gap-1">
        {items.map(({ href, label, icon: Icon, active, primary }) => (
          <li key={href}>
            <Link
              href={href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-all',
                primary
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                  : active
                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
                    : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
