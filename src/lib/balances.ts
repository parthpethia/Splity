import { Participant } from '@/generated/prisma/browser'
import { getGroupExpenses } from '@/lib/api'
import { getExpenseShares } from '@/lib/shares'

export type Balances = Record<
  Participant['id'],
  { paid: number; paidFor: number; total: number }
>

export type Reimbursement = {
  from: Participant['id']
  to: Participant['id']
  amount: number
}

export function getExpensePayers(expense: {
  amount: number
  paidBy: { id: string }
  payers?: { participantId?: string; participant?: { id: string }; amount: number }[]
}): { participantId: string; amount: number }[] {
  if (expense.payers && expense.payers.length > 0) {
    return expense.payers
      .map((p) => ({
        participantId: p.participantId ?? p.participant?.id ?? '',
        amount: p.amount,
      }))
      .filter((p) => p.participantId !== '' && p.amount !== 0)
  }
  return [{ participantId: expense.paidBy.id, amount: expense.amount }]
}

export type BalanceExpenseInput = {
  id: string
  amount: number
  splitMode: 'EVENLY' | 'BY_SHARES' | 'BY_PERCENTAGE' | 'BY_AMOUNT'
  paidBy: { id: string }
  payers?: { participantId?: string; participant?: { id: string }; amount: number }[]
  paidFor: { participant: { id: string }; shares: number }[]
}

export function getBalances(expenses: BalanceExpenseInput[]): Balances {
  const balances: Balances = {}

  for (const expense of expenses) {
    for (const payer of getExpensePayers(expense)) {
      if (!balances[payer.participantId])
        balances[payer.participantId] = { paid: 0, paidFor: 0, total: 0 }
      balances[payer.participantId].paid += payer.amount
    }

    const dividedAmounts = getExpenseShares({
      id: expense.id,
      amount: expense.amount,
      splitMode: expense.splitMode,
      paidFor: expense.paidFor.map(({ participant, shares }) => ({
        participantId: participant.id,
        shares,
      })),
    })

    dividedAmounts.forEach((dividedAmount, participantId) => {
      if (!balances[participantId])
        balances[participantId] = { paid: 0, paidFor: 0, total: 0 }

      balances[participantId].paidFor += dividedAmount
    })
  }

  // Every share is apportioned as a whole minor unit, so the rounding below is
  // a no-op and only kept as a guard. It is what used to break the books: the
  // accumulated float totals were rounded per participant, which does not
  // preserve a sum, and the residue ended up in the group's total balance.
  for (const participantId in balances) {
    // add +0 to avoid negative zeros
    balances[participantId].paidFor =
      Math.round(balances[participantId].paidFor) + 0
    balances[participantId].paid = Math.round(balances[participantId].paid) + 0

    balances[participantId].total =
      balances[participantId].paid - balances[participantId].paidFor
  }
  return balances
}

export function getPublicBalances(reimbursements: Reimbursement[]): Balances {
  const balances: Balances = {}
  reimbursements.forEach((reimbursement) => {
    if (!balances[reimbursement.from])
      balances[reimbursement.from] = { paid: 0, paidFor: 0, total: 0 }

    if (!balances[reimbursement.to])
      balances[reimbursement.to] = { paid: 0, paidFor: 0, total: 0 }

    balances[reimbursement.from].paidFor += reimbursement.amount
    balances[reimbursement.from].total -= reimbursement.amount

    balances[reimbursement.to].paid += reimbursement.amount
    balances[reimbursement.to].total += reimbursement.amount
  })
  return balances
}

/**
 * A comparator that is stable across reimbursements.
 * This ensures that a participant executing a suggested reimbursement
 * does not result in completely new repayment suggestions.
 */
function compareBalancesForReimbursements(b1: any, b2: any): number {
  // positive balances come before negative balances
  if (b1.total > 0 && 0 > b2.total) {
    return -1
  } else if (b2.total > 0 && 0 > b1.total) {
    return 1
  }
  // if signs match, sort based on userid
  return b1.participantId < b2.participantId ? -1 : 1
}

