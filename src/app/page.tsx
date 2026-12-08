import { Button } from '@/components/ui/button'
import { TrackPage } from '@/lib/analytics/track-page'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import { LogIn, Plus, UserPlus } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'

export default async function HomePage() {
  const t = await getTranslations()
  const user = await getAuthenticatedUser()

  return (
    <main>
      <TrackPage path="/" />
      <section className="py-16 md:py-24 lg:py-32">
        <div className="container flex max-w-screen-md flex-col items-center gap-4 text-center">
          <h1 className="!leading-none font-bold text-2xl sm:text-3xl md:text-4xl lg:text-5xl landing-header py-2">
            {t.rich('Homepage.title', {
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
          </h1>
          <p className="max-w-[42rem] leading-normal text-muted-foreground sm:text-xl sm:leading-8">
            {t.rich('Homepage.description', {
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
          </p>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            {t('Footer.createdBy')}
          </p>
          {user ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/groups">{t('Homepage.button.groups')}</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/groups/create">
                  <Plus className="w-4 h-4 mr-2" />
                  {t('Groups.createGroup')}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/login">
                  <LogIn className="w-4 h-4 mr-2" />
                  Sign in
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/signup">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Create account
                </Link>
              </Button>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
