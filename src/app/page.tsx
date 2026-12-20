import { InteractiveSplitDemo } from '@/components/interactive-split-demo'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { TrackPage } from '@/lib/analytics/track-page'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Coins,
  Divide,
  FileSpreadsheet,
  IndianRupee,
  LogIn,
  MessageSquare,
  Plus,
  Repeat,
  Scale,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'

const FEATURES = [
  {
    icon: Divide,
    title: 'Equal & Flexible Splits',
    description:
      'Split evenly in one tap, or by exact ₹ amounts, percentages, shares, adjustments (+/-), and itemized bills.',
    iconBg: 'from-orange-500/20 to-amber-500/20 text-orange-600 dark:text-orange-300',
    hoverBorder: 'hover:border-orange-400/50',
  },
  {
    icon: Users,
    title: 'Friends & Groups',
    description:
      'Create groups for Goa trips, flatmates, couples, or family — plus track 1-on-1 expenses directly with friends.',
    iconBg: 'from-pink-500/20 to-rose-500/20 text-pink-600 dark:text-pink-300',
    hoverBorder: 'hover:border-pink-400/50',
  },
  {
    icon: Scale,
    title: 'Smart Debt Simplification',
    description:
      'Automatically minimize transfers across your group, or toggle off for direct person-to-person balances.',
    iconBg: 'from-violet-500/20 to-indigo-500/20 text-violet-600 dark:text-violet-300',
    hoverBorder: 'hover:border-violet-400/50',
  },
  {
    icon: IndianRupee,
    title: 'Built for ₹ INR & Global Trips',
    description:
      'Indian Rupee (₹) by default with lakhs/crores formatting, plus 170+ currencies with live exchange rates.',
    iconBg: 'from-teal-500/20 to-cyan-500/20 text-teal-600 dark:text-teal-300',
    hoverBorder: 'hover:border-teal-400/50',
  },
  {
    icon: Repeat,
    title: 'Recurring Bills & Comments',
    description:
      'Automate monthly rent, Wi-Fi, maid, or OTT splits and discuss any expense in real-time comments.',
    iconBg: 'from-indigo-500/20 to-blue-500/20 text-indigo-600 dark:text-indigo-300',
    hoverBorder: 'hover:border-indigo-400/50',
  },
  {
    icon: BarChart3,
    title: 'Free Pro Analytics & Exports',
    description:
      'Category breakdowns, monthly charts, multi-payer expenses, and CSV/JSON exports — 100% free forever.',
    iconBg: 'from-amber-500/20 to-pink-500/20 text-amber-600 dark:text-amber-300',
    hoverBorder: 'hover:border-amber-400/50',
  },
]

const FLOW_STEPS = [
  {
    step: '01',
    title: 'Sign in free',
    desc: 'Instant account with email or magic link',
    badgeClass: 'bg-orange-500/12 text-orange-600 dark:text-orange-300',
  },
  {
    step: '02',
    title: 'Pick group or friend',
    desc: 'Flatmates, Goa trip, or 1-on-1 chai',
    badgeClass: 'bg-pink-500/12 text-pink-600 dark:text-pink-300',
  },
  {
    step: '03',
    title: 'Split equally in ₹',
    desc: 'Auto-calculates exact shares per person',
    badgeClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
  },
  {
    step: '04',
    title: 'Settle via UPI',
    desc: 'Record GPay, PhonePe, Paytm, or Cash',
    badgeClass: 'bg-teal-500/12 text-teal-600 dark:text-teal-300',
  },
]

