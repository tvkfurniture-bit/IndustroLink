import { describe, expect, it } from 'vitest';
import { MoqTier } from '../types';
import {
  calculateAnnualSpendSavingsRange,
  calculateBulkLineSavings,
  calculateSubscriptionInvoiceMath,
  getEffectiveUnitPrice,
  roundCurrency,
  validateMoqTiersClient
} from './calculations';

describe('IndustroLink Deterministic Financial & MOQ Calculations', () => {
  const sampleTiers: MoqTier[] = [
    { minQty: 100, maxQty: 499, unitPrice: 12.5 },
    { minQty: 500, maxQty: 1999, unitPrice: 10.25 },
    { minQty: 2000, maxQty: 9999999, unitPrice: 8.75 }
  ];

  it('rounds floating-point currency values deterministically', () => {
    expect(roundCurrency(19.99 * 3)).toBe(59.97);
    expect(roundCurrency(1.005)).toBe(1.01);
  });

  it('rejects quantities below MOQ and matches exact tier brackets', () => {
    const below = getEffectiveUnitPrice(sampleTiers, 99);
    expect(below.moqMet).toBe(false);
    expect(below.minMoq).toBe(100);
    expect(below.lineSubtotal).toBe(0);

    const tier1 = getEffectiveUnitPrice(sampleTiers, 100);
    expect(tier1.moqMet).toBe(true);
    expect(tier1.unitPrice).toBe(12.5);
    expect(tier1.lineSubtotal).toBe(1250);

    const tier2Edge = getEffectiveUnitPrice(sampleTiers, 500);
    expect(tier2Edge.unitPrice).toBe(10.25);
    expect(tier2Edge.lineSubtotal).toBe(5125);

    const tier3 = getEffectiveUnitPrice(sampleTiers, 2500);
    expect(tier3.unitPrice).toBe(8.75);
    expect(tier3.lineSubtotal).toBe(21875);
  });

  it('validates non-overlapping MOQ pricing tiers', () => {
    expect(validateMoqTiersClient([])).toContain('At least one');
    expect(
      validateMoqTiersClient([
        { minQty: 100, maxQty: 500, unitPrice: 10 },
        { minQty: 500, maxQty: 1000, unitPrice: 8 }
      ])
    ).toContain('overlaps');
    expect(
      validateMoqTiersClient([
        { minQty: 200, maxQty: 100, unitPrice: 10 }
      ])
    ).toContain('Maximum quantity');
    expect(validateMoqTiersClient(sampleTiers)).toBeNull();
  });

  it('computes deterministic bulk RFQ savings against baseline price', () => {
    const res = calculateBulkLineSavings(8.5, 10.0, 1000);
    expect(res.baselineTotal).toBe(10000);
    expect(res.quotedTotal).toBe(8500);
    expect(res.savingsAmount).toBe(1500);
    expect(res.savingsPercent).toBe(15);

    const noSavings = calculateBulkLineSavings(12, 10, 100);
    expect(noSavings.savingsAmount).toBe(0);
    expect(noSavings.savingsPercent).toBe(0);
  });

  it('calculates 5% to 15% annual margin recovery range', () => {
    const est = calculateAnnualSpendSavingsRange(200000);
    expect(est.lowSavingsUsd).toBe(10000);
    expect(est.highSavingsUsd).toBe(30000);
    expect(est.midpointUsd).toBe(20000);
  });

  it('calculates deterministic subscription invoice totals and annual discounts', () => {
    const proMonthly = calculateSubscriptionInvoiceMath('PRO', 'MONTHLY');
    expect(proMonthly).toEqual({ subtotal: 79, discountAmount: 0, totalAmount: 79 });

    const proAnnual = calculateSubscriptionInvoiceMath('PRO', 'ANNUAL');
    expect(proAnnual).toEqual({ subtotal: 948, discountAmount: 158, totalAmount: 790 });

    const entAnnual = calculateSubscriptionInvoiceMath('ENTERPRISE', 'ANNUAL');
    expect(entAnnual).toEqual({ subtotal: 2988, discountAmount: 498, totalAmount: 2490 });

    const free = calculateSubscriptionInvoiceMath('FREE', 'MONTHLY');
    expect(free).toEqual({ subtotal: 0, discountAmount: 0, totalAmount: 0 });
  });
});
