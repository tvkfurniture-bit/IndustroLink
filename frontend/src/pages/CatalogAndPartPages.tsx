import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FilePlus2, Filter, MapPin, ShieldCheck, Star } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { CatalogPart, SupplierPublicProfileData, Vertical } from '../types';
import {
  calculateBulkLineSavings,
  formatCurrency,
  formatDate,
  getEffectiveUnitPrice
} from '../utils/calculations';
import { PublicLayout } from '../components/layout/SiteLayout';
import {
  AlertBanner,
  CategorySchematicSvg,
  EmptyState,
  LoadingSpinner,
  ShareWidget,
  VerificationBadge
} from '../components/ui/CommonUI';

const RFQ_DRAFT_KEY = 'IND_RFQ_DRAFT_ITEMS';

export function addPartToRfqDraft(part: CatalogPart, qty?: number): void {
  try {
    const raw = window.sessionStorage.getItem(RFQ_DRAFT_KEY);
    const existing = raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
    const targetQty = Math.max(part.moq, qty || part.moq);
    if (!existing.some((it) => it.partId === part.partId)) {
      existing.push({
        partId: part.partId,
        itemName: `${part.partName} (${part.sku})`,
        requestedSpecs: part.specs || {},
        quantity: targetQty,
        unitOfMeasure: part.unitOfMeasure,
        targetUnitPrice: getEffectiveUnitPrice(part.moqTiers, targetQty).unitPrice || 0,
        baselineUnitPrice: part.baselineMarketPrice || 0,
        targetSupplierId: part.supplierId
      });
      window.sessionStorage.setItem(RFQ_DRAFT_KEY, JSON.stringify(existing));
    }
  } catch {
    // Ignore storage restriction
  }
}

