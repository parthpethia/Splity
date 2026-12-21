'use client'

import { AddFriendDialog } from '@/components/add-friend-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/use-toast'
import { UserAvatar } from '@/components/user-avatar'
import { cn, formatCurrency, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { ChevronRight, Loader2, Mail, Plus, QrCode, Search, Trash2, User } from 'lucide-react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'

export function FriendsClient() {
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const { data, isLoading } = trpc.friends.list.useQuery()
  const removeFriend = trpc.friends.remove.useMutation()
  const sendInvite = trpc.friends.sendInvite.useMutation()
  const [invitingId, setInvitingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const friends = data?.friends ?? []
  const trimmedSearch = search.trim().toLowerCase()
  const filteredFriends = trimmedSearch
    ? friends.filter(
        (f) =>
          f.name.toLowerCase().includes(trimmedSearch) ||
          (f.email && f.email.toLowerCase().includes(trimmedSearch)),
      )
    : friends

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl tracking-tight">
            Friends &amp; Family
          </h1>
          <p className="text-sm text-muted-foreground">
            Split 1-on-1 bills or view balances across all shared groups.
          </p>
        </div>
        <AddFriendDialog triggerVariant="default" />
      </div>

      {friends.length > 0 && (
        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search friends by name or email..."
            className="pl-9 rounded-xl"
          />
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : filteredFriends.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <User className="h-10 w-10 text-muted-foreground mx-auto" />
            <h2 className="font-semibold text-base">
              {friends.length === 0
                ? 'No friends added yet'
                : 'No matching friends'}
            </h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {friends.length === 0
                ? 'Add a friend or family member to split 1-on-1 expenses equally or keep track of shared group balances.'
                : 'Try a different name or email address.'}
            </p>
            {friends.length === 0 && <AddFriendDialog triggerVariant="default" />}
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {filteredFriends.map((friend) => (
            <li key={friend.id}>
              <Card className="splitsy-card-interactive rounded-2xl hover:border-violet-500/45">
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <Link
                    href={`/friends/${friend.id}`}
                    className="flex-1 min-w-0 flex items-center gap-3"
                  >
                    <UserAvatar
                      name={friend.name}
                      avatarUrl={friend.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold truncate">{friend.name}</p>
                        {friend.upiId && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300 shrink-0">
                            <QrCode className="h-2.5 w-2.5" />
                            UPI
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {friend.email ?? '1-on-1 & group expense partner'}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right mr-1">
                      {friend.balances.length === 0 ? (
                        <span className="text-xs text-muted-foreground">
                          Settled up
                        </span>
                      ) : (
                        friend.balances.map((b) => {
                          const currency = getCurrencyFromGroup({
                            currency: b.currency,
                            currencyCode: b.currencyCode,
                          })
                          return (
                            <p
                              key={currency.code || currency.symbol}
                              className={cn(
                                'text-sm font-semibold tabular-nums',
                                b.amount > 0
                                  ? 'text-teal-600 dark:text-teal-400'
                                  : 'text-rose-600 dark:text-rose-400',
                              )}
                            >
                              {b.amount > 0 ? 'owes you ' : 'you owe '}
                              {formatCurrency(
                                currency,
                                Math.abs(b.amount),
                                locale,
                              )}
                            </p>
                          )
                        })
                      )}
                    </div>

                    {friend.email && !friend.friendUserId && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={invitingId === friend.id}
                        title={`Send invite email to ${friend.email}`}
                        onClick={async () => {
                          setInvitingId(friend.id)
                          try {
                            const { inviteResult } =
                              await sendInvite.mutateAsync({
                                friendId: friend.id,
                              })
                            if (inviteResult.sent) {
                              toast({
                                title: 'Invite sent',
                                description: `Sent an invite email to ${friend.email}.`,
                              })
                            } else if ('alreadyJoined' in inviteResult && inviteResult.alreadyJoined) {
                              await utils.friends.list.invalidate()
                              toast({
                                title: 'Friend linked',
                                description: inviteResult.reason,
                              })
                            } else {
                              toast({
                                title: 'Could not send invite',
                                description:
                                  inviteResult.reason ?? 'Please try again.',
                                variant: 'destructive',
                              })
                            }
                          } finally {
                            setInvitingId(null)
                          }
                        }}
                      >
                        {invitingId === friend.id ? (
                          <Loader2 className="h-4 w-4 animate-spin sm:mr-1" />
                        ) : (
                          <Mail className="h-4 w-4 sm:mr-1" />
                        )}
                        <span className="hidden sm:inline">Invite</span>
                      </Button>
                    )}

                    {friend.directGroupId && (
                      <Button asChild size="sm" variant="secondary">
                        <Link
                          href={`/groups/${friend.directGroupId}/expenses/create`}
                          title="Add 1-on-1 expense"
                        >
                          <Plus className="h-4 w-4 sm:mr-1" />
                          <span className="hidden sm:inline">Split</span>
                        </Link>
                      </Button>
                    )}

                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      title="Remove friend"
                      onClick={async () => {
                        await removeFriend.mutateAsync({ friendId: friend.id })
                        await utils.friends.list.invalidate()
                        toast({
                          title: 'Friend removed',
                          description: `${friend.name} was removed from your Friends list.`,
                        })
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>

                    <Button size="icon" variant="ghost" asChild>
                      <Link href={`/friends/${friend.id}`}>
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
