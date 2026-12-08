import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { TrackPage } from '@/lib/analytics/track-page'
import { getAuthenticatedUser } from '@/lib/supabase/server'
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
  Zap,
} from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'

const FEATURES = [
  {
    icon: Divide,
    title: 'Equal & Flexible Splits',
    description:
      'Split evenly in one tap, or by exact ₹ amounts, percentages, shares, adjustments (+/-), and itemized bills.',
  },
  {
    icon: Users,
    title: 'Friends & Groups',
    description:
      'Create groups for Goa trips, flatmates, couples, or family — plus track 1-on-1 expenses directly with friends.',
  },
  {
    icon: Scale,
    title: 'Smart Debt Simplification',
    description:
      'Automatically minimize transfers across your group, or toggle off for direct person-to-person balances.',
  },
  {
    icon: IndianRupee,
    title: 'Built for ₹ INR & Global Trips',
    description:
      'Indian Rupee (₹) by default with lakhs/crores formatting, plus 170+ currencies with live exchange rates.',
  },
  {
    icon: Repeat,
    title: 'Recurring Bills & Comments',
    description:
      'Automate monthly rent, Wi-Fi, maid, or OTT splits and discuss any expense in real-time comments.',
  },
  {
    icon: BarChart3,
    title: 'Free Pro Analytics & Exports',
    description:
      'Category breakdowns, monthly charts, multi-payer expenses, and CSV/JSON exports — 100% free forever.',
  },
]

const FLOW_STEPS = [
  { step: '01', title: 'Sign in free', desc: 'Instant account with email or magic link' },
  { step: '02', title: 'Pick group or friend', desc: 'Flatmates, Goa trip, or 1-on-1 chai' },
  { step: '03', title: 'Split equally in ₹', desc: 'Auto-calculates exact shares per person' },
  { step: '04', title: 'Settle via UPI', desc: 'Record GPay, PhonePe, Paytm, or Cash' },
]

export default async function HomePage() {
  const t = await getTranslations()
  const user = await getAuthenticatedUser()

  return (
    <main className="flex-1">
      <TrackPage path="/" />

      {/* Futuristic Hero Section */}
      <section className="relative overflow-hidden border-b py-14 md:py-22 lg:py-26">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-80 w-[44rem] rounded-full bg-gradient-to-r from-emerald-500/20 via-teal-400/15 to-cyan-500/20 blur-3xl"
        />
        <div className="container relative max-w-screen-lg px-4">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 flex flex-col items-start gap-5 text-left">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" />
                India’s Free Splitwise Alternative · ₹ INR &amp; UPI Ready
              </span>

              <h1 className="!leading-[1.08] font-extrabold text-3xl sm:text-4xl md:text-5xl tracking-tight landing-header">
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
                      className="rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md splity-glow"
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
                      className="rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md splity-glow"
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
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ₹ Rupees default
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Unlimited daily expenses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Web &amp; Android synced
                </span>
              </div>
            </div>

            {/* Futuristic Glass Split Preview Card */}
            <div className="lg:col-span-5">
              <Card className="splity-glass splity-glow rounded-2xl overflow-hidden">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div>
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        Goa Weekend · Group
                      </p>
                      <h2 className="font-bold text-lg">Goa Road Trip</h2>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <Zap className="h-3 w-3" />
                      Equal Split
                    </span>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3.5 py-2.5">
                      <div>
                        <p className="font-semibold">Beach Shack Dinner</p>
                        <p className="text-xs text-muted-foreground">
                          Aarav paid ₹2,400 · 4 friends equal (₹600 each)
                        </p>
                      </div>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        +₹1,800
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3.5 py-2.5">
                      <div>
                        <p className="font-semibold">Scooter &amp; Fuel</p>
                        <p className="text-xs text-muted-foreground">
                          Priya paid ₹1,200 · 4 friends equal (₹300 each)
                        </p>
                      </div>
                      <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        -₹300
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 p-3 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Coins className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="text-xs sm:text-sm">
                        <strong>Simplified:</strong> Rohan pays Aarav via UPI
                      </span>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      ₹600
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Flow-Forward 4-Step Strip */}
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border bg-card/70 backdrop-blur-sm p-4 flex items-start gap-3"
              >
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded-lg px-2 py-1 tabular-nums">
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
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <Card
                key={title}
                className="rounded-2xl border bg-card/80 hover:border-emerald-500/40 hover:shadow-md transition-all"
              >
                <CardContent className="p-5 space-y-3">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-700 dark:text-emerald-300">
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

          <Card className="rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-950 text-emerald-50 border-emerald-800/60 shadow-xl">
            <CardContent className="p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
                  <ShieldCheck className="h-4 w-4" />
                  All Pro Features Unlocked Free
                </div>
                <h3 className="text-xl sm:text-2xl font-bold">
                  Multiple payers, itemized bills, UPI notes, charts &amp; exports
                </h3>
                <p className="text-sm text-emerald-100/80 flex flex-wrap gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" /> Expense comments
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileSpreadsheet className="h-3.5 w-3.5" /> CSV &amp; JSON
                    export
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Coins className="h-3.5 w-3.5" /> Unlimited ₹ expenses
                  </span>
                </p>
              </div>
              <Button
                size="lg"
                variant="secondary"
                className="shrink-0 rounded-full font-semibold"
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
