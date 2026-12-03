import { SITE_CONFIG } from '../config/siteConfig';
import { BillingCycle, MoqLookupResult, MoqTier, PlanTier } from '../types';

export function roundCurrency(val: number): number {
  const num = Number(val) || 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(val: number | null | undefined, currency = 'USD'): string {
  const safe = roundCurrency(Number(val) || 0);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(safe);
  } catch {
    return `$${safe.toFixed(2)}`;
  }
}

export function formatDate(isoString?: string | null): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '—';
  return d.toISOString().substring(0, 10);
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '—';
  return d.toISOString().replace('T', ' ').substring(0, 16) + ' UTC';
}

/**
 * Deterministic MOQ tier unit price lookup matching backend PricingEngine.
 */
export function getEffectiveUnitPrice(tiers: MoqTier[], quantity: number): MoqLookupResult {
  const qty = Number(quantity) || 0;
  if (!Array.isArray(tiers) || tiers.length === 0 || qty <= 0) {
    return {
      moqMet: false,
      minMoq: 0,
      unitPrice: 0,
      lineSubtotal: 0,
      matchedTier: null
    };
  }

  const sorted = [...tiers].sort((a, b) => Number(a.minQty) - Number(b.minQty));
  const minMoq = Number(sorted[0].minQty);

  if (qty < minMoq) {
    return {
      moqMet: false,
      minMoq,
      unitPrice: roundCurrency(sorted[0].unitPrice),
      lineSubtotal: 0,
      matchedTier: null
    };
  }

  let matched = sorted[sorted.length - 1];
  for (const tier of sorted) {
    if (qty >= Number(tier.minQty) && qty <= Number(tier.maxQty)) {
      matched = tier;
      break;
    }
  }

  const unitPrice = roundCurrency(matched.unitPrice);
  return {
    moqMet: true,
    minMoq,
    unitPrice,
    lineSubtotal: roundCurrency(unitPrice * qty),
    matchedTier: matched
  };
}

export function validateMoqTiersClient(tiers: MoqTier[]): string | null {
  if (!Array.isArray(tiers) || tiers.length === 0) {
    return 'At least one MOQ pricing tier is required.';
  }
  const sorted = [...tiers].sort((a, b) => Number(a.minQty) - Number(b.minQty));
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    if (!Number.isInteger(Number(t.minQty)) || Number(t.minQty) < 1) {
      return `Tier ${i + 1}: Minimum quantity must be a whole integer >= 1.`;
    }
    if (!Number.isInteger(Number(t.maxQty)) || Number(t.maxQty) < Number(t.minQty)) {
      return `Tier ${i + 1}: Maximum quantity must be >= minimum quantity.`;
    }
    if (Number(t.unitPrice) <= 0 || !isFinite(Number(t.unitPrice))) {
      return `Tier ${i + 1}: Unit price must be greater than 0.`;
    }
    if (i > 0 && Number(t.minQty) <= Number(sorted[i - 1].maxQty)) {
      return `Tier ${i + 1} minQty (${t.minQty}) overlaps with previous tier maxQty (${sorted[i - 1].maxQty}).`;
    }
  }
  return null;
}

export function calculateBulkLineSavings(
  quotedUnitPrice: number,
  baselineUnitPrice: number,
  quantity: number
): {
  baselineTotal: number;
  quotedTotal: number;
  savingsAmount: number;
  savingsPercent: number;
} {
  const qty = Math.max(0, Number(quantity) || 0);
  const quotedTotal = roundCurrency((Number(quotedUnitPrice) || 0) * qty);
  const baselineTotal = roundCurrency((Number(baselineUnitPrice) || 0) * qty);
  if (baselineTotal <= 0 || quotedTotal <= 0 || quotedTotal >= baselineTotal) {
    return {
      baselineTotal,
      quotedTotal,
      savingsAmount: 0,
      savingsPercent: 0
    };
  }
  const savingsAmount = roundCurrency(baselineTotal - quotedTotal);
  const savingsPercent = Math.round((savingsAmount / baselineTotal) * 1000) / 10;
  return {
    baselineTotal,
    quotedTotal,
    savingsAmount,
    savingsPercent
  };
}

/**
 * Deterministic 5-15% middleman-elimination estimator for public ROI widget.
 */
export function calculateAnnualSpendSavingsRange(annualSpendUsd: number): {
  lowSavingsUsd: number;
  highSavingsUsd: number;
  midpointUsd: number;
} {
  const spend = Math.max(0, Number(annualSpendUsd) || 0);
  const lowSavingsUsd = roundCurrency(spend * 0.05);
  const highSavingsUsd = roundCurrency(spend * 0.15);
  const midpointUsd = roundCurrency((lowSavingsUsd + highSavingsUsd) / 2);
  return { lowSavingsUsd, highSavingsUsd, midpointUsd };
}

/**
 * Deterministic subscription invoice preview matching backend PricingEngine.
 */
export function calculateSubscriptionInvoiceMath(
  planTier: PlanTier,
  billingCycle: BillingCycle
): {
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
} {
  const cfg = SITE_CONFIG.planTiers.find((p) => p.code === planTier);
  if (!cfg || planTier === 'FREE') {
    return { subtotal: 0, discountAmount: 0, totalAmount: 0 };
  }
  const subtotal = billingCycle === 'ANNUAL' ? roundCurrency(cfg.monthlyUsd * 12) : roundCurrency(cfg.monthlyUsd);
  const totalAmount = billingCycle === 'ANNUAL' ? roundCurrency(cfg.annualUsd) : subtotal;
  const discountAmount = roundCurrency(subtotal - totalAmount);
  return { subtotal, discountAmount, totalAmount };
}