export default async function HomePage() {
  const t = await getTranslations()
  const user = await getAuthenticatedUser()

  return (
    <main className="flex-1">
      <TrackPage path="/" />

      {/* Vibrant Hero Section */}
      <section className="relative overflow-hidden border-b py-14 md:py-22 lg:py-26">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/4 h-80 w-96 rounded-full bg-gradient-to-tr from-orange-400/25 via-pink-500/20 to-transparent blur-3xl animate-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-1/4 h-80 w-[28rem] rounded-full bg-gradient-to-bl from-violet-500/25 via-cyan-400/20 to-transparent blur-3xl animate-float-gentle"
        />

        <div className="container relative max-w-screen-lg px-4">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 flex flex-col items-start gap-5 text-left animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-gradient-to-r from-orange-500/10 via-pink-500/10 to-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 backdrop-blur-sm shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-pink-500" />
                India’s Free Splitwise Alternative · ₹ INR &amp; UPI Ready
              </span>

              <h1 className="!leading-[1.08] font-extrabold text-3xl sm:text-4xl md:text-5xl tracking-tight landing-header animate-gradient-x">
                {t.rich('Homepage.title', {
                  strong: (chunks) => <strong>{chunks}</strong>,
                })}
              </h1>

              <p className="max-w-[38rem] leading-relaxed text-muted-foreground sm:text-lg">
                {t.rich('Homepage.description', {
                  strong: (chunks) => (
                    <strong className="text-foreground font-semibold">
                      {chunks}
                    </strong>
                  ),
                })}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {user ? (
                  <>
                    <Button
                      size="lg"
                      className="rounded-full splitsy-btn-gradient border-0 text-white shadow-md"
                      asChild
                    >
                      <Link href="/groups">
                        {t('Homepage.button.groups')}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                    <Button
                      size="lg"
                      variant="secondary"
                      className="rounded-full"
                      asChild
                    >
                      <Link href="/groups/create">
                        <Plus className="w-4 h-4 mr-2" />
                        {t('Groups.createGroup')}
                      </Link>
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      className="rounded-full"
                      asChild
                    >
                      <Link href="/friends">
                        <Users className="w-4 h-4 mr-2" />
                        Friends
                      </Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="lg"
                      className="rounded-full splitsy-btn-gradient border-0 text-white shadow-md"
                      asChild
                    >
                      <Link href="/signup">
                        <UserPlus className="w-4 h-4 mr-2" />
                        Start splitting free
                      </Link>
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      className="rounded-full"
                      asChild
                    >
                      <Link href="/login">
                        <LogIn className="w-4 h-4 mr-2" />
                        Sign in
                      </Link>
                    </Button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
                  ₹ Rupees default
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-pink-500" />
                  Unlimited daily expenses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-violet-500" />
                  Web &amp; Android synced
                </span>
              </div>
            </div>

            {/* Interactive Live Split Playground */}
            <div className="lg:col-span-5">
              <InteractiveSplitDemo />
            </div>
          </div>

          {/* Flow-Forward 4-Step Strip */}
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="splitsy-card-interactive rounded-2xl border bg-card/80 backdrop-blur-sm p-4 flex items-start gap-3"
              >
                <span
                  className={cn(
                    'text-xs font-extrabold rounded-xl px-2.5 py-1 tabular-nums',
                    item.badgeClass,
                  )}
                >
                  {item.step}
                </span>
                <div>
                  <p className="font-semibold text-sm">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Matrix */}
      <section className="py-14 md:py-20">
        <div className="container max-w-screen-lg px-4 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Every Splitwise feature — free for India &amp; everywhere
            </h2>
            <p className="text-muted-foreground">
              Built for flatmates, college friends, Goa trips, couples, and
              families. No daily 3-expense limit, no paywalls, no ads.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description, iconBg, hoverBorder }) => (
              <Card
                key={title}
                className={cn(
                  'group splitsy-card-interactive rounded-2xl border bg-card/85 backdrop-blur-sm',
                  hoverBorder,
                )}
              >
                <CardContent className="p-5 space-y-3">
                  <div
                    className={cn(
                      'inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6',
                      iconBg,
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-base">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-purple-950 text-white border-violet-500/30 shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-orange-500/25 via-pink-500/25 to-transparent blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-gradient-to-tr from-teal-400/20 via-indigo-500/20 to-transparent blur-2xl"
            />
            <CardContent className="relative p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-semibold uppercase tracking-wider">
                  <ShieldCheck className="h-4 w-4" />
                  All Pro Features Unlocked Free
                </div>
                <h3 className="text-xl sm:text-2xl font-bold">
                  Multiple payers, itemized bills, UPI notes, charts &amp; exports
                </h3>
                <p className="text-sm text-indigo-100/85 flex flex-wrap gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5 text-pink-300" /> Expense comments
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileSpreadsheet className="h-3.5 w-3.5 text-teal-300" /> CSV &amp; JSON
                    export
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Coins className="h-3.5 w-3.5 text-amber-300" /> Unlimited ₹ expenses
                  </span>
                </p>
              </div>
              <Button
                size="lg"
                className="shrink-0 rounded-full font-semibold splitsy-btn-gradient border-0 text-white shadow-lg"
                asChild
              >
                <Link href={user ? '/groups' : '/signup'}>
                  {user ? 'Go to Dashboard' : 'Start Splitting Free'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  )
}