export const CatalogPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { showToast, user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Vertical | ''>(
    (searchParams.get('category')?.toUpperCase() as Vertical) || ''
  );
  const [material, setMaterial] = useState('');
  const [certification, setCertification] = useState('');
  const [maxMoq, setMaxMoq] = useState<string>('');
  const [maxLeadTime, setMaxLeadTime] = useState<string>('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('VERIFICATION_DESC');

  const [items, setItems] = useState<CatalogPart[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);

  const loadCatalog = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.searchCatalog({
        query,
        category,
        material,
        certification,
        maxMoq: maxMoq ? Number(maxMoq) : '',
        maxLeadTime: maxLeadTime ? Number(maxLeadTime) : '',
        verifiedOnly,
        sortBy
      });
      if (seq !== requestSeqRef.current) return;
      setItems(res.items || []);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [query, category, material, certification, maxMoq, maxLeadTime, verifiedOnly, sortBy]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadCatalog();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [loadCatalog]);

  const handleAddToRfq = (part: CatalogPart) => {
    addPartToRfqDraft(part);
    showToast(`Added "${part.partName}" to Bulk RFQ Draft.`, 'success');
    if (user?.role === 'BUYER') {
      navigate('/buyer/rfq/new');
    }
  };

  return (
    <PublicLayout>
      <section className="section" style={{ paddingTop: 32 }}>
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 24 }}>
            <div>
              <h1>Parametric OEM Part Catalog</h1>
              <p style={{ marginBottom: 0 }}>
                Filter industrial components across verified factories by technical specs, MOQ tiers, and certifications.
              </p>
            </div>
            <Link to={user?.role === 'BUYER' ? '/buyer/rfq/new' : '/register?role=BUYER'} className="btn btn-primary btn-sm">
              <FilePlus2 size={16} /> Launch Bulk RFQ
            </Link>
          </div>

          <div className="catalog-layout">
            {/* Parametric Filter Panel */}
            <aside className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Filter size={16} color="var(--brand-primary)" />
                <h3 style={{ margin: 0 }}>Parametric Filters</h3>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-q">Keyword / SKU / Spec</label>
                <input
                  id="cat-q"
                  className="input"
                  placeholder="e.g. M12, IP65, Bearing..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-vert">Industry Vertical</label>
                <select
                  id="cat-vert"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Vertical | '')}
                >
                  <option value="">All Verticals</option>
                  {SITE_CONFIG.verticals.map((v) => (
                    <option key={v.code} value={v.code}>{v.label}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-mat">Material / Attribute</label>
                <input
                  id="cat-mat"
                  className="input"
                  placeholder="e.g. SS304, Steel, Copper"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-cert">Factory Certification</label>
                <select
                  id="cat-cert"
                  className="select"
                  value={certification}
                  onChange={(e) => setCertification(e.target.value)}
                >
                  <option value="">Any Certification</option>
                  {SITE_CONFIG.certifications.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="cat-moq">Max MOQ</label>
                  <input
                    id="cat-moq"
                    type="number"
                    min={1}
                    className="input mono"
                    placeholder="e.g. 500"
                    value={maxMoq}
                    onChange={(e) => setMaxMoq(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="cat-lt">Max Lead (d)</label>
                  <input
                    id="cat-lt"
                    type="number"
                    min={1}
                    className="input mono"
                    placeholder="e.g. 21"
                    value={maxLeadTime}
                    onChange={(e) => setMaxLeadTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-sort">Sort Results</label>
                <select id="cat-sort" className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="VERIFICATION_DESC">Verification Score (High → Low)</option>
                  <option value="PRICE_ASC">Starting Price (Low → High)</option>
                  <option value="PRICE_DESC">Starting Price (High → Low)</option>
                  <option value="MOQ_ASC">Lowest MOQ First</option>
                  <option value="LEAD_TIME_ASC">Fastest Lead Time</option>
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', cursor: 'pointer', marginBottom: 14 }}>
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                />
                Verified OEM Factories Only
              </label>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ width: '100%' }}
                onClick={() => {
                  setQuery('');
                  setCategory('');
                  setMaterial('');
                  setCertification('');
                  setMaxMoq('');
                  setMaxLeadTime('');
                  setVerifiedOnly(false);
                }}
              >
                Reset Filters
              </button>
            </aside>

            {/* Results Grid */}
            <div>
              {error && <AlertBanner type="error">{error}</AlertBanner>}

              {loading ? (
                <LoadingSpinner label="Searching parametric OEM catalog..." />
              ) : items.length === 0 ? (
                <EmptyState
                  title="No matching OEM parts found"
                  description="Adjust your parametric filters, or submit a custom multi-line Bulk RFQ to invite verified factories."
                  actionLabel="Create Custom Bulk RFQ"
                  onAction={() => navigate(user?.role === 'BUYER' ? '/buyer/rfq/new' : '/register?role=BUYER')}
                />
              ) : (
                <>
                  <div className="text-xs text-muted" style={{ marginBottom: 12 }}>
                    Showing <strong>{items.length}</strong> OEM component listing(s)
                  </div>
                  <div className="grid-2">
                    {items.map((part) => (
                      <div key={part.partId} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                            <CategorySchematicSvg category={part.category} />
                            <VerificationBadge status={part.supplierSummary.verificationStatus} />
                          </div>

                          <div className="mono text-xs text-muted" style={{ marginTop: 10 }}>
                            {part.sku} · {part.category} / {part.subCategory}
                          </div>
                          <h3 style={{ marginTop: 4, marginBottom: 6 }}>
                            <Link to={`/parts/${part.partId}`}>{part.partName}</Link>
                          </h3>
                          <p className="text-xs" style={{ marginBottom: 10 }}>
                            {part.description.slice(0, 130)}{part.description.length > 130 ? '...' : ''}
                          </p>

                          {/* Key Parametric Pills */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                            {Object.entries(part.specs || {}).slice(0, 4).map(([k, v]) => (
                              <span key={k} className="badge badge-neutral mono">
                                {k}: {v}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                            <div>
                              <span className="mono" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                                {formatCurrency(part.lowestUnitPrice)} – {formatCurrency(part.startingUnitPrice)}
                              </span>
                              <span className="text-xs text-muted"> / {part.unitOfMeasure}</span>
                            </div>
                            <span className="text-xs mono text-muted">
                              MOQ {part.moq} · {part.leadTimeDays}d
                            </span>
                          </div>

                          <div className="text-xs text-muted" style={{ marginBottom: 12 }}>
                            OEM:{' '}
                            <Link to={`/suppliers/${part.supplierId}`} style={{ fontWeight: 600 }}>
                              {part.supplierSummary.orgName}
                            </Link>{' '}
                            ({part.supplierSummary.country})
                          </div>

                          <div style={{ display: 'flex', gap: 8 }}>
                            <Link to={`/parts/${part.partId}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                              Specs & MOQ Tiers
                            </Link>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleAddToRfq(part)}
                            >
                              + Add to RFQ
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export const PartDetailPage: React.FC = () => {
  const { partId } = useParams<{ partId: string }>();
  const { showToast, user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<{
    part: CatalogPart;
    supplier: SupplierPublicProfileData['supplier'];
    reviews: SupplierPublicProfileData['reviews'];
    relatedParts: CatalogPart[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [calcQty, setCalcQty] = useState<number>(100);

  useEffect(() => {
    if (!partId) return;
    setLoading(true);
    setError('');
    apiClient
      .getPartDetails(partId)
      .then((res) => {
        setData(res);
        setCalcQty(res.part.moq || 100);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load part details.'))
      .finally(() => setLoading(false));
  }, [partId]);

  if (loading) {
    return (
      <PublicLayout>
        <LoadingSpinner label="Loading component technical specifications..." />
      </PublicLayout>
    );
  }

  if (error || !data) {
    return (
      <PublicLayout>
        <div className="container section">
          <AlertBanner type="error">{error || 'Part not found.'}</AlertBanner>
          <Link to="/catalog" className="btn btn-outline btn-sm">
            <ArrowLeft size={15} /> Back to Catalog
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const { part, supplier, reviews, relatedParts } = data;
  const tierCalc = getEffectiveUnitPrice(part.moqTiers, calcQty);
  const savings = calculateBulkLineSavings(tierCalc.unitPrice, part.baselineMarketPrice, calcQty);

  return (
    <PublicLayout>
      <section className="section" style={{ paddingTop: 28 }}>
        <div className="container">
          <Link to="/catalog" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
            <ArrowLeft size={15} /> Back to Parametric Catalog
          </Link>

          <div className="grid-2" style={{ gap: 24, alignItems: 'start' }}>
            {/* Left: Overview & Technical Specs */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <CategorySchematicSvg category={part.category} />
                <VerificationBadge status={supplier.verificationStatus} />
              </div>

              <div className="mono text-xs text-muted">
                SKU: {part.sku} · {part.category} / {part.subCategory}
              </div>
              <h1 style={{ fontSize: '1.7rem', marginTop: 6 }}>{part.partName}</h1>
              <p>{part.description}</p>

              <h3 style={{ marginTop: 20 }}>Parametric Technical Specifications</h3>
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: 320 }}>
                  <tbody>
                    <tr>
                      <th>Minimum Order Quantity (MOQ)</th>
                      <td className="mono">{part.moq} {part.unitOfMeasure}</td>
                    </tr>
                    <tr>
                      <th>Factory Lead Time</th>
                      <td className="mono">{part.leadTimeDays} days</td>
                    </tr>
                    {Object.entries(part.specs || {}).map(([k, v]) => (
                      <tr key={k}>
                        <th>{k}</th>
                        <td className="mono">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: 18 }}>
                <AlertBanner type="info">
                  <strong>Buyer Eligibility & Suitability:</strong> Commercial B2B procurement
                  orders meeting the factory MOQ ({part.moq} {part.unitOfMeasure}) qualify for direct
                  OEM pricing.
                </AlertBanner>
              </div>

              <ShareWidget title={`${part.partName} (${part.sku})`} />
            </div>

            {/* Right: MOQ Tier Calculator + Supplier Card */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="card">
                <h3>MOQ Tiered Pricing & Live Calculator</h3>
                <div className="table-scroll" style={{ marginBottom: 16 }}>
                  <table className="data-table" style={{ minWidth: 320 }}>
                    <thead>
                      <tr>
                        <th>Min Qty</th>
                        <th>Max Qty</th>
                        <th>Unit Price ({part.currency})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {part.moqTiers.map((t, idx) => (
                        <tr key={idx}>
                          <td className="mono">{t.minQty}</td>
                          <td className="mono">{t.maxQty >= 9999999 ? '∞' : t.maxQty}</td>
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {formatCurrency(t.unitPrice)} / {part.unitOfMeasure}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="calc-qty">Test Order Quantity ({part.unitOfMeasure})</label>
                  <input
                    id="calc-qty"
                    type="number"
                    min={1}
                    className="input mono"
                    value={calcQty}
                    onChange={(e) => setCalcQty(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>

                {!tierCalc.moqMet ? (
                  <AlertBanner type="warning">
                    Quantity is below factory MOQ ({tierCalc.minMoq} {part.unitOfMeasure}).
                  </AlertBanner>
                ) : (
                  <div style={{ background: 'var(--bg-subtle)', padding: 14, borderRadius: 'var(--radius-sm)', marginBottom: 14 }}>
                    <div className="text-xs text-muted">
                      Active Tier Unit Price: <strong className="mono">{formatCurrency(tierCalc.unitPrice)}</strong>
                    </div>
                    <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: 4 }}>
                      Subtotal: {formatCurrency(tierCalc.lineSubtotal)}
                    </div>
                    {savings.savingsAmount > 0 && (
                      <div className="text-xs" style={{ color: 'var(--success)', marginTop: 4 }}>
                        Saves {formatCurrency(savings.savingsAmount)} ({savings.savingsPercent}%) vs. baseline market price!
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    addPartToRfqDraft(part, calcQty);
                    showToast('Added to Bulk RFQ Builder.', 'success');
                    navigate(user?.role === 'BUYER' ? '/buyer/rfq/new' : '/register?role=BUYER');
                  }}
                >
                  <FilePlus2 size={16} /> Add to Bulk RFQ ({calcQty} {part.unitOfMeasure})
                </button>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0 }}>{supplier.orgName}</h3>
                  <VerificationBadge status={supplier.verificationStatus} />
                </div>
                <p className="text-xs text-muted" style={{ marginTop: 6 }}>
                  <MapPin size={12} /> {supplier.city ? `${supplier.city}, ` : ''}{supplier.country} · Verification Score:{' '}
                  <strong className="mono">{supplier.verificationScore}/100</strong>
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {supplier.approvedBadges.map((b) => (
                    <span key={b.docType} className="badge badge-verified">
                      <CheckCircle2 size={12} /> {b.docType}
                    </span>
                  ))}
                </div>
                <Link to={`/suppliers/${supplier.supplierId}`} className="btn btn-outline btn-sm">
                  View Full Factory Profile & Reviews ({reviews.length}) →
                </Link>
              </div>
            </div>
          </div>

          {/* Related Parts */}
          {relatedParts.length > 0 && (
            <div style={{ marginTop: 36 }}>
              <h2>Related {part.category} Components</h2>
              <div className="grid-4" style={{ marginTop: 14 }}>
                {relatedParts.map((rel) => (
                  <div key={rel.partId} className="card">
                    <div className="mono text-xs text-muted">{rel.sku}</div>
                    <h4 style={{ marginTop: 4 }}>
                      <Link to={`/parts/${rel.partId}`}>{rel.partName}</Link>
                    </h4>
                    <div className="mono text-sm" style={{ fontWeight: 700 }}>
                      From {formatCurrency(rel.lowestUnitPrice)} / {rel.unitOfMeasure}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
};

export const SupplierProfilePage: React.FC = () => {
  const { supplierId } = useParams<{ supplierId: string }>();
  const [data, setData] = useState<SupplierPublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supplierId) return;
    setLoading(true);
    apiClient
      .getSupplierPublicProfile(supplierId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load supplier profile.'))
      .finally(() => setLoading(false));
  }, [supplierId]);

  if (loading) {
    return (
      <PublicLayout>
        <LoadingSpinner label="Loading verified factory profile..." />
      </PublicLayout>
    );
  }

  if (error || !data) {
    return (
      <PublicLayout>
        <div className="container section">
          <AlertBanner type="error">{error || 'Supplier not found.'}</AlertBanner>
        </div>
      </PublicLayout>
    );
  }

  const { supplier, parts, reviews } = data;

  return (
    <PublicLayout>
      <section className="section" style={{ paddingTop: 30 }}>
        <div className="container">
          <div className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1 style={{ margin: 0, fontSize: '1.8rem' }}>{supplier.orgName}</h1>
                  <VerificationBadge status={supplier.verificationStatus} />
                </div>
                <p className="text-sm text-muted" style={{ marginTop: 6 }}>
                  {supplier.industryVertical} OEM · {supplier.city ? `${supplier.city}, ` : ''}{supplier.country} ·
                  Verification Score <strong className="mono">{supplier.verificationScore}/100</strong>
                </p>
              </div>
              <ShareWidget title={`${supplier.orgName} — Verified OEM Factory`} />
            </div>

            <div className="grid-4" style={{ marginTop: 18 }}>
              <div className="stat-card">
                <div className="stat-label">Avg Lead Time</div>
                <div className="stat-value">{supplier.leadTimeAvgDays}d</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Min Order Value</div>
                <div className="stat-value">{formatCurrency(supplier.minOrderValueUsd)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Verified Rating</div>
                <div className="stat-value">{supplier.reviewCount > 0 ? `${supplier.averageRating}/5` : 'New'}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Active SKUs</div>
                <div className="stat-value">{parts.length}</div>
              </div>
            </div>

            {supplier.factoryCapacityDesc && (
              <p className="text-sm" style={{ marginTop: 16 }}>
                <strong>Factory Capabilities:</strong> {supplier.factoryCapacityDesc}
              </p>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {supplier.approvedBadges.length === 0 ? (
                <span className="text-xs text-muted">No verified compliance certificates published yet.</span>
              ) : (
                supplier.approvedBadges.map((b) => (
                  <span key={b.docType} className="badge badge-verified">
                    <ShieldCheck size={13} /> {b.docType} (Exp: {formatDate(b.expiryDate)})
                  </span>
                ))
              )}
            </div>
          </div>

          <h2>Active OEM Parts ({parts.length})</h2>
          {parts.length === 0 ? (
            <EmptyState title="No Active Parts Listed" description="This factory has not published active catalog SKUs yet." />
          ) : (
            <div className="grid-3" style={{ marginTop: 14, marginBottom: 32 }}>
              {parts.map((p) => (
                <div key={p.partId} className="card">
                  <div className="mono text-xs text-muted">{p.sku}</div>
                  <h4 style={{ marginTop: 4 }}>
                    <Link to={`/parts/${p.partId}`}>{p.partName}</Link>
                  </h4>
                  <div className="mono text-sm" style={{ fontWeight: 700, marginTop: 6 }}>
                    From {formatCurrency(p.lowestUnitPrice)} / {p.unitOfMeasure} (MOQ {p.moq})
                  </div>
                </div>
              ))}
            </div>
          )}

          <h2>Verified Post-Award Buyer Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted">No verified post-award reviews recorded yet.</p>
          ) : (
            <div className="grid-2" style={{ marginTop: 12 }}>
              {reviews.map((rv) => (
                <div key={rv.reviewId} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong className="text-sm">{rv.buyerOrgName}</strong>
                    <span className="badge badge-verified">
                      <Star size={12} /> Quality {rv.qualityRating}/5 · Delivery {rv.deliveryRating}/5
                    </span>
                  </div>
                  <p className="text-sm" style={{ marginBottom: 6 }}>{rv.comment}</p>
                  <span className="text-xs text-muted">Verified Awarded RFQ · {formatDate(rv.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
};
