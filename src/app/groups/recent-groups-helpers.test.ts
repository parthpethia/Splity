import { computeDashboardBalanceSummary } from './recent-groups-helpers'

describe('computeDashboardBalanceSummary', () => {
  it('sums shared groups and 1-on-1 direct friend balances without double-counting shared groups', () => {
    const groups = [
      { id: 'grp_goa', currency: '₹', currencyCode: 'INR', myBalance: 180000 }, // +₹1,800
      { id: 'grp_flat', currency: '₹', currencyCode: 'INR', myBalance: -60000 }, // -₹600
    ]
    const friends = [
      {
        directGroupId: 'direct_priya',
        // Combined `balances` would include grp_goa too; only `directBalances` belongs here
        directBalances: [{ currency: '₹', currencyCode: 'INR', amount: 25000 }], // +₹250
        balances: [{ currency: '₹', currencyCode: 'INR', amount: 205000 }],
      },
      {
        directGroupId: 'direct_rohan',
        directBalances: [{ currency: '₹', currencyCode: 'INR', amount: -15000 }], // -₹150
        balances: [{ currency: '₹', currencyCode: 'INR', amount: -75000 }],
      },
    ]

    const summary = computeDashboardBalanceSummary(groups, friends)
    expect(summary).toHaveLength(1)
    expect(summary[0].owedToYou).toBe(205000) // ₹1,800 + ₹250 = ₹2,050
    expect(summary[0].youOwe).toBe(75000) // ₹600 + ₹150 = ₹750
    expect(summary[0].net).toBe(130000) // +₹1,300
    expect(summary[0].net).toBe(summary[0].owedToYou - summary[0].youOwe)
  })

  it('keeps distinct currencies isolated and deduplicates duplicate group/direct IDs', () => {
    const groups = [
      { id: 'g1', currency: '₹', currencyCode: 'INR', myBalance: 50000 },
      { id: 'g1', currency: '₹', currencyCode: 'INR', myBalance: 50000 },
      { id: 'g2', currency: '$', currencyCode: 'USD', myBalance: -2500 },
    ]
    const friends = [
      {
        directGroupId: 'd1',
        directBalances: [{ currency: '₹', currencyCode: 'INR', amount: 10000 }],
      },
      {
        directGroupId: 'd1',
        directBalances: [{ currency: '₹', currencyCode: 'INR', amount: 10000 }],
      },
    ]

    const summary = computeDashboardBalanceSummary(groups, friends)
    expect(summary).toHaveLength(2)

    const inr = summary.find((b) => b.currency.code === 'INR')!
    const usd = summary.find((b) => b.currency.code === 'USD')!
    expect(inr.owedToYou).toBe(60000)
    expect(inr.youOwe).toBe(0)
    expect(inr.net).toBe(60000)

    expect(usd.owedToYou).toBe(0)
    expect(usd.youOwe).toBe(2500)
    expect(usd.net).toBe(-2500)
  })
})
