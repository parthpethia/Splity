'use client'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { Participant } from '@/generated/prisma/browser'
import { Currency } from '@/lib/currency'
import { randomId } from '@/lib/random'
import { distributeAmount } from '@/lib/shares'
import {
  amountAsMinorUnits,
  formatAmountAsDecimal,
  formatCurrency,
} from '@/lib/utils'
import { Calculator, ListChecks, Plus, Trash2 } from 'lucide-react'
import { useLocale } from 'next-intl'
import { useState } from 'react'

export type ItemizedLineItem = {
  id: string
  name: string
  amount: number // minor units
  participantIds: string[]
}

export function AdjustmentSplitDialog({
  participants,
  totalAmountDecimal,
  currency,
  selectedParticipantIds,
  onApply,
}: {
  participants: Participant[]
  totalAmountDecimal: number
  currency: Currency
  selectedParticipantIds: string[]
  onApply: (shares: { participant: string; shares: string }[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [adjustments, setAdjustments] = useState<Record<string, string>>({})
  const locale = useLocale()
  const { toast } = useToast()

  const activeIds =
    selectedParticipantIds.length > 0
      ? selectedParticipantIds
      : participants.map((p) => p.id)

  const totalMinor = amountAsMinorUnits(totalAmountDecimal || 0, currency)
  const adjustmentMinorMap = new Map<string, number>()
  let totalAdjustments = 0
  for (const id of activeIds) {
    const val = amountAsMinorUnits(Number(adjustments[id]) || 0, currency)
    adjustmentMinorMap.set(id, val)
    totalAdjustments += val
  }

  const remainingEqualPool = totalMinor - totalAdjustments
  const baseShares = distributeAmount(remainingEqualPool, activeIds.length)
  const computedMinorMap = new Map<string, number>()
  activeIds.forEach((id, idx) => {
    computedMinorMap.set(id, baseShares[idx] + (adjustmentMinorMap.get(id) ?? 0))
  })

  const hasInvalidNegative = [...computedMinorMap.values()].some((v) => v <= 0)

  const handleApply = () => {
    if (totalMinor <= 0) {
      toast({
        title: 'Enter expense amount first',
        description: 'Set the total expense amount before applying adjustments.',
        variant: 'destructive',
      })
      return
    }
    if (hasInvalidNegative) {
      toast({
        title: 'Adjustment too large',
        description:
          'Every included participant must end up with a share greater than 0.',
        variant: 'destructive',
      })
      return
    }
    onApply(
      activeIds.map((id) => ({
        participant: id,
        shares: formatAmountAsDecimal(computedMinorMap.get(id) ?? 0, currency),
      })),
    )
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <Calculator className="h-3.5 w-3.5" />
          Split by adjustment (+/-)
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Split equally with adjustments</DialogTitle>
          <DialogDescription>
            Enter extra (+) or reduced (-) amounts per person; the remaining{' '}
            {formatCurrency(currency, totalMinor, locale)} is split equally.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
          {participants
            .filter((p) => activeIds.includes(p.id))
            .map((p) => {
              const finalShare = computedMinorMap.get(p.id) ?? 0
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 border-b pb-2 last:border-b-0"
                >
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Final share: {formatCurrency(currency, finalShare, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">
                      {currency.symbol}
                    </span>
                    <Input
                      className="w-24 text-sm"
                      type="number"
                      step={10 ** -currency.decimal_digits}
                      placeholder="0.00"
                      value={adjustments[p.id] ?? ''}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          [p.id]: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              )
            })}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleApply}>
            Apply split
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ItemizedSplitDialog({
  participants,
  currency,
  initialItems,
  onApply,
}: {
  participants: Participant[]
  currency: Currency
  initialItems?: ItemizedLineItem[]
  onApply: (result: {
    totalDecimal: number
    shares: { participant: string; shares: string }[]
    items: ItemizedLineItem[]
  }) => void
}) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<
    { id: string; name: string; priceStr: string; participantIds: string[] }[]
  >(() =>
    initialItems && initialItems.length > 0
      ? initialItems.map((it) => ({
          id: it.id,
          name: it.name,
          priceStr: formatAmountAsDecimal(it.amount, currency),
          participantIds: it.participantIds,
        }))
      : [
          {
            id: randomId(),
            name: '',
            priceStr: '',
            participantIds: participants.map((p) => p.id),
          },
        ],
  )
  const [taxTipPercent, setTaxTipPercent] = useState('0')
  const locale = useLocale()
  const { toast } = useToast()

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: randomId(),
        name: '',
        priceStr: '',
        participantIds: participants.map((p) => p.id),
      },
    ])
  }

  const computeTotals = () => {
    const subtotalByParticipant = new Map<string, number>()
    for (const p of participants) subtotalByParticipant.set(p.id, 0)

    const validItems: ItemizedLineItem[] = []
    let subtotalMinor = 0

    for (const row of items) {
      const minor = amountAsMinorUnits(Number(row.priceStr) || 0, currency)
      if (minor <= 0 || row.participantIds.length === 0) continue
      validItems.push({
        id: row.id,
        name: row.name.trim() || 'Item',
        amount: minor,
        participantIds: row.participantIds,
      })
      subtotalMinor += minor
      const perPerson = distributeAmount(minor, row.participantIds.length)
      row.participantIds.forEach((pid, idx) => {
        subtotalByParticipant.set(
          pid,
          (subtotalByParticipant.get(pid) ?? 0) + perPerson[idx],
        )
      })
    }

    const taxPct = Math.max(0, Number(taxTipPercent) || 0)
    const taxMinor = Math.round((subtotalMinor * taxPct) / 100)
    const totalMinor = subtotalMinor + taxMinor

    const finalByParticipant = new Map<string, number>()
    if (subtotalMinor > 0 && taxMinor > 0) {
      let distributedTax = 0
      const entries = participants
        .map((p) => ({
          id: p.id,
          sub: subtotalByParticipant.get(p.id) ?? 0,
        }))
        .filter((e) => e.sub > 0)

      entries.forEach((e, idx) => {
        const shareTax =
          idx === entries.length - 1
            ? taxMinor - distributedTax
            : Math.round((taxMinor * e.sub) / subtotalMinor)
        distributedTax += shareTax
        finalByParticipant.set(e.id, e.sub + shareTax)
      })
    } else {
      for (const [id, sub] of subtotalByParticipant) {
        if (sub > 0) finalByParticipant.set(id, sub)
      }
    }

    return { validItems, totalMinor, finalByParticipant }
  }

  const { validItems, totalMinor, finalByParticipant } = computeTotals()

  const handleApply = () => {
    if (validItems.length === 0 || totalMinor <= 0) {
      toast({
        title: 'Add at least one item',
        description:
          'Enter a price and select at least one person for an item.',
        variant: 'destructive',
      })
      return
    }
    const shares = [...finalByParticipant.entries()]
      .filter(([, amount]) => amount > 0)
      .map(([participant, amount]) => ({
        participant,
        shares: formatAmountAsDecimal(amount, currency),
      }))
    onApply({
      totalDecimal: Number(formatAmountAsDecimal(totalMinor, currency)),
      shares,
      items: validItems,
    })
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <ListChecks className="h-3.5 w-3.5" />
          Itemize receipt
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Itemized receipt split</DialogTitle>
          <DialogDescription>
            Add individual items, select who shared each item, and optionally
            apply tax or tip proportionally.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
          {items.map((row, idx) => (
            <div key={row.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  placeholder={`Item ${idx + 1} (e.g. Pizza)`}
                  value={row.name}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it) =>
                        it.id === row.id ? { ...it, name: e.target.value } : it,
                      ),
                    )
                  }
                />
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs text-muted-foreground">
                    {currency.symbol}
                  </span>
                  <Input
                    className="w-24"
                    type="number"
                    min={0}
                    step={10 ** -currency.decimal_digits}
                    placeholder="0.00"
                    value={row.priceStr}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it) =>
                          it.id === row.id
                            ? { ...it, priceStr: e.target.value }
                            : it,
                        ),
                      )
                    }
                  />
                </div>
                {items.length > 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive shrink-0"
                    onClick={() =>
                      setItems((prev) => prev.filter((it) => it.id !== row.id))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                {participants.map((p) => {
                  const checked = row.participantIds.includes(p.id)
                  return (
                    <label
                      key={p.id}
                      className="flex items-center gap-1.5 text-xs cursor-pointer"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) => {
                          setItems((prev) =>
                            prev.map((it) => {
                              if (it.id !== row.id) return it
                              const nextIds = c
                                ? [...it.participantIds, p.id]
                                : it.participantIds.filter((id) => id !== p.id)
                              return { ...it, participantIds: nextIds }
                            }),
                          )
                        }}
                      />
                      <span>{p.name}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={addItemRow}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Add item
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="tax-tip-pct" className="text-xs">
              Tax / Tip %
            </Label>
            <Input
              id="tax-tip-pct"
              type="number"
              min={0}
              max={100}
              step="0.5"
              className="w-20 h-8 text-sm"
              value={taxTipPercent}
              onChange={(e) => setTaxTipPercent(e.target.value)}
            />
          </div>
          <div className="text-sm font-semibold tabular-nums">
            Total: {formatCurrency(currency, totalMinor, locale)}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleApply}>
            Apply itemized split
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
