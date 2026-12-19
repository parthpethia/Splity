'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useMediaQuery } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { AppRouterOutput } from '@/trpc/routers/_app'
import { useTranslations } from 'next-intl'
import { ComponentProps, useEffect, useState } from 'react'

export function ActiveUserModal({ groupId }: { groupId: string }) {
  const t = useTranslations('Expenses.ActiveUserModal')
  const [open, setOpen] = useState(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const { data: groupData } = trpc.groups.get.useQuery({ groupId })
  const { data: meData } = trpc.me.useQuery()

  const group = groupData?.group

  useEffect(() => {
    if (!group) return

    // If the signed-in user already owns a participant in this group, auto-select them!
    if (meData?.user?.id) {
      const linked = group.participants.find(
        (p) => p.userId === meData.user.id,
      )
      if (linked) {
        localStorage.setItem(`${group.id}-activeUser`, linked.id)
        return
      }
    }

    const tempUser = localStorage.getItem(`newGroup-activeUser`)
    const activeUser = localStorage.getItem(`${group.id}-activeUser`)
    if (!tempUser && !activeUser) {
      setOpen(true)
    }
  }, [group, meData?.user?.id])

  function updateOpen(open: boolean) {
    if (!group) return

    if (!open && !localStorage.getItem(`${group.id}-activeUser`)) {
      localStorage.setItem(`${group.id}-activeUser`, 'None')
    }
    setOpen(open)
  }

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={updateOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          <ActiveUserForm group={group} close={() => setOpen(false)} />
          <DialogFooter className="sm:justify-center">
            <p className="text-sm text-center text-muted-foreground">
              {t('footer')}
            </p>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={updateOpen}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>{t('title')}</DrawerTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DrawerHeader>
        <ActiveUserForm
          className="px-4"
          group={group}
          close={() => setOpen(false)}
        />
        <DrawerFooter className="pt-2">
          <p className="text-sm text-center text-muted-foreground">
            {t('footer')}
          </p>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

function ActiveUserForm({
  group,
  close,
  className,
}: ComponentProps<'form'> & {
  group?: AppRouterOutput['groups']['get']['group']
  close: () => void
}) {
  const t = useTranslations('Expenses.ActiveUserModal')
  const [selected, setSelected] = useState('None')
  const { data: meData } = trpc.me.useQuery()
  const claimParticipant = trpc.groups.claimParticipant.useMutation()
  const utils = trpc.useUtils()

  return (
    <form
      className={cn('grid items-start gap-4', className)}
      onSubmit={async (event) => {
        if (!group) return

        event.preventDefault()
        localStorage.setItem(`${group.id}-activeUser`, selected)
        await claimParticipant
          .mutateAsync({
            groupId: group.id,
            participantId: selected === 'None' ? null : selected,
          })
          .catch(() => {})
        await utils.groups.get.invalidate({ groupId: group.id })
        await utils.groups.dashboard.invalidate()
        close()
      }}
    >
      <RadioGroup defaultValue="None" onValueChange={setSelected}>
        <div className="flex flex-col gap-4 my-4">
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="None" id="none" />
            <Label htmlFor="none" className="italic font-normal flex-1">
              {t('nobody')}
            </Label>
          </div>
          {group?.participants.map((participant) => {
            const claimedByOther = Boolean(
              participant.userId && participant.userId !== meData?.user?.id,
            )
            return (
              <div key={participant.id} className="flex items-center space-x-2">
                <RadioGroupItem
                  value={participant.id}
                  id={participant.id}
                  disabled={claimedByOther}
                />
                <Label
                  htmlFor={participant.id}
                  className={cn(
                    'flex-1',
                    claimedByOther && 'text-muted-foreground opacity-60',
                  )}
                >
                  {participant.name}
                  {claimedByOther && (
                    <span className="ml-2 text-xs">(Already linked)</span>
                  )}
                </Label>
              </div>
            )
          })}
        </div>
      </RadioGroup>
      <Button type="submit">{t('save')}</Button>
    </form>
  )
}
