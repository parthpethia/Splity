'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Plus, User, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

type QuickTargetGroup = {
  id: string
  name: string
}

type QuickTargetFriend = {
  id: string
  name: string
  directGroupId: string | null
}

export function QuickExpenseDialog({
  groups,
  friends,
}: {
  groups: QuickTargetGroup[]
  friends: QuickTargetFriend[]
}) {
  const [open, setOpen] = useState(false)
  const router = useRouter()

  const directFriends = friends.filter((f) => f.directGroupId)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          className="gap-1.5 rounded-full splitsy-btn-gradient border-0 text-white shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Add expense
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Where do you want to add an expense?</DialogTitle>
          <DialogDescription>
            Choose a group or a friend to split a bill equally or custom.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {groups.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Groups
              </p>
              <div className="grid gap-1.5">
                {groups.map((g) => (
                  <Button
                    key={g.id}
                    variant="outline"
                    className="justify-start gap-2 h-10 hover:border-violet-500/40 transition-all"
                    onClick={() => {
                      setOpen(false)
                      router.push(`/groups/${g.id}/expenses/create`)
                    }}
                  >
                    <Users className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
                    <span className="truncate">{g.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {directFriends.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Friends (1-on-1)
              </p>
              <div className="grid gap-1.5">
                {directFriends.map((f) => (
                  <Button
                    key={f.id}
                    variant="outline"
                    className="justify-start gap-2 h-10 hover:border-pink-500/40 transition-all"
                    onClick={() => {
                      setOpen(false)
                      router.push(
                        `/groups/${f.directGroupId}/expenses/create`,
                      )
                    }}
                  >
                    <User className="h-4 w-4 text-pink-600 dark:text-pink-400 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {groups.length === 0 && directFriends.length === 0 && (
            <div className="text-sm text-muted-foreground space-y-3 py-2">
              <p>Create your first group or add a friend to get started.</p>
              <Button asChild className="w-full" onClick={() => setOpen(false)}>
                <Link href="/groups/create">Create a group</Link>
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
