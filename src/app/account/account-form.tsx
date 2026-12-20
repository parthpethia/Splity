'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { UserAvatar } from '@/components/user-avatar'
import { buildUpiPayUri, isValidUpiId, normalizeUpiId } from '@/lib/upi'
import {
  Camera,
  Check,
  Copy,
  Loader2,
  Lock,
  LogOut,
  Phone,
  QrCode,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import { useActionState, useRef, useState } from 'react'
import { updateProfileAction, type AccountActionState } from './actions'

const initialState: AccountActionState = {}

export function AccountForm({
  email,
  initialFullName,
  initialAvatarUrl,
  initialUpiId,
  initialPhoneNumber,
}: {
  email: string
  initialFullName: string
  initialAvatarUrl: string | null
  initialUpiId: string
  initialPhoneNumber: string | null
}) {
  const router = useRouter()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [fullName, setFullName] = useState(initialFullName)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl)
  const [upiInput, setUpiInput] = useState(initialUpiId)
  const [phoneInput, setPhoneInput] = useState(initialPhoneNumber ?? '')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [copiedUpi, setCopiedUpi] = useState(false)

  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState,
  )

  const lockedPhone = state.phoneNumber ?? initialPhoneNumber
  const normalizedUpi = normalizeUpiId(upiInput)
  const isUpiValid = normalizedUpi ? isValidUpiId(normalizedUpi) : false

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      toast({
        title: 'Unsupported file',
        description: 'Please choose a PNG, JPG, GIF, or WebP photo.',
        variant: 'destructive',
      })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Profile photo must be under 5 MB.',
        variant: 'destructive',
      })
      return
    }

    setUploadingAvatar(true)
    try {
      const fd = new FormData()
      fd.append('avatar', file)
      const res = await fetch('/api/account/avatar', {
        method: 'POST',
        body: fd,
      })
      const data = (await res.json()) as {
        avatarUrl?: string | null
        error?: string
      }
      if (!res.ok || !data.avatarUrl) {
        throw new Error(data.error || 'Could not upload photo')
      }
      setAvatarUrl(data.avatarUrl)
      toast({
        title: 'Profile photo updated',
        description: 'Friends and group members can now recognize you easily.',
      })
      router.refresh()
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true)
    try {
      const res = await fetch('/api/account/avatar', { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to remove photo')
      setAvatarUrl(null)
      toast({ title: 'Profile photo removed' })
      router.refresh()
    } catch (err) {
      toast({
        title: 'Could not remove photo',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleCopyUpi = async () => {
    if (!normalizedUpi) return
    try {
      await navigator.clipboard.writeText(normalizedUpi)
      setCopiedUpi(true)
      toast({
        title: 'UPI ID copied',
        description: `${normalizedUpi} copied to clipboard.`,
      })
      setTimeout(() => setCopiedUpi(false), 2000)
    } catch {
      toast({ title: 'UPI ID', description: normalizedUpi })
    }
  }

  return (
    <Card className="w-full max-w-lg splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-pop-in">
      <div className="h-1.5 w-full splitsy-spectrum-bar" />
      <CardHeader>
        <CardTitle className="text-2xl font-bold">Account Settings</CardTitle>
        <CardDescription>
          Upload a profile photo so friends recognize you, and set your UPI ID
          to receive payments with a QR code.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Profile Picture Upload */}
        <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border bg-muted/35 p-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            className="group relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            title="Change profile photo"
          >
            <UserAvatar
              name={fullName || email || 'User'}
              avatarUrl={avatarUrl}
              size="xl"
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-2 ring-background">
              {uploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
            </span>
          </button>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div>
              <p className="font-semibold text-sm">Profile Picture</p>
              <p className="text-xs text-muted-foreground">
                Shown in groups, balances, and settlement requests.
              </p>
            </div>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="rounded-full h-8 text-xs gap-1.5"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                {avatarUrl ? 'Change photo' : 'Upload photo'}
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full h-8 text-xs gap-1 text-muted-foreground hover:text-destructive"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleAvatarFile}
            />
          </div>
        </div>

        {state.error && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {state.message && (
          <Alert>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}

        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="account-email">Email</Label>
            <Input id="account-email" type="email" value={email} disabled />
          </div>

          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              name="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              minLength={2}
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="phoneNumber" className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                Phone Number
              </Label>
              {lockedPhone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/12 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  <Lock className="h-3 w-3" />
                  One-time setup · Locked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/14 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  One-time setup
                </span>
              )}
            </div>
            {lockedPhone ? (
              <Input
                id="phoneNumber"
                type="tel"
                value={lockedPhone}
                disabled
                className="font-mono"
              />
            ) : (
              <Input
                id="phoneNumber"
                name="phoneNumber"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="tel"
              />
            )}
            <p className="text-xs text-muted-foreground">
              {lockedPhone
                ? 'Your phone number is locked after one-time setup and can be used to sign in.'
                : 'Add your phone number once to sign in with your phone number. Once saved, it cannot be changed.'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="upiId">My UPI ID (for receiving payments)</Label>
              {normalizedUpi && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs gap-1"
                  onClick={handleCopyUpi}
                >
                  {copiedUpi ? (
                    <>
                      <Check className="h-3 w-3 text-teal-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </Button>
              )}
            </div>
            <Input
              id="upiId"
              name="upiId"
              type="text"
              value={upiInput}
              onChange={(e) => setUpiInput(e.target.value)}
              placeholder="e.g. aarav@okicici or 9876543210@ybl"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <p className="text-xs text-muted-foreground">
              When friends or group members owe you money, Splitsy automatically
              generates your UPI QR code and a copyable UPI ID so they can pay
              you and mark it as paid.
            </p>
          </div>

          {/* Live UPI QR Preview when valid UPI ID is entered */}
          {isUpiValid && normalizedUpi && (
            <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/8 via-card to-teal-500/8 p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-xl shadow-xs shrink-0">
                <QRCodeSVG
                  value={buildUpiPayUri({
                    upiId: normalizedUpi,
                    payeeName: fullName || email || 'Splitsy User',
                  })}
                  size={108}
                  level="M"
                  marginSize={1}
                />
              </div>
              <div className="space-y-1.5 text-center sm:text-left min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                  <QrCode className="h-3.5 w-3.5" />
                  Your Receive UPI QR Preview
                </div>
                <p className="text-xs text-muted-foreground">
                  Payers scan this QR (prefilled with exact ₹ amount owed) or
                  copy <span className="font-mono text-foreground">{normalizedUpi}</span>.
                </p>
              </div>
            </div>
          )}

          <Button
            type="submit"
            className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Profile
          </Button>
        </form>
      </CardContent>
      <CardFooter className="border-t pt-4">
        <form action="/auth/signout" method="post" className="w-full">
          <Button type="submit" variant="outline" className="w-full rounded-full">
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </Button>
        </form>
      </CardFooter>
    </Card>
  )
}
