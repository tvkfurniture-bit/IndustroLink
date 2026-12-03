import { DocType, PlanTier, UnitOfMeasure, Vertical } from '../types';

export interface PlanDisplayConfig {
  code: PlanTier;
  name: string;
  tagline: string;
  monthlyUsd: number;
  annualUsd: number;
  maxActivePartsLabel: string;
  maxMonthlyRfqsLabel: string;
  maxMonthlyBidsLabel: string;
  features: string[];
  highlighted?: boolean;
}

const ENV_API_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_APPS_SCRIPT_URL || '';

export const SITE_CONFIG = {
  appName: 'IndustroLink™',
  tagline: 'Direct OEM Industrial Procurement & Bulk RFQ Automation',
  supportEmail: 'operations@industrolink.example.com',
  apiBaseUrl: ENV_API_URL.trim(),

  // Optional external Google Form URL for offline trade-show supplier pre-screening
  optionalOnboardingGoogleFormUrl: '',

  // Configurable Social Links rendered in global footer
  socialLinks: {
    linkedin: 'https://www.linkedin.com',
    twitterX: 'https://x.com',
    youtube: 'https://www.youtube.com',
    whatsapp: 'https://wa.me/'
  },

  verticals: [
    {
      code: 'CONSTRUCTION' as Vertical,
      label: 'Construction Hardware',
      summary: 'Structural fasteners, anchor bolts, scaffolding couplers, rebar couplers, heavy brackets.'
    },
    {
      code: 'MACHINERY' as Vertical,
      label: 'Machinery Components',
      summary: 'Precision CNC shafts, bearings, hydraulic fittings, industrial valves, gearboxes.'
    },
    {
      code: 'ELECTRICAL' as Vertical,
      label: 'Electrical Hardware',
      summary: 'IP65+ enclosures, industrial switchgear, armored cable glands, busbars, DIN-rail relays.'
    }
  ],

  certifications: ['ISO9001', 'CE', 'UL', 'ROHS'] as const,

  docTypeLabels: {
    ISO9001: 'ISO 9001 Quality Management',
    CE: 'CE Conformity Certificate',
    UL: 'UL Safety Listing',
    ROHS: 'RoHS Compliance Declaration',
    TAX_LICENSE: 'Factory Business / Tax Registration',
    FACTORY_AUDIT: 'Third-Party Factory Audit Report'
  } as Record<DocType, string>,

  unitsOfMeasure: ['PCS', 'KG', 'METERS', 'SETS'] as UnitOfMeasure[],

  planTiers: [
    {
      code: 'FREE',
      name: 'Standard Free',
      tagline: 'Start direct OEM sourcing or factory listing at $0/month.',
      monthlyUsd: 0,
      annualUsd: 0,
      maxActivePartsLabel: 'Up to 15 active OEM SKUs',
      maxMonthlyRfqsLabel: 'Up to 5 Bulk RFQs / month',
      maxMonthlyBidsLabel: 'Up to 10 new RFQ bids / month',
      features: [
        'Parametric industrial part search',
        'MOQ tiered pricing tables',
        'Audit-trailed SHA-256 RFQ messaging',
        'Basic factory profile & Drive KYC upload'
      ]
    },
    {
      code: 'PRO',
      name: 'Verified Pro',
      tagline: 'Built for active industrial procurement teams and OEM factories.',
      monthlyUsd: 79,
      annualUsd: 790,
      maxActivePartsLabel: 'Up to 500 active OEM SKUs',
      maxMonthlyRfqsLabel: 'Unlimited multi-vendor Bulk RFQs',
      maxMonthlyBidsLabel: 'Unlimited RFQ quote submissions',
      highlighted: true,
      features: [
        'Priority placement in Parametric Catalog',
        'Unlimited Bulk RFQs & OEM bids',
        'AI BOM-to-RFQ parser & bid anomaly summary',
        'Automated Google Calendar bid deadline sync'
      ]
    },
    {
      code: 'ENTERPRISE',
      name: 'Enterprise OEM / Team',
      tagline: 'High-volume factory catalogs and enterprise sourcing desks.',
      monthlyUsd: 249,
      annualUsd: 2490,
      maxActivePartsLabel: 'Unlimited active OEM SKUs',
      maxMonthlyRfqsLabel: 'Unlimited Bulk RFQs & BOM imports',
      maxMonthlyBidsLabel: 'Unlimited RFQ bids & priority matching',
      features: [
        'Everything in Verified Pro',
        'Unlimited catalog SKUs & spec sheets',
        'Deterministic cost-savings & ledger exports',
        'Dedicated verification & compliance priority'
      ]
    }
  ] as PlanDisplayConfig[],

  faqs: [
    {
      q: 'How does IndustroLink™ help buyers save 5–15% on hardware procurement?',
      a: 'Instead of purchasing through multi-tier brokers who add opaque 5–15% markups, buyers issue structured multi-line RFQs directly to KYC-verified OEM factories and compare transparent MOQ-tiered unit pricing side by side.'
    },
    {
      q: 'How are OEM factories verified before receiving the Verified badge?',
      a: 'Every supplier submits business/tax registration and compliance certificates (ISO 9001, CE, UL, RoHS) into an isolated compliance vault. Platform administrators verify document authenticity and expiry dates prior to issuing the Verified OEM badge.'
    },
    {
      q: 'Are suppliers able to see competing vendors’ bid prices?',
      a: 'No. Strict backend authorization isolates every supplier quote and supplier-originated message thread. Only the requesting buyer organization (and authorized platform auditors) can view the side-by-side bid comparison matrix.'
    },
    {
      q: 'How do MOQ pricing tiers work during RFQ bidding?',
      a: 'OEM factories define non-overlapping quantity brackets (e.g., 100–499, 500–1,999, 2,000+ units). When a buyer requests a specific quantity, the platform deterministically calculates the exact bracket price and line subtotal.'
    },
    {
      q: 'How are paid Pro and Enterprise subscriptions billed?',
      a: 'Upgrading generates a deterministic Proforma Invoice PDF stored securely in Google Drive. Submit your bank transfer reference in Billing Settings for Admin confirmation and instant plan activation.'
    }
  ]
};

export function isBackendConfigured(): boolean {
  return Boolean(SITE_CONFIG.apiBaseUrl && SITE_CONFIG.apiBaseUrl.startsWith('https://'));
}
