'use client'

import { cn } from '@/lib/utils'
import { useState } from 'react'

const AVATAR_GRADIENTS = [
  'from-orange-500 to-pink-500',
  'from-pink-500 to-violet-600',
  'from-violet-600 to-indigo-500',
  'from-teal-500 to-cyan-500',
  'from-amber-500 to-orange-500',
]

export function getAvatarGradient(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length]
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-20 w-20 text-2xl',
} as const

export function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  className,
}: {
  name: string
  avatarUrl?: string | null
  size?: keyof typeof SIZE_CLASSES
  className?: string
}) {
  const [imgError, setImgError] = useState(false)
  const cleanName = name.trim() || '?'
  const initial = cleanName.slice(0, 1).toUpperCase()
  const showImage = Boolean(avatarUrl && !imgError)

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold select-none shadow-sm',
        !showImage && `bg-gradient-to-br text-white ${getAvatarGradient(cleanName)}`,
        showImage && 'bg-muted ring-2 ring-background',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl!}
          alt={cleanName}
          className="h-full w-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <span>{initial}</span>
      )}
    </span>
  )
}
