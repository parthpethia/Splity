'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { Check, Coins, Minus, Plus, RotateCcw, Sparkles, Zap } from 'lucide-react'
import { useState } from 'react'

type Scenario = {
  id: string
  emoji: string
  label: string
  groupName: string
  expenseTitle: string
  payer: string
  defaultAmount: number
  presets: number[]
  accent: string
}

const SCENARIOS: Scenario[] = [
  {
    id: 'goa',
    emoji: '🏖️',
    label: 'Goa Trip',
    groupName: 'Goa Road Trip',
    expenseTitle: 'Beach Shack Dinner',
    payer: 'Aarav',
    defaultAmount: 2400,
    presets: [1200, 2400, 3600, 4800],
    accent: 'from-orange-500/15 via-pink-500/10 to-violet-500/15',
  },
  {
    id: 'flat',
    emoji: '🏠',
    label: 'Flatmates',
    groupName: 'Indiranagar 3BHK',
    expenseTitle: 'Wi-Fi & Groceries',
    payer: 'Priya',
    defaultAmount: 1800,
    presets: [900, 1800, 3000, 4500],
    accent: 'from-teal-500/15 via-cyan-500/10 to-indigo-500/15',
  },
  {
    id: 'pizza',
    emoji: '🍕',
    label: 'Pizza Night',
    groupName: 'Friday Hangout',
    expenseTitle: 'Woodfired Pizzas',
    payer: 'Rohan',
    defaultAmount: 1500,
    presets: [600, 1200, 1500, 2400],
    accent: 'from-amber-500/15 via-rose-500/10 to-fuchsia-500/15',
  },
]

const FRIENDS = [
  { name: 'Aarav', gradient: 'from-orange-500 to-pink-500' },
  { name: 'Priya', gradient: 'from-pink-500 to-violet-600' },
  { name: 'Rohan', gradient: 'from-violet-600 to-indigo-500' },
  { name: 'Neha', gradient: 'from-teal-500 to-cyan-500' },
  { name: 'Kabir', gradient: 'from-amber-500 to-orange-500' },
]

function formatInr(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

export function InteractiveSplitDemo() {
  const [scenarioIndex, setScenarioIndex] = useState(0)
  const [amount, setAmount] = useState(SCENARIOS[0].defaultAmount)
  const [peopleCount, setPeopleCount] = useState(4)
  const [settled, setSettled] = useState(false)

  const scenario = SCENARIOS[scenarioIndex]
  const activeFriends = FRIENDS.slice(0, peopleCount)
  const perPerson = Math.round(amount / peopleCount)
  const netOwedToPayer = Math.max(0, amount - perPerson)
  const receiver =
    activeFriends.find((f) => f.name !== scenario.payer)?.name ?? 'Friend'

  const handleSelectScenario = (idx: number) => {
    setScenarioIndex(idx)
    setAmount(SCENARIOS[idx].defaultAmount)
    setSettled(false)
  }

  return (
    <Card className="splity-glass splity-glow rounded-3xl overflow-hidden border-violet-500/20 animate-fade-up">
      <div className="h-1.5 w-full splitsy-spectrum-bar" />
      <CardContent className="p-5 space-y-4">
        {/* Scenario Switcher */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SCENARIOS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectScenario(idx)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-all duration-200 cursor-pointer active:scale-95',
                  idx === scenarioIndex
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-muted/80 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-500/12 px-2.5 py-1 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
            <Zap className="h-3 w-3 text-amber-500" />
            Try live
          </span>
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b pb-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wider truncate">
              {scenario.groupName} · Live Split
            </p>
            <h2 className="font-bold text-base sm:text-lg truncate">
              {scenario.expenseTitle}
            </h2>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-muted/70 px-1.5 py-1 shrink-0">
            <button
              type="button"
              aria-label="Decrease amount"
              onClick={() => {
                setAmount((prev) => Math.max(200, prev - 200))
                setSettled(false)
              }}
              className="h-6 w-6 rounded-lg inline-flex items-center justify-center hover:bg-background transition-colors cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-extrabold text-sm tabular-nums min-w-[3.75rem] text-center">
              {formatInr(amount)}
            </span>
            <button
              type="button"
              aria-label="Increase amount"
              onClick={() => {
                setAmount((prev) => Math.min(25000, prev + 200))
                setSettled(false)
              }}
              className="h-6 w-6 rounded-lg inline-flex items-center justify-center hover:bg-background transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Quick Amount Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {scenario.presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setAmount(preset)
                setSettled(false)
              }}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-all cursor-pointer active:scale-95',
                amount === preset
                  ? 'bg-pink-500/15 text-pink-700 dark:text-pink-300 ring-1 ring-pink-500/35'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {formatInr(preset)}
            </button>
          ))}
        </div>

        {/* Friends Count & Avatars */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">
              Split equally between {peopleCount} friends
            </span>
            <div className="flex items-center gap-1">
              {[2, 3, 4, 5].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    setPeopleCount(count)
                    setSettled(false)
                  }}
                  className={cn(
                    'h-6 w-6 rounded-full text-[11px] font-bold transition-all cursor-pointer active:scale-90',
                    peopleCount === count
                      ? 'bg-gradient-to-br from-orange-500 to-pink-500 text-white shadow-sm'
                      : 'bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeFriends.map((friend) => {
              const isPayer = friend.name === scenario.payer
              return (
                <div
                  key={friend.name}
                  className="flex items-center gap-1.5 rounded-full border bg-card/80 pl-1 pr-2.5 py-1 text-xs shadow-2xs transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <span
                    className={cn(
                      'inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white',
                      friend.gradient,
                    )}
                  >
                    {friend.name[0]}
                  </span>
                  <span className="font-medium">{friend.name}</span>
                  <span
                    className={cn(
                      'font-bold tabular-nums',
                      settled
                        ? 'text-teal-600 dark:text-teal-400'
                        : isPayer
                          ? 'text-teal-600 dark:text-teal-400'
                          : 'text-rose-600 dark:text-rose-400',
                    )}
                  >
                    {settled
                      ? '₹0'
                      : isPayer
                        ? `+${formatInr(netOwedToPayer)}`
                        : `-${formatInr(perPerson)}`}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Live Result & Interactive Settle Trigger */}
        <div
          className={cn(
            'rounded-2xl border p-3.5 transition-all duration-300 bg-gradient-to-r',
            settled
              ? 'border-teal-500/40 from-teal-500/15 via-cyan-500/10 to-indigo-500/15'
              : `border-violet-500/25 ${scenario.accent}`,
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={cn(
                  'h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300',
                  settled
                    ? 'bg-teal-500 text-white scale-110'
                    : 'bg-primary/15 text-primary',
                )}
              >
                {settled ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Coins className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {settled
                    ? 'All balances settled via UPI!'
                    : `${receiver} → ${scenario.payer} via UPI`}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {settled
                    ? 'Everyone is squared up 🎉'
                    : `${formatInr(perPerson)} per person · Zero fees`}
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant={settled ? 'outline' : 'default'}
              onClick={() => setSettled((prev) => !prev)}
              className={cn(
                'rounded-full text-xs h-8 px-3 shrink-0',
                !settled && 'splitsy-btn-gradient border-0 text-white',
              )}
            >
              {settled ? (
                <>
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Reset
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3 mr-1" />
                  Settle
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