export function getSuggestedReimbursements(
  balances: Balances,
): Reimbursement[] {
  const balancesArray = Object.entries(balances)
    .map(([participantId, { total }]) => ({ participantId, total }))
    .filter((b) => b.total !== 0)
  balancesArray.sort(compareBalancesForReimbursements)
  const reimbursements: Reimbursement[] = []
  while (balancesArray.length > 1) {
    const first = balancesArray[0]
    const last = balancesArray[balancesArray.length - 1]
    const amount = first.total + last.total
    if (first.total > -last.total) {
      reimbursements.push({
        from: last.participantId,
        to: first.participantId,
        amount: -last.total,
      })
      first.total = amount
      balancesArray.pop()
    } else {
      reimbursements.push({
        from: last.participantId,
        to: first.participantId,
        amount: first.total,
      })
      last.total = amount
      balancesArray.shift()
    }
  }
  return reimbursements.filter(({ amount }) => Math.round(amount) + 0 !== 0)
}

/**
 * Computes direct pairwise debts without transitive debt simplification across
 * third parties (matching Splitwise's "Simplify group debts: OFF").
 */
export function getPairwiseReimbursements(
  expenses: NonNullable<Awaited<ReturnType<typeof getGroupExpenses>>>,
): Reimbursement[] {
  // Canonical key: "a|b" where a < b; positive means b owes a, negative means a owes b.
  const pairwise = new Map<string, number>()

  const addEdge = (from: string, to: string, amount: number) => {
    if (from === to || amount === 0) return
    if (from < to) {
      const key = `${from}|${to}`
      pairwise.set(key, (pairwise.get(key) ?? 0) - amount)
    } else {
      const key = `${to}|${from}`
      pairwise.set(key, (pairwise.get(key) ?? 0) + amount)
    }
  }

  for (const expense of expenses) {
    const netInExpense = new Map<string, number>()

    for (const payer of getExpensePayers(expense)) {
      netInExpense.set(
        payer.participantId,
        (netInExpense.get(payer.participantId) ?? 0) + payer.amount,
      )
    }

    const shares = getExpenseShares({
      id: expense.id,
      amount: expense.amount,
      splitMode: expense.splitMode,
      paidFor: expense.paidFor.map(({ participant, shares }) => ({
        participantId: participant.id,
        shares,
      })),
    })
    for (const [participantId, share] of shares) {
      netInExpense.set(
        participantId,
        (netInExpense.get(participantId) ?? 0) - share,
      )
    }

    const creditors: { id: string; amount: number }[] = []
    const debtors: { id: string; amount: number }[] = []
    for (const [id, delta] of netInExpense) {
      if (delta > 0) creditors.push({ id, amount: delta })
      else if (delta < 0) debtors.push({ id, amount: -delta })
    }

    creditors.sort((a, b) => (a.id < b.id ? -1 : 1))
    debtors.sort((a, b) => (a.id < b.id ? -1 : 1))

    let ci = 0
    let di = 0
    while (ci < creditors.length && di < debtors.length) {
      const creditor = creditors[ci]
      const debtor = debtors[di]
      const transfer = Math.min(creditor.amount, debtor.amount)
      if (transfer > 0) {
        addEdge(debtor.id, creditor.id, transfer)
        creditor.amount -= transfer
        debtor.amount -= transfer
      }
      if (creditor.amount === 0) ci++
      if (debtor.amount === 0) di++
    }
  }

  const result: Reimbursement[] = []
  for (const [key, net] of [...pairwise.entries()].sort((a, b) =>
    a[0] < b[0] ? -1 : 1,
  )) {
    const [a, b] = key.split('|')
    const rounded = Math.round(net) + 0
    if (rounded > 0) {
      result.push({ from: b, to: a, amount: rounded })
    } else if (rounded < 0) {
      result.push({ from: a, to: b, amount: -rounded })
    }
  }
  return result
}
