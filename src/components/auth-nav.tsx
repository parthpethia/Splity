'use client'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UserAvatar } from '@/components/user-avatar'
import type { AuthenticatedUser } from '@/lib/supabase/server'
import { LogIn, LogOut, User } from 'lucide-react'
import Link from 'next/link'

export function AuthNav({
  user,
  avatarUrl,
}: {
  user: AuthenticatedUser | null
  avatarUrl?: string | null
}) {
  if (!user) {
    return (
      <Button variant="ghost" size="sm" asChild className="-my-3">
        <Link href="/login">
          <LogIn className="mr-1.5 h-4 w-4" />
          <span className="hidden sm:inline">Sign in</span>
        </Link>
      </Button>
    )
  }

  const label = user.fullName || user.email || 'Account'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="-my-3 gap-2 rounded-full pl-1.5 pr-2.5">
          <UserAvatar name={label} avatarUrl={avatarUrl} size="xs" />
          <span className="hidden sm:inline max-w-[140px] truncate">
            {label}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            {user.fullName && (
              <p className="text-sm font-medium leading-none">
                {user.fullName}
              </p>
            )}
            {user.email && (
              <p className="text-xs leading-none text-muted-foreground truncate">
                {user.email}
              </p>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account" className="cursor-pointer">
            <User className="mr-2 h-4 w-4" />
            Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action="/auth/signout" method="post">
          <DropdownMenuItem asChild>
            <button
              type="submit"
              className="w-full cursor-pointer text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
