'use client'

import { CopyButton } from '@/components/copy-button'
import { ShareQrCodeDialog } from '@/components/share-qr-code-dialog'
import { ShareUrlButton } from '@/components/share-url-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { isGroupAdmin } from '@/lib/group-admin'
import { useBaseUrl } from '@/lib/hooks'
import { trpc } from '@/trpc/client'
import { Loader2, RefreshCw, Share } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

type ShareableGroup = {
  id: string
  name: string
  isDirect?: boolean
  createdByUserId?: string | null
  participants?: { userId?: string | null }[]
}

type Props = {
  group: ShareableGroup
}

export function ShareButton({ group }: Props) {
  const t = useTranslations('Share')
  const baseUrl = useBaseUrl()
  const [open, setOpen] = useState(false)
  const { data: meData } = trpc.me.useQuery()
  const admin = !group.isDirect && isGroupAdmin(group, meData?.user?.id)

  const {
    data: inviteData,
    isLoading,
    refetch,
  } = trpc.groups.getInviteLink.useQuery(
    { groupId: group.id },
    { enabled: open && admin, staleTime: 0 },
  )
  const rotateInvite = trpc.groups.rotateInviteLink.useMutation({
    onSuccess: () => {
      refetch()
    },
  })

  if (group.isDirect || !admin) {
    return null
  }

  const url =
    baseUrl && inviteData?.invitePath
      ? `${baseUrl}${inviteData.invitePath}`
      : ''

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button title={t('title')} size="icon" className="flex-shrink-0">
          <Share className="w-4 h-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="[&_p]:text-sm flex flex-col gap-3">
        <p>{t('description')}</p>
        {isLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading invite link…
          </div>
        ) : url ? (
          <>
            <div className="flex gap-2">
              <Input className="flex-1" value={url} readOnly />
              <CopyButton text={url} title={t('copyLink')} />
              <ShareUrlButton
                text={`Join my group ${group.name} on Splitsy`}
                url={url}
                title={t('shareLink')}
              />
              <ShareQrCodeDialog url={url} groupName={group.name} />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start gap-1.5 text-xs h-7 px-2"
              disabled={rotateInvite.isPending}
              onClick={() => rotateInvite.mutate({ groupId: group.id })}
            >
              <RefreshCw
                className={`h-3 w-3 ${rotateInvite.isPending ? 'animate-spin' : ''}`}
              />
              Reset &amp; revoke old link
            </Button>
          </>
        ) : null}
        <p>
          <strong>{t('warning')}</strong> {t('warningHelp')}
        </p>
      </PopoverContent>
    </Popover>
  )
}
