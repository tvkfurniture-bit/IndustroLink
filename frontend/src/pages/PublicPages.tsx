import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  MessageSquareText,
  Scale,
  ShieldCheck,
  SlidersHorizontal
} from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { BillingCycle } from '../types';
import {
  calculateAnnualSpendSavingsRange,
  calculateSubscriptionInvoiceMath,
  formatCurrency
} from '../utils/calculations';
import { PublicLayout } from '../components/layout/SiteLayout';
import { AlertBanner, ShareWidget } from '../components/ui/CommonUI';

export const HomePage: React.FC = () => {
  const [annualSpend, setAnnualSpend] = useState<number>(250000);
  const savings = calculateAnnualSpendSavingsRange(annualSpend);

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'center', gap: 36 }}>
            <div>
              <span
                className="badge"
                style={{ background: 'rgba(56, 189, 248, 0.16)', color: '#7DD3FC', marginBottom: 14 }}
              >
                Direct OEM Procurement · Construction · Machinery · Electrical
              </span>
              <h1>Stop Losing 5–15% to Middlemen and Slow Paper RFQs.</h1>
              <p className="hero-subtext" style={{ marginTop: 14, marginBottom: 24 }}>
                IndustroLink™ connects industrial procurement teams directly with KYC-verified OEM
                factories—powered by parametric part filters, multi-vendor bulk RFQ bidding, MOQ
                tiered pricing, and SHA-256 audit-trailed messaging.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <Link to="/catalog" className="btn btn-primary btn-lg">
                  Explore Parametric Catalog <ArrowRight size={17} />
                </Link>
                <Link
                  to="/register"
                  className="btn btn-outline btn-lg"
                  style={{ background: 'rgba(255,255,255,0.08)', color: '#FFFFFF', borderColor: '#475569' }}
                >
                  Create Free Buyer / OEM Account
                </Link>
              </div>
            </div>

            {/* Interactive Deterministic Savings Estimator */}
            <div className="card" style={{ color: 'var(--text-primary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Calculator size={18} color="var(--brand-primary)" />
                <h3 style={{ margin: 0 }}>Direct-OEM Savings Estimator</h3>
              </div>
              <p className="text-xs text-muted" style={{ marginBottom: 16 }}>
                Deterministic calculation based on eliminating 5%–15% opaque broker markups.
              </p>
              <div className="form-group">
                <label className="form-label" htmlFor="annual-spend-input">
                  Annual Hardware Procurement Spend (USD)
                </label>
                <input
                  id="annual-spend-input"
                  type="number"
                  min={0}
                  step={5000}
                  className="input mono"
                  value={annualSpend}
                  onChange={(e) => setAnnualSpend(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div
                style={{
                  background: 'var(--bg-subtle)',
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-light)'
                }}
              >
                <div className="text-xs text-muted" style={{ textTransform: 'uppercase', fontWeight: 700 }}>
                  Estimated Annual Margin Recovery (5% – 15%)
                </div>
                <div className="mono" style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--success)', marginTop: 4 }}>
                  {formatCurrency(savings.lowSavingsUsd)} – {formatCurrency(savings.highSavingsUsd)}
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  Midpoint (10%): <strong>{formatCurrency(savings.midpointUsd)}</strong> / year
                </div>
              </div>
              <Link to="/register" className="btn btn-primary" style={{ width: '100%', marginTop: 14 }}>
                Start Sourcing Directly
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Industry Verticals */}
      <section className="section">
        <div className="container">
          <div style={{ maxWidth: 680, marginBottom: 28 }}>
            <h2>Built for Technical Industrial Hardware Verticals</h2>
            <p>
              Filter components by material grade, tolerance, voltage/load ratings, certifications,
              MOQ brackets, and factory lead time.
            </p>
          </div>
          <div className="grid-3">
            {SITE_CONFIG.verticals.map((v) => (
              <div key={v.code} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <span className="badge badge-info" style={{ marginBottom: 10 }}>{v.code}</span>
                  <h3>{v.label}</h3>
                  <p className="text-sm">{v.summary}</p>
                </div>
                <Link to={`/catalog?category=${v.code}`} className="btn btn-outline btn-sm" style={{ marginTop: 12, alignSelf: 'flex-start' }}>
                  Browse {v.label} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Differentiators */}
      <section className="section section-subtle">
        <div className="container">
          <div style={{ maxWidth: 680, marginBottom: 28 }}>
            <h2>Why Procurement Teams & OEM Factories Switch to IndustroLink™</h2>
            <p>Every workflow is structured, permission-isolated, and backed by deterministic math.</p>
          </div>
          <div className="grid-4">
            <div className="card">
              <ShieldCheck size={24} color="var(--success)" />
              <h3 style={{ marginTop: 12 }}>KYC-Verified OEMs</h3>
              <p className="text-sm">
                Factories upload ISO 9001, CE, UL, RoHS, and tax licenses into an Admin-audited vault with automated expiry monitoring.
              </p>
            </div>
            <div className="card">
              <SlidersHorizontal size={24} color="var(--brand-primary)" />
              <h3 style={{ marginTop: 12 }}>Parametric Filtering</h3>
              <p className="text-sm">
                Discover exact-spec parts by material, dimensions, certification, max MOQ, and lead time—not generic keyword guesswork.
              </p>
            </div>
            <div className="card">
              <FileSpreadsheet size={24} color="var(--brand-primary)" />
              <h3 style={{ marginTop: 12 }}>Bulk RFQ & MOQ Matrix</h3>
              <p className="text-sm">
                Broadcast 50-line BOM RFQs to matched OEMs and compare volume-tiered unit pricing and freight side-by-side.
              </p>
            </div>
            <div className="card">
              <MessageSquareText size={24} color="var(--brand-primary)" />
              <h3 style={{ marginTop: 12 }}>Audit-Trailed Messaging</h3>
              <p className="text-sm">
                Every technical clarification is timestamped, immutable, and SHA-256 hashed for procurement compliance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Preview */}
      <section className="section">
        <div className="container">
          <h2 style={{ marginBottom: 24 }}>How Direct Procurement Works</h2>
          <div className="grid-4">
            {[
              { step: '01', title: 'Filter or Parse BOM', desc: 'Search parametric OEM parts or paste an unstructured BOM into the Bulk RFQ Builder.' },
              { step: '02', title: 'Auto-Match Verified OEMs', desc: 'Matched verified factories receive instant RFQ invitations and Calendar bid deadlines.' },
              { step: '03', title: 'Compare MOQ-Tiered Bids', desc: 'Evaluate isolated vendor quotes side-by-side with deterministic landed cost totals.' },
              { step: '04', title: 'Award with Full Audit Trail', desc: 'Confirm PO award with human approval and verify supplier delivery post-award.' }
            ].map((item) => (
              <div key={item.step} className="card">
                <span className="mono text-xs" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
                  STEP {item.step}
                </span>
                <h3 style={{ marginTop: 6 }}>{item.title}</h3>
                <p className="text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Customer Feedback Slots (No Fabricated Testimonials) */}
      <section className="section section-subtle">
        <div className="container">
          <div style={{ marginBottom: 22 }}>
            <h2>Customer Feedback & Pilot Reviews</h2>
            <p className="text-sm">
              IndustroLink™ publishes only verified post-award reviews tied to real awarded RFQs.
            </p>
          </div>
          <div className="grid-2">
            <div className="card" style={{ borderStyle: 'dashed' }}>
              <span className="badge badge-neutral" style={{ marginBottom: 10 }}>
                Placeholder Slot — Awaiting Verified Beta Customer Feedback
              </span>
              <p className="text-sm text-muted">
                Verified industrial buyer case study and post-award RFQ savings feedback will appear here once beta pilot awards are completed.
              </p>
            </div>
            <div className="card" style={{ borderStyle: 'dashed' }}>
              <span className="badge badge-neutral" style={{ marginBottom: 10 }}>
                Placeholder Slot — Awaiting Verified OEM Factory Feedback
              </span>
              <p className="text-sm text-muted">
                Verified OEM manufacturer onboarding and direct enterprise RFQ win feedback will appear here as factories complete initial orders.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs Preview + Bottom CTA */}
      <section className="section">
        <div className="container">
          <div className="grid-2" style={{ gap: 28, alignItems: 'start' }}>
            <div>
              <h2>Frequently Asked Questions</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
                {SITE_CONFIG.faqs.slice(0, 3).map((item) => (
                  <div key={item.q} className="card">
                    <h4>{item.q}</h4>
                    <p className="text-sm" style={{ marginBottom: 0 }}>{item.a}</p>
                  </div>
                ))}
              </div>
              <Link to="/faqs" className="btn btn-outline btn-sm" style={{ marginTop: 14 }}>
                Read All FAQs →
              </Link>
            </div>

            <div className="card" style={{ background: 'var(--bg-dark)', color: '#FFFFFF' }}>
              <h2 style={{ color: '#FFFFFF' }}>Ready to Eliminate Middleman Markup?</h2>
              <p style={{ color: '#CBD5E1', marginTop: 8, marginBottom: 20 }}>
                Register as an Industrial Buyer or OEM Factory in under two minutes with zero upfront subscription cost.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link to="/register?role=BUYER" className="btn btn-primary">
                  Register as Buyer
                </Link>
                <Link
                  to="/register?role=SUPPLIER"
                  className="btn btn-outline"
                  style={{ background: 'transparent', color: '#FFFFFF', borderColor: '#475569' }}
                >
                  Register OEM Factory
                </Link>
              </div>
              <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid #334155' }}>
                <ShareWidget title="IndustroLink™ Direct OEM Procurement" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export const HowItWorksPage: React.FC = () => (
  <PublicLayout>
    <section className="section">
      <div className="container">
        <h1>How IndustroLink™ Works</h1>
        <p style={{ maxWidth: 700, marginBottom: 28 }}>
          A dual-sided procurement engine engineered for technical buyers and genuine OEM factories.
        </p>
        <div className="grid-2">
          <div className="card">
            <span className="badge badge-info" style={{ marginBottom: 10 }}>For Industrial Buyers</span>
            <h3>Buyer Procurement Workflow</h3>
            <ol style={{ paddingLeft: 20, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
              <li>Filter verified OEM parts by material, dimensions, certifications, and MOQ.</li>
              <li>Build multi-line Bulk RFQs manually or parse pasted BOM text with Gemini AI.</li>
              <li>Publish to auto-matched Verified OEMs with Calendar-tracked bid deadlines.</li>
              <li>Compare sealed quotes side-by-side (competitors never see each other’s bids).</li>
              <li>Clarify specs in SHA-256 audit-trailed messaging and confirm your PO Award.</li>
            </ol>
            <Link to="/register?role=BUYER" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
              Start Buying Direct
            </Link>
          </div>

          <div className="card">
            <span className="badge badge-verified" style={{ marginBottom: 10 }}>For OEM Factories</span>
            <h3>Verified OEM Supplier Workflow</h3>
            <ol style={{ paddingLeft: 20, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
              <li>Create your factory profile and upload ISO 9001, CE, UL, or tax docs to the Drive vault.</li>
              <li>Receive Verified OEM status upon Admin document approval.</li>
              <li>Publish parametric parts with non-overlapping MOQ volume pricing tiers.</li>
              <li>Receive matched Bulk RFQ alerts and auto-fill quotes from your MOQ tiers.</li>
              <li>Win direct enterprise contracts with zero distributor commission erosion.</li>
            </ol>
            <Link to="/register?role=SUPPLIER" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>
              Verify Your Factory
            </Link>
          </div>
        </div>
      </div>
    </section>
  </PublicLayout>
);

export const PricingPage: React.FC = () => {
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');

  return (
    <PublicLayout>
      <section className="section">
        <div className="container">
          <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto 28px' }}>
            <h1>Transparent Subscription Tiers</h1>
            <p>
              Start free with zero hidden platform fees. Upgrade via deterministic proforma invoicing as
              your procurement volume scales.
            </p>
            <div style={{ display: 'inline-flex', gap: 8, padding: 4, background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', marginTop: 10 }}>
              <button
                type="button"
                className={`btn btn-sm ${cycle === 'MONTHLY' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setCycle('MONTHLY')}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                className={`btn btn-sm ${cycle === 'ANNUAL' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setCycle('ANNUAL')}
              >
                Annual (2 Months Free)
              </button>
            </div>
          </div>

          <div className="grid-3">
            {SITE_CONFIG.planTiers.map((plan) => {
              const math = calculateSubscriptionInvoiceMath(plan.code, cycle);
              const priceLabel =
                plan.code === 'FREE'
                  ? '$0'
                  : cycle === 'ANNUAL'
                  ? formatCurrency(math.totalAmount)
                  : formatCurrency(math.totalAmount);

              return (
                <div
                  key={plan.code}
                  className="card"
                  style={{
                    borderColor: plan.highlighted ? 'var(--brand-primary)' : 'var(--border-light)',
                    borderWidth: plan.highlighted ? 2 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}
                >
                  <div>
                    {plan.highlighted && (
                      <span className="badge badge-info" style={{ marginBottom: 8 }}>Most Popular</span>
                    )}
                    <h3>{plan.name}</h3>
                    <p className="text-sm">{plan.tagline}</p>
                    <div style={{ margin: '18px 0' }}>
                      <span className="mono" style={{ fontSize: '2rem', fontWeight: 800 }}>
                        {priceLabel}
                      </span>
                      <span className="text-xs text-muted">
                        {plan.code === 'FREE' ? ' / forever' : cycle === 'ANNUAL' ? ' / year' : ' / month'}
                      </span>
                      {cycle === 'ANNUAL' && math.discountAmount > 0 && (
                        <div className="text-xs" style={{ color: 'var(--success)', marginTop: 4 }}>
                          Saves {formatCurrency(math.discountAmount)}/year deterministically
                        </div>
                      )}
                    </div>
                    <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <li className="text-sm"><CheckCircle2 size={14} color="var(--success)" /> {plan.maxActivePartsLabel}</li>
                      <li className="text-sm"><CheckCircle2 size={14} color="var(--success)" /> {plan.maxMonthlyRfqsLabel}</li>
                      <li className="text-sm"><CheckCircle2 size={14} color="var(--success)" /> {plan.maxMonthlyBidsLabel}</li>
                      {plan.features.map((f) => (
                        <li key={f} className="text-sm">
                          <CheckCircle2 size={14} color="var(--success)" /> {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link to="/register" className={`btn ${plan.highlighted ? 'btn-primary' : 'btn-outline'}`}>
                    Get Started with {plan.name}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export const AboutPage: React.FC = () => (
  <PublicLayout>
    <section className="section">
      <div className="container" style={{ maxWidth: 880 }}>
        <h1>About IndustroLink™ & Verification Standards</h1>
        <p style={{ fontSize: '1.05rem', marginBottom: 24 }}>
          Industrial buyers across construction, machinery, and electrical hardware lose 5–15% of
          procurement budgets to fragmented brokers, paper RFQs, and unverified trading companies.
          Simultaneously, genuine OEM factories struggle to win enterprise contracts directly.
        </p>
        <div className="grid-3" style={{ marginBottom: 28 }}>
          <div className="card">
            <Building2 size={22} color="var(--brand-primary)" />
            <h3 style={{ marginTop: 10 }}>Verified OEMs Only</h3>
            <p className="text-sm">Factories must pass human Admin document review (business registration + ISO/CE/UL/RoHS) before earning the Verified OEM badge.</p>
          </div>
          <div className="card">
            <Lock size={22} color="var(--brand-primary)" />
            <h3 style={{ marginTop: 10 }}>Sealed-Bid Isolation</h3>
            <p className="text-sm">Backend RBAC guarantees suppliers never see competing factories’ unit prices or private buyer negotiations.</p>
          </div>
          <div className="card">
            <Scale size={22} color="var(--brand-primary)" />
            <h3 style={{ marginTop: 10 }}>SHA-256 Audit Trails</h3>
            <p className="text-sm">All RFQ messages and administrative approvals are append-only with cryptographic integrity verification.</p>
          </div>
        </div>
        {SITE_CONFIG.optionalOnboardingGoogleFormUrl && (
          <AlertBanner type="info">
            Attending an industrial trade expo? Pre-register your factory via our{' '}
            <a href={SITE_CONFIG.optionalOnboardingGoogleFormUrl} target="_blank" rel="noreferrer">
              Trade-Show Supplier Intake Google Form
            </a>
            .
          </AlertBanner>
        )}
      </div>
    </section>
  </PublicLayout>
);

export const ContactSupportPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiClient.submitSupportTicket({ email, subject, category, message });
      setTicketRef(res.ticketId);
      setSubject('');
      setMessage('');
      showToast('Support ticket submitted successfully.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="section">
        <div className="container" style={{ maxWidth: 720 }}>
          <h1>Contact & Support Desk</h1>
          <p>Submit KYC questions, RFQ disputes, billing inquiries, or technical support requests.</p>

          {ticketRef && (
            <AlertBanner type="success">
              Ticket logged! Reference ID: <strong className="mono">{ticketRef}</strong>. A confirmation
              has been queued to your email.
            </AlertBanner>
          )}
          {error && <AlertBanner type="error">{error}</AlertBanner>}

          <form className="card" onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="sup-email">Work Email</label>
              <input
                id="sup-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sup-cat">Topic</label>
              <select
                id="sup-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="GENERAL">General Inquiry</option>
                <option value="VERIFICATION">Supplier KYC Verification</option>
                <option value="RFQ_DISPUTE">RFQ or Bid Assistance</option>
                <option value="BILLING">Subscription & Invoice Reconciliation</option>
                <option value="TECHNICAL">Technical Issue</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sup-sub">Subject</label>
              <input
                id="sup-sub"
                type="text"
                className="input"
                required
                minLength={4}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sup-msg">Message</label>
              <textarea
                id="sup-msg"
                className="textarea"
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}
            </button>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
};

export const FaqsPage: React.FC = () => (
  <PublicLayout>
    <section className="section">
      <div className="container" style={{ maxWidth: 820 }}>
        <h1>Frequently Asked Questions</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 20 }}>
          {SITE_CONFIG.faqs.map((item) => (
            <div key={item.q} className="card">
              <h3>{item.q}</h3>
              <p style={{ marginBottom: 0 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  </PublicLayout>
);

export const TermsPage: React.FC = () => (
  <PublicLayout>
    <section className="section">
      <div className="container" style={{ maxWidth: 820 }}>
        <h1>Terms & Conditions</h1>
        <div className="card">
          <h3>1. B2B Procurement Platform Scope</h3>
          <p className="text-sm">
            IndustroLink™ provides parametric discovery, RFQ automation, MOQ pricing comparison, and
            audit-trailed communication tools for commercial industrial buyers and OEM manufacturers.
          </p>
          <h3>2. Verification & Compliance</h3>
          <p className="text-sm">
            OEM factories warrant that all uploaded compliance certificates (ISO, CE, UL, RoHS, tax
            licenses) are authentic and current. Misrepresentation results in immediate suspension.
          </p>
          <h3>3. Audit-Trailed Messaging Integrity</h3>
          <p className="text-sm">
            Messages exchanged within RFQ threads are immutable and timestamped with SHA-256 hashes
            to preserve commercial negotiation records.
          </p>
          <h3>4. Subscriptions & Invoicing</h3>
          <p className="text-sm" style={{ marginBottom: 0 }}>
            Paid subscriptions are billed via deterministic proforma invoices and activated upon
            verified payment settlement.
          </p>
        </div>
      </div>
    </section>
  </PublicLayout>
);

export const PrivacyPage: React.FC = () => (
  <PublicLayout>
    <section className="section">
      <div className="container" style={{ maxWidth: 820 }}>
        <h1>Privacy & Data Isolation Policy</h1>
        <div className="card">
          <h3>1. Data Collected</h3>
          <p className="text-sm">
            We collect business contact details, organization profiles, factory compliance documents,
            parametric catalog specs, and RFQ/quote records strictly required to operate procurement workflows.
          </p>
          <h3>2. Sealed Bid & Document Confidentiality</h3>
          <p className="text-sm">
            Supplier bids and supplier-specific messages are isolated per vendor and never exposed to
            competing manufacturers. Confidential KYC files are stored privately and served only to
            the owning supplier and authorized platform administrators.
          </p>
          <h3>3. Security & Passwords</h3>
          <p className="text-sm" style={{ marginBottom: 0 }}>
            Passwords are salted and stretched via SHA-256 before storage; session tokens are stored
            exclusively as SHA-256 digests with automatic expiration.
          </p>
        </div>
      </div>
    </section>
  </PublicLayout>
);
