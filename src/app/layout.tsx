import { ApplePwaSplash } from '@/app/apple-pwa-splash'
import { AuthNav } from '@/components/auth-nav'
import { CapacitorBridge } from '@/components/capacitor-bridge'
import { LocaleSwitcher } from '@/components/locale-switcher'
import { MobileBottomNav } from '@/components/mobile-bottom-nav'
import { ProgressBar } from '@/components/progress-bar'
import { ServiceWorkerRegistration } from '@/components/service-worker-registration'
import { SplityLogo } from '@/components/splity-logo'
import { ThemeProvider } from '@/components/theme-provider'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/toaster'
import { Analytics } from '@/lib/analytics/analytics'
import { getAnalyticsConfig } from '@/lib/analytics/config'
import { getProfilesByUserIds } from '@/lib/api'
import { effectiveBaseUrl } from '@/lib/env'
import {
  getAuthenticatedUser,
  type AuthenticatedUser,
} from '@/lib/supabase/server'
import { TRPCProvider } from '@/trpc/client'
import type { Metadata, Viewport } from 'next'
import { NextIntlClientProvider, useTranslations } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Suspense } from 'react'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Homepage')
  const description =
    'Splitsy is a 100% free web and Android app to split bills and share expenses equally with friends and family. No ads, no paywalls, just sign in and split.'
  return {
    metadataBase: new URL(effectiveBaseUrl),
    title: {
      default: t('metaTitle'),
      template: '%s · Splitsy',
    },
    description,
    authors: [{ name: 'Splitsy' }],
    creator: 'Splitsy',
    publisher: 'Splitsy',
    openGraph: {
      title: t('metaTitle'),
      description,
      images: `/banner.png`,
      type: 'website',
      url: '/',
    },
    twitter: {
      card: 'summary_large_image',
      images: `/banner.png`,
      title: t('metaTitle'),
      description,
    },
    appleWebApp: {
      capable: true,
      title: 'Splitsy',
    },
    applicationName: 'Splitsy',
    icons: [
      {
        url: '/android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        url: '/android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}

export const viewport: Viewport = {
  themeColor: '#6D28D9',
}

function Content({
  children,
  user,
  avatarUrl,
}: {
  children: React.ReactNode
  user: AuthenticatedUser | null
  avatarUrl?: string | null
}) {
  const t = useTranslations()
  return (
    <TRPCProvider>
      <header className="fixed top-0 left-0 right-0 h-16 flex justify-between items-center splity-glass px-3 sm:px-6 border-b z-50">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[2.5px] splitsy-spectrum-bar"
        />
        <Link
          className="flex items-center gap-2 transition-opacity hover:opacity-95"
          href={user ? '/groups' : '/'}
        >
          <SplityLogo />
        </Link>
        <div role="navigation" aria-label="Menu" className="flex">
          <ul className="flex items-center gap-1 text-sm">
            {user && (
              <>
                <li className="hidden sm:block">
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="-my-3 text-primary font-semibold rounded-full hover:bg-primary/10"
                  >
                    <Link href="/groups">{t('Header.groups')}</Link>
                  </Button>
                </li>
                <li className="hidden sm:block">
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="-my-3 font-medium rounded-full hover:bg-primary/10 hover:text-primary"
                  >
                    <Link href="/friends">Friends</Link>
                  </Button>
                </li>
              </>
            )}
            <li>
              <LocaleSwitcher />
            </li>
            <li>
              <ThemeToggle />
            </li>
            <li>
              <AuthNav user={user} avatarUrl={avatarUrl} />
            </li>
          </ul>
        </div>
      </header>

      <div className="pt-16 pb-20 sm:pb-0 flex-1 flex flex-col">
        {children}
      </div>

      <MobileBottomNav isAuthenticated={Boolean(user)} />

      <footer className="hidden sm:flex sm:p-8 md:p-10 sm:mt-16 sm:text-sm bg-card/60 backdrop-blur-sm border-t p-6 mt-8 flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs [&_a]:underline">
        <div className="flex flex-col space-y-2">
          <Link className="flex items-center gap-2 w-fit !no-underline" href="/">
            <SplityLogo />
          </Link>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span>{t('Footer.createdBy')}</span>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/delete-account">Delete Account</Link>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/25 bg-gradient-to-r from-orange-500/10 via-pink-500/10 to-violet-500/10 px-3.5 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">
            ₹ INR Ready · UPI Settlements · 100% Free
          </span>
        </div>
      </footer>
      <Toaster />
    </TRPCProvider>
  )
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await getLocale()
  const messages = await getMessages()
  const analyticsConfig = await getAnalyticsConfig()
  const user = await getAuthenticatedUser()
  let avatarUrl: string | null = null
  if (user) {
    const profileMap = await getProfilesByUserIds([user.id])
    avatarUrl = profileMap.get(user.id)?.avatarUrl ?? null
  }
  return (
    <html
      lang={locale}
      dir={['ar', 'he'].includes(locale) ? 'rtl' : 'ltr'}
      suppressHydrationWarning
    >
      <ApplePwaSplash icon="/logo-with-text.png" color="#F8F7FF" />
      <body className="min-h-[100dvh] flex flex-col items-stretch bg-background">
        <NextIntlClientProvider messages={messages}>
          {/* Rendered inside the provider because it reads translations via
              `useTranslations`, which needs NextIntlClientProvider in its
              ancestor tree. */}
          <ServiceWorkerRegistration />
          <CapacitorBridge />
          <Analytics config={analyticsConfig}>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <Suspense>
                <ProgressBar />
              </Suspense>
              <Content user={user} avatarUrl={avatarUrl}>
                {children}
              </Content>
            </ThemeProvider>
          </Analytics>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
