'use client'

import { Badge } from '@/components/ui/badge'
import { Heart, Home, Plane, Users, Wallet } from 'lucide-react'

export const GROUP_TYPE_OPTIONS = [
  { value: 'trip', label: 'Trip', Icon: Plane },
  { value: 'home', label: 'Home', Icon: Home },
  { value: 'couple', label: 'Couple', Icon: Heart },
  { value: 'friends', label: 'Friends', Icon: Users },
  { value: 'other', label: 'Other', Icon: Wallet },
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
  const { label, Icon } = getGroupTypeMeta(groupType)
  return (
    <Badge
      variant="secondary"
      className={className ?? 'gap-1 font-normal text-[11px] px-2 py-0.5'}
    >
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  )
}
