'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { Heart, Home, Plane, Users, Wallet } from 'lucide-react'

export const GROUP_TYPE_OPTIONS = [
  {
    value: 'trip',
    label: 'Trip',
    Icon: Plane,
    badgeClass:
      'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/20',
  },
  {
    value: 'home',
    label: 'Home',
    Icon: Home,
    badgeClass:
      'bg-amber-500/14 text-amber-700 dark:text-amber-300 border-amber-500/25',
  },
  {
    value: 'couple',
    label: 'Couple',
    Icon: Heart,
    badgeClass:
      'bg-pink-500/12 text-pink-700 dark:text-pink-300 border-pink-500/20',
  },
  {
    value: 'friends',
    label: 'Friends',
    Icon: Users,
    badgeClass:
      'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/20',
  },
  {
    value: 'other',
    label: 'Other',
    Icon: Wallet,
    badgeClass:
      'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/20',
  },
] as const

export function getGroupTypeMeta(groupType?: string | null) {
  return (
    GROUP_TYPE_OPTIONS.find((opt) => opt.value === groupType) ??
    GROUP_TYPE_OPTIONS[4]
  )
}

export function GroupTypeBadge({
  groupType,
  className,
}: {
  groupType?: string | null
  className?: string
}) {
  const { label, Icon, badgeClass } = getGroupTypeMeta(groupType)
  return (
    <Badge
      variant="secondary"
      className={cn(
        'gap-1 font-medium text-[11px] px-2 py-0.5 border',
        badgeClass,
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  )
}
