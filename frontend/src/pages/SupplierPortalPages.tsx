import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  Download,
  Edit3,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2
} from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { useAuth } from '../context/AuthContext';
import { apiClient, downloadBase64File } from '../services/apiClient';
import {
  BillingCycle,
  CatalogPart,
  DocType,
  Invoice,
  MoqTier,
  PlanTier,
  RfqDetailResponse,
  RfqMessage,
  RfqSummary,
  SupplierDoc,
  ThreadSummary,
  UnitOfMeasure,
  Vertical
} from '../types';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  roundCurrency,
  validateMoqTiersClient
} from '../utils/calculations';
import { PortalLayout } from '../components/layout/SiteLayout';
import {
  AlertBanner,
  ConfirmModal,
  EmptyState,
  FileUploadBox,
  LoadingSpinner,
  ShareWidget,
  StatusBadge,
  VerificationBadge
} from '../components/ui/CommonUI';

/* =========================================================================
   1. SUPPLIER DASHBOARD
   ========================================================================= */

export const SupplierDashboardPage: React.FC = () => {
  const { organization } = useAuth();
  const [rfqs, setRfqs] = useState<RfqSummary[]>([]);
  const [partsCount, setPartsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([apiClient.getSupplierRfqs(), apiClient.getMyParts()])
      .then(([rfqRes, partsRes]) => {
        setRfqs(rfqRes);
        setPartsCount(partsRes.filter((p) => p.status === 'ACTIVE').length);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const quotedCount = rfqs.filter((r) => Boolean(r.myQuote)).length;
  const wonCount = rfqs.filter((r) => r.myQuote?.status === 'AWARDED').length;

  return (
    <PortalLayout title="OEM Factory Dashboard">
      {organization?.verificationStatus !== 'VERIFIED' && (
        <AlertBanner type="warning">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span>
              Your factory verification status is <strong>{organization?.verificationStatus}</strong>.
              Upload compliance documents (ISO 9001, CE, UL, Tax License) to earn the Verified OEM
              badge and receive matched enterprise RFQs.
            </span>
            <Link to="/supplier/verification" className="btn btn-primary btn-sm">
              Open Compliance Vault →
            </Link>
          </div>
        </AlertBanner>
      )}

      {error && <AlertBanner type="error">{error}</AlertBanner>}

      <div className="grid-4" style={{ marginBottom: 22 }}>
        <div className="stat-card">
          <div className="stat-label">Invited RFQs</div>
          <div className="stat-value">{rfqs.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Quotes Submitted</div>
          <div className="stat-value">{quotedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Contracts Won</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{wonCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Catalog SKUs</div>
          <div className="stat-value">{partsCount}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Matched Bulk RFQ Opportunities</h3>
          <Link to="/supplier/catalog" className="btn btn-outline btn-sm">
            Manage Catalog & MOQ Tiers
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading invited RFQs..." />
        ) : rfqs.length === 0 ? (
          <EmptyState
            title="No RFQ Invitations Yet"
            description="Ensure your factory compliance vault is verified and your parametric parts are published as ACTIVE."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>RFQ #</th>
                  <th>Buyer & Title</th>
                  <th>Match</th>
                  <th>RFQ Status</th>
                  <th>My Quote</th>
                  <th>Bid Deadline</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rfqs.map((r) => (
                  <tr key={r.rfqId}>
                    <td className="mono" style={{ fontWeight: 700 }}>{r.rfqNumber}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.title}</div>
                      <div className="text-xs text-muted">{r.buyerOrgName} ({r.buyerCountry}) · {r.itemCount} items</div>
                    </td>
                    <td className="mono">{r.matchScore}%</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      {r.myQuote ? (
                        <div>
                          <span className="mono" style={{ fontWeight: 700 }}>{formatCurrency(r.myQuote.grandTotal)}</span>
                          <div><StatusBadge status={r.myQuote.status} /></div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted">Not Quoted</span>
                      )}
                    </td>
                    <td className="text-xs mono">{formatDateTime(r.bidDeadline)}</td>
                    <td>
                      <Link to={`/supplier/rfqs/${r.rfqId}`} className="btn btn-primary btn-sm">
                        {r.myQuote ? 'View / Revise' : 'Submit Quote'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

/* =========================================================================
   2. SUPPLIER CATALOG & MOQ PRICING TIER MANAGER
   ========================================================================= */

export const SupplierCatalogPage: React.FC = () => {
  const { showToast } = useAuth();
  const [parts, setParts] = useState<CatalogPart[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [specHint, setSpecHint] = useState('');

  // Form state
  const [partId, setPartId] = useState<string>('');
  const [sku, setSku] = useState('');
  const [partName, setPartName] = useState('');
  const [category, setCategory] = useState<Vertical>('MACHINERY');
  const [subCategory, setSubCategory] = useState('');
  const [description, setDescription] = useState('');
  const [unitOfMeasure, setUnitOfMeasure] = useState<UnitOfMeasure>('PCS');
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [baselineMarketPrice, setBaselineMarketPrice] = useState(0);
  const [imageDriveId, setImageDriveId] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'DRAFT'>('ACTIVE');
  const [specRows, setSpecRows] = useState<Array<{ key: string; val: string }>>([
    { key: 'Material', val: '' },
    { key: 'Standard', val: '' }
  ]);
  const [moqTiers, setMoqTiers] = useState<MoqTier[]>([
    { minQty: 100, maxQty: 499, unitPrice: 12.5 },
    { minQty: 500, maxQty: 9999999, unitPrice: 10.2 }
  ]);

  const loadParts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getMyParts();
      setParts(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load catalog.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadParts();
  }, [loadParts]);

  const resetForm = () => {
    setPartId('');
    setSku('');
    setPartName('');
    setSubCategory('');
    setDescription('');
    setLeadTimeDays(14);
    setBaselineMarketPrice(0);
    setImageDriveId('');
    setStatus('ACTIVE');
    setSpecRows([
      { key: 'Material', val: '' },
      { key: 'Standard', val: '' }
    ]);
    setMoqTiers([
      { minQty: 100, maxQty: 499, unitPrice: 12.5 },
      { minQty: 500, maxQty: 9999999, unitPrice: 10.2 }
    ]);
    setSpecHint('');
  };

  const loadPartIntoForm = (p: CatalogPart) => {
    setPartId(p.partId);
    setSku(p.sku);
    setPartName(p.partName);
    setCategory(p.category);
    setSubCategory(p.subCategory);
    setDescription(p.description);
    setUnitOfMeasure(p.unitOfMeasure);
    setLeadTimeDays(p.leadTimeDays);
    setBaselineMarketPrice(p.baselineMarketPrice || 0);
    setImageDriveId(p.imageDriveId || '');
    setStatus(p.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE');
    const entries = Object.entries(p.specs || {});
    setSpecRows(entries.length > 0 ? entries.map(([key, val]) => ({ key, val })) : [{ key: 'Material', val: '' }]);
    setMoqTiers(p.moqTiers.length > 0 ? p.moqTiers : [{ minQty: p.moq || 100, maxQty: 9999999, unitPrice: 10 }]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSpecUpload = async (fileData: { fileName: string; mimeType: string; base64Data: string }) => {
    try {
      const saved = await apiClient.uploadGeneralAttachment({
        purpose: 'PART_SPEC',
        ...fileData
      });
      setImageDriveId(saved.driveFileId);
      showToast(`Uploaded "${saved.fileName}" to Drive Vault.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File upload failed.', 'error');
    }
  };

  const handleSavePart = async (e: React.FormEvent) => {
    e.preventDefault();
    const tierError = validateMoqTiersClient(moqTiers);
    if (tierError) {
      showToast(tierError, 'error');
      return;
    }

    const specs: Record<string, string> = {};
    specRows.forEach((r) => {
      if (r.key.trim() && r.val.trim()) specs[r.key.trim()] = r.val.trim();
    });

    setBusy(true);
    try {
      await apiClient.upsertPart({
        partId: partId || undefined,
        sku,
        partName,
        category,
        subCategory,
        description,
        specs,
        unitOfMeasure,
        leadTimeDays: Number(leadTimeDays),
        baselineMarketPrice: Number(baselineMarketPrice) || 0,
        status,
        imageDriveId: imageDriveId || undefined,
        moqTiers
      });
      showToast(partId ? 'Part updated in catalog.' : 'Part published to catalog.', 'success');
      resetForm();
      await loadParts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save part.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckSpecs = async () => {
    const specs: Record<string, string> = {};
    specRows.forEach((r) => {
      if (r.key.trim() && r.val.trim()) specs[r.key.trim()] = r.val.trim();
    });
    try {
      const res = await apiClient.adviseSpecCompleteness({
        category,
        title: partName || 'Industrial Part',
        specs
      });
      setSpecHint(
        `Completeness Score: ${res.completenessScore}/100 (${res.source}). ` +
          (res.recommendations[0] || 'Attributes complete.')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Advisor failed.', 'error');
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveId) return;
    setBusy(true);
    try {
      await apiClient.archivePart(archiveId);
      setArchiveId(null);
      showToast('Part archived.', 'info');
      await loadParts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Archive failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalLayout title="Parametric Catalog & MOQ Tier Manager">
      <form className="card" onSubmit={handleSavePart} style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h3 style={{ margin: 0 }}>{partId ? 'Edit OEM Part' : 'Add New Parametric Part'}</h3>
          {partId && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid-3">
          <div className="form-group">
            <label className="form-label">SKU / Factory Part #</label>
            <input className="input mono" required value={sku} onChange={(e) => setSku(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Part Name</label>
            <input className="input" required value={partName} onChange={(e) => setPartName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value as Vertical)}>
              {SITE_CONFIG.verticals.map((v) => (
                <option key={v.code} value={v.code}>{v.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid-4">
          <div className="form-group">
            <label className="form-label">Sub-Category</label>
            <input className="input" required placeholder="e.g. Hex Bolts, Bearings" value={subCategory} onChange={(e) => setSubCategory(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Unit</label>
            <select className="select" value={unitOfMeasure} onChange={(e) => setUnitOfMeasure(e.target.value as UnitOfMeasure)}>
              {SITE_CONFIG.unitsOfMeasure.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Lead Time (Days)</label>
            <input type="number" min={1} className="input mono" required value={leadTimeDays} onChange={(e) => setLeadTimeDays(Number(e.target.value))} />
          </div>
          <div className="form-group">
            <label className="form-label">Broker Baseline Price ($)</label>
            <input type="number" min={0} step="0.01" className="input mono" value={baselineMarketPrice} onChange={(e) => setBaselineMarketPrice(Number(e.target.value))} />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Technical Description</label>
          <textarea className="textarea" required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <FileUploadBox
          label="Optional Part Photo or Spec Sheet (PDF, PNG, JPG — max 4 MB)"
          accept=".pdf,.png,.jpg,.jpeg"
          onFileReady={handleSpecUpload}
        />

        {/* Parametric Attributes */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
          <strong className="text-sm">Parametric Attributes (Material, Dimensions, Tolerance, Rating)</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleCheckSpecs}>
              <Sparkles size={14} /> Check Spec Completeness
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setSpecRows((prev) => [...prev, { key: '', val: '' }])}
            >
              <Plus size={14} /> Attribute
            </button>
          </div>
        </div>
        {specHint && <AlertBanner type="info">{specHint}</AlertBanner>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          {specRows.map((row, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="Attribute (e.g. Material)"
                value={row.key}
                onChange={(e) => {
                  const copy = [...specRows];
                  copy[idx].key = e.target.value;
                  setSpecRows(copy);
                }}
              />
              <input
                className="input mono"
                placeholder="Value (e.g. SS304 / IP65)"
                value={row.val}
                onChange={(e) => {
                  const copy = [...specRows];
                  copy[idx].val = e.target.value;
                  setSpecRows(copy);
                }}
              />
              {specRows.length > 1 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} color="var(--danger)" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* MOQ Pricing Tiers */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <strong className="text-sm">MOQ Volume Pricing Tiers (Non-Overlapping)</strong>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              const lastMax = moqTiers[moqTiers.length - 1]?.maxQty || 100;
              setMoqTiers((prev) => [
                ...prev,
                { minQty: lastMax >= 9999999 ? 1000 : lastMax + 1, maxQty: 9999999, unitPrice: 9.0 }
              ]);
            }}
          >
            <Plus size={14} /> Add Tier
          </button>
        </div>
        <div className="table-scroll" style={{ marginBottom: 16 }}>
          <table className="data-table" style={{ minWidth: 420 }}>
            <thead>
              <tr>
                <th>Min Qty</th>
                <th>Max Qty (9999999 = ∞)</th>
                <th>Unit Price (USD)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {moqTiers.map((t, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      type="number"
                      min={1}
                      className="input mono"
                      value={t.minQty}
                      onChange={(e) => {
                        const copy = [...moqTiers];
                        copy[idx].minQty = Number(e.target.value);
                        setMoqTiers(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={1}
                      className="input mono"
                      value={t.maxQty}
                      onChange={(e) => {
                        const copy = [...moqTiers];
                        copy[idx].maxQty = Number(e.target.value);
                        setMoqTiers(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0.0001}
                      step="0.01"
                      className="input mono"
                      value={t.unitPrice}
                      onChange={(e) => {
                        const copy = [...moqTiers];
                        copy[idx].unitPrice = Number(e.target.value);
                        setMoqTiers(copy);
                      }}
                    />
                  </td>
                  <td>
                    {moqTiers.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setMoqTiers((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} color="var(--danger)" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <select className="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'DRAFT')}>
            <option value="ACTIVE">Publish as ACTIVE</option>
            <option value="DRAFT">Save as DRAFT</option>
          </select>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : partId ? 'Update Part & Tiers' : 'Save Part & MOQ Tiers'}
          </button>
        </div>
      </form>

      {/* Catalog Table */}
      <div className="card">
        <h3>Your Factory Catalog ({parts.length})</h3>
        {loading ? (
          <LoadingSpinner label="Loading parts..." />
        ) : parts.length === 0 ? (
          <EmptyState title="No Catalog SKUs Yet" description="Add your first parametric industrial part above to appear in buyer searches." />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Part Name</th>
                  <th>Category</th>
                  <th>MOQ</th>
                  <th>Tiers</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((p) => (
                  <tr key={p.partId}>
                    <td className="mono">{p.sku}</td>
                    <td>{p.partName}</td>
                    <td>{p.category}</td>
                    <td className="mono">{p.moq} {p.unitOfMeasure}</td>
                    <td className="mono">{p.moqTiers.length}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {p.status !== 'ARCHIVED' && (
                          <>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => loadPartIntoForm(p)}>
                              <Edit3 size={13} /> Edit
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setArchiveId(p.partId)}>
                              <Archive size={13} color="var(--danger)" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(archiveId)}
        title="Archive Catalog Part"
        message="Archived parts are hidden from public buyer searches. Continue?"
        confirmLabel="Archive Part"
        danger
        busy={busy}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveId(null)}
      />
    </PortalLayout>
  );
};

/* =========================================================================
   3. SUPPLIER RFQ BIDDING WORKSPACE
   ========================================================================= */

export const SupplierRfqBidPage: React.FC = () => {
  const { rfqId } = useParams<{ rfqId: string }>();
  const { user, showToast } = useAuth();

  const [detail, setDetail] = useState<RfqDetailResponse | null>(null);
  const [messages, setMessages] = useState<RfqMessage[]>([]);
  const [msgBody, setMsgBody] = useState('');
  const [linePrices, setLinePrices] = useState<Record<string, { unitPrice: number; moqMet: boolean }>>({});
  const [freightCost, setFreightCost] = useState(0);
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [paymentTerms, setPaymentTerms] = useState('30% Deposit, 70% Prior to Shipment');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!rfqId) return;
    setLoading(true);
    try {
      const [rfqRes, msgRes] = await Promise.all([
        apiClient.getRfqDetail(rfqId),
        apiClient.getRfqMessages(rfqId)
      ]);
      setDetail(rfqRes);
      setMessages(msgRes);

      const existing = rfqRes.quotes[0];
      const initialPrices: Record<string, { unitPrice: number; moqMet: boolean }> = {};
      rfqRes.items.forEach((it) => {
        const prevLine = existing?.lineQuotes.find((l) => l.rfqItemId === it.rfqItemId);
        const suggested = rfqRes.moqSuggestions[it.rfqItemId];
        initialPrices[it.rfqItemId] = {
          unitPrice: prevLine?.unitPrice || suggested?.unitPrice || it.targetUnitPrice || 1,
          moqMet: prevLine ? prevLine.moqMet : suggested ? suggested.moqMet : true
        };
      });
      setLinePrices(initialPrices);
      if (existing) {
        setFreightCost(existing.freightCost);
        setLeadTimeDays(existing.leadTimeDays);
        setValidUntil(existing.validUntil.slice(0, 10));
        setPaymentTerms(existing.paymentTerms);
        setNotes(existing.notes);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load RFQ.', 'error');
    } finally {
      setLoading(false);
    }
  }, [rfqId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading || !detail) {
    return (
      <PortalLayout title="RFQ Bidding Workspace">
        <LoadingSpinner label="Loading RFQ specifications..." />
      </PortalLayout>
    );
  }

  const { rfq, items, quotes, moqSuggestions } = detail;
  const itemsSubtotal = roundCurrency(
    items.reduce((sum, it) => sum + (linePrices[it.rfqItemId]?.unitPrice || 0) * it.quantity, 0)
  );
  const grandTotal = roundCurrency(itemsSubtotal + (Number(freightCost) || 0));

  const handleDownloadSpec = async () => {
    if (!rfq.attachmentDriveId) return;
    try {
      const f = await apiClient.getAuthorizedFile(rfq.attachmentDriveId, 'RFQ_ATTACHMENT');
      downloadBase64File(f.fileName, f.mimeType, f.base64Data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to download attachment.', 'error');
    }
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqId) return;
    setBusy(true);
    try {
      await apiClient.submitQuote({
        rfqId,
        lineQuotes: items.map((it) => ({
          rfqItemId: it.rfqItemId,
          unitPrice: Number(linePrices[it.rfqItemId]?.unitPrice) || 0.01,
          moqMet: linePrices[it.rfqItemId]?.moqMet !== false
        })),
        freightCost: Number(freightCost) || 0,
        leadTimeDays: Number(leadTimeDays),
        validUntil: new Date(validUntil).toISOString(),
        paymentTerms,
        notes
      });
      showToast('Quote submitted securely!', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Quote submission failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqId || !msgBody.trim()) return;
    setBusy(true);
    try {
      const sent = await apiClient.sendRfqMessage({ rfqId, body: msgBody });
      setMessages((prev) => [...prev, sent]);
      setMsgBody('');
      showToast('Message sent.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Message failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalLayout title={`Bid Workspace — ${rfq.rfqNumber}`}>
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>{rfq.title}</h3>
            <p className="text-xs text-muted" style={{ marginTop: 4 }}>
              Buyer: {rfq.buyerOrgName} · Delivery: {rfq.deliveryLocation} · Deadline: {formatDateTime(rfq.bidDeadline)}
            </p>
          </div>
          <StatusBadge status={rfq.status} />
        </div>
        {rfq.attachmentDriveId && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadSpec}>
            <Download size={14} /> Download Buyer Spec Attachment
          </button>
        )}
      </div>

      <form className="card" onSubmit={handleSubmitQuote} style={{ marginBottom: 20 }}>
        <h3>MOQ-Tiered Line Quote Builder</h3>
        {quotes[0] && (
          <AlertBanner type="info">
            Your current quote status is <strong>{quotes[0].status}</strong> ({formatCurrency(quotes[0].grandTotal)}).
          </AlertBanner>
        )}

        <div className="table-scroll" style={{ marginBottom: 16 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Item & Specs</th>
                <th>Qty</th>
                <th>MOQ Tier Hint</th>
                <th>Your Unit Price ($)</th>
                <th>MOQ Met</th>
                <th>Line Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const entry = linePrices[it.rfqItemId] || { unitPrice: 1, moqMet: true };
                const sug = moqSuggestions[it.rfqItemId];
                const sub = roundCurrency(entry.unitPrice * it.quantity);
                return (
                  <tr key={it.rfqItemId}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{it.itemName}</div>
                      <div className="text-xs mono text-muted">{JSON.stringify(it.requestedSpecs)}</div>
                    </td>
                    <td className="mono">{it.quantity} {it.unitOfMeasure}</td>
                    <td className="text-xs">
                      {sug ? (
                        <span className="mono">
                          {sug.moqMet ? `${formatCurrency(sug.unitPrice)} (Tier matched)` : `Min MOQ ${sug.minMoq}`}
                        </span>
                      ) : (
                        'Custom spec'
                      )}
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min={0.0001}
                        className="input mono"
                        value={entry.unitPrice}
                        onChange={(e) =>
                          setLinePrices((prev) => ({
                            ...prev,
                            [it.rfqItemId]: { ...entry, unitPrice: Number(e.target.value) }
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={entry.moqMet}
                        onChange={(e) =>
                          setLinePrices((prev) => ({
                            ...prev,
                            [it.rfqItemId]: { ...entry, moqMet: e.target.checked }
                          }))
                        }
                      />
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>{formatCurrency(sub)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid-4">
          <div className="form-group">
            <label className="form-label">Freight / Logistics (USD)</label>
            <input type="number" min={0} step="0.01" className="input mono" value={freightCost} onChange={(e) => setFreightCost(Number(e.target.value))} />
          </div>
          <div className="form-group">
            <label className="form-label">Production Lead Time (Days)</label>
            <input type="number" min={1} className="input mono" required value={leadTimeDays} onChange={(e) => setLeadTimeDays(Number(e.target.value))} />
          </div>
          <div className="form-group">
            <label className="form-label">Quote Valid Until</label>
            <input type="date" className="input mono" required value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Payment Terms</label>
            <input className="input" required value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Commercial / Packaging Notes</label>
          <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
            Landed Grand Total: {formatCurrency(grandTotal)}
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || rfq.status !== 'OPEN'}
          >
            {rfq.status !== 'OPEN'
              ? `Bidding Closed (${rfq.status})`
              : quotes[0]
              ? 'Update Submitted Quote'
              : 'Submit Binding Quote'}
          </button>
        </div>
      </form>

      {/* Immutable Audit Messaging */}
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Buyer Clarification Thread</h3>
          <span className="badge badge-verified"><ShieldCheck size={13} /> SHA-256 Audited</span>
        </div>
        <div className="msg-list" style={{ marginBottom: 12 }}>
          {messages.length === 0 ? (
            <p className="text-xs text-muted" style={{ margin: 0 }}>No messages yet.</p>
          ) : (
            messages.map((m) => (
              <div key={m.messageId} className={`msg-bubble ${m.senderUserId === user?.userId ? 'own' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong className="text-xs">{m.senderName} ({m.senderRole})</strong>
                  <span className="text-xs mono text-muted">{formatDateTime(m.createdAt)}</span>
                </div>
                <p className="text-sm" style={{ marginBottom: 0 }}>{m.body}</p>
              </div>
            ))
          )}
        </div>
        <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: 10 }}>
          <input className="input" placeholder="Ask buyer a technical question..." value={msgBody} onChange={(e) => setMsgBody(e.target.value)} required />
          <button type="submit" className="btn btn-primary" disabled={busy}><Send size={15} /> Send</button>
        </form>
      </div>
    </PortalLayout>
  );
};

/* =========================================================================
   4. SUPPLIER FACTORY COMPLIANCE VAULT
   ========================================================================= */

export const SupplierVerificationPage: React.FC = () => {
  const { organization, showToast, refreshMe } = useAuth();
  const [docs, setDocs] = useState<SupplierDoc[]>([]);
  const [docType, setDocType] = useState<DocType>('ISO9001');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [filePayload, setFilePayload] = useState<{ fileName: string; mimeType: string; base64Data: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadDocs = useCallback(async () => {
    try {
      const res = await apiClient.getMyComplianceDocs();
      setDocs(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load compliance documents.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filePayload) {
      showToast('Please select a certificate file first.', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiClient.uploadComplianceDoc({
        docType,
        ...filePayload,
        issueDate: issueDate ? new Date(issueDate).toISOString() : undefined,
        expiryDate: new Date(expiryDate).toISOString()
      });
      setFilePayload(null);
      showToast('Compliance document uploaded to secure Drive vault for Admin verification.', 'success');
      await Promise.all([loadDocs(), refreshMe()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadKyc = async (driveFileId: string) => {
    try {
      const f = await apiClient.getAuthorizedFile(driveFileId, 'KYC_DOC');
      downloadBase64File(f.fileName, f.mimeType, f.base64Data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to download document.', 'error');
    }
  };

  return (
    <PortalLayout title="Factory Verification & Compliance Vault">
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>Verification Status & Audit Score</h3>
            <p className="text-sm text-muted" style={{ marginTop: 4 }}>
              Verification Score: <strong className="mono">{organization?.verificationScore || 0}/100</strong>
            </p>
          </div>
          <VerificationBadge status={organization?.verificationStatus} />
        </div>
      </div>

      <form className="card" onSubmit={handleUpload} style={{ marginBottom: 20 }}>
        <h3>Upload Compliance Certificate</h3>
        <div className="grid-3">
          <div className="form-group">
            <label className="form-label">Document Type</label>
            <select className="select" value={docType} onChange={(e) => setDocType(e.target.value as DocType)}>
              {Object.entries(SITE_CONFIG.docTypeLabels).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Issue Date (Optional)</label>
            <input type="date" className="input mono" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Expiry Date</label>
            <input type="date" className="input mono" required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
          </div>
        </div>
        <FileUploadBox label="Certificate File (PDF, PNG, JPG)" accept=".pdf,.png,.jpg,.jpeg" onFileReady={setFilePayload} />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {busy ? 'Uploading to Drive Vault...' : 'Submit for Admin Review'}
        </button>
      </form>

      <div className="card">
        <h3>Uploaded Compliance Documents ({docs.length})</h3>
        {docs.length === 0 ? (
          <p className="text-sm text-muted">No documents uploaded yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Filename</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th>Reviewer Notes</th>
                  <th>Download</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.docId}>
                    <td style={{ fontWeight: 700 }}>{d.docType}</td>
                    <td className="text-xs">{d.fileName}</td>
                    <td className="mono text-xs">{formatDate(d.expiryDate)}</td>
                    <td><StatusBadge status={d.reviewStatus} /></td>
                    <td className="text-xs">{d.reviewerNotes || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDownloadKyc(d.driveFileId)}
                      >
                        <Download size={14} /> File
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

/* =========================================================================
   5. SUPPLIER MESSAGES & 6. SUPPLIER SETTINGS
   ========================================================================= */

export const SupplierMessagesPage: React.FC = () => {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.listMyThreads().then(setThreads).finally(() => setLoading(false));
  }, []);

  return (
    <PortalLayout title="Audit-Trailed RFQ Messages">
      <div className="card">
        {loading ? (
          <LoadingSpinner label="Loading threads..." />
        ) : threads.length === 0 ? (
          <EmptyState title="No RFQ Conversations" description="Invited RFQ threads will appear here." />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>RFQ #</th>
                  <th>Title</th>
                  <th>Messages</th>
                  <th>Updated</th>
                  <th>Open</th>
                </tr>
              </thead>
              <tbody>
                {threads.map((t) => (
                  <tr key={t.rfqId}>
                    <td className="mono">{t.rfqNumber}</td>
                    <td>{t.title}</td>
                    <td className="mono">{t.messageCount}</td>
                    <td className="mono text-xs">{formatDateTime(t.lastMessageAt)}</td>
                    <td>
                      <Link to={`/supplier/rfqs/${t.rfqId}`} className="btn btn-outline btn-sm">Open Thread</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

export const SupplierSettingsPage: React.FC = () => {
  const { user, organization, supplierProfile, refreshMe, showToast } = useAuth();
  const [orgName, setOrgName] = useState(organization?.orgName || '');
  const [country, setCountry] = useState(organization?.country || '');
  const [capacity, setCapacity] = useState(supplierProfile?.factoryCapacityDesc || '');
  const [avgLead, setAvgLead] = useState(supplierProfile?.leadTimeAvgDays || 14);
  const [minOrder, setMinOrder] = useState(supplierProfile?.minOrderValueUsd || 500);
  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payRefs, setPayRefs] = useState<Record<string, string>>({});
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>('PRO');
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [refStats, setRefStats] = useState<{ referralCode: string; signupsReferred: number; paidConversions: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const [inv, ref] = await Promise.all([apiClient.getMyInvoices(), apiClient.getMyReferralStats()]);
      setInvoices(inv);
      setRefStats(ref);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.updateProfile({
        orgName,
        country,
        supplierProfile: {
          factoryCapacityDesc: capacity,
          leadTimeAvgDays: Number(avgLead),
          minOrderValueUsd: Number(minOrder)
        }
      });
      await refreshMe();
      showToast('Factory profile saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.changePassword(currPw, newPw);
      setCurrPw('');
      setNewPw('');
      showToast('Password updated cleanly.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password change failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPayRef = async (invoiceId: string) => {
    const ref = payRefs[invoiceId] || '';
    if (!ref.trim()) {
      showToast('Please enter your bank transfer reference.', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiClient.submitPaymentReference(invoiceId, ref);
      showToast('Reference submitted for verification.', 'success');
      await loadMeta();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadInvoice = async (drivePdfId: string) => {
    try {
      const f = await apiClient.getAuthorizedFile(drivePdfId, 'INVOICE');
      downloadBase64File(f.fileName, f.mimeType, f.base64Data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invoice download failed.', 'error');
    }
  };

  const referralUrl = `${window.location.origin}${window.location.pathname}#/?ref=${refStats?.referralCode || user?.referralCode || ''}`;

  return (
    <PortalLayout title="Factory Profile, Security & Billing">
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <form className="card" onSubmit={handleSave}>
          <h3>Factory Capabilities</h3>
          <div className="form-group">
            <label className="form-label">Factory Legal Name</label>
            <input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
          </div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Country</label>
              <input className="input" value={country} onChange={(e) => setCountry(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Avg Lead (d)</label>
              <input type="number" min={1} className="input mono" value={avgLead} onChange={(e) => setAvgLead(Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label className="form-label">Min Order ($)</label>
              <input type="number" min={0} className="input mono" value={minOrder} onChange={(e) => setMinOrder(Number(e.target.value))} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Production Machinery & Capabilities</label>
            <textarea className="textarea" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Factory Profile</button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <form className="card" onSubmit={handlePasswordChange}>
            <h3>Security & Password Rotation</h3>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input type="password" className="input" required value={currPw} onChange={(e) => setCurrPw(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input type="password" className="input" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-outline btn-sm" disabled={busy}>Update Password</button>
          </form>

          <div className="card">
            <h3>OEM Partner Referrals</h3>
            <p className="text-xs text-muted">Share your referral link with industrial buyers or peer factories:</p>
            <div className="mono text-xs" style={{ background: 'var(--bg-subtle)', padding: 10, borderRadius: 'var(--radius-sm)', wordBreak: 'break-all', marginBottom: 10 }}>
              {referralUrl}
            </div>
            <p className="text-xs">
              Signups: <strong className="mono">{refStats?.signupsReferred ?? 0}</strong> · Paid:{' '}
              <strong className="mono">{refStats?.paidConversions ?? 0}</strong>
            </p>
            <ShareWidget title="Source direct from our OEM Factory on IndustroLink™" url={referralUrl} />
          </div>
        </div>
      </div>

      <div className="card">
        <h3>OEM Subscription & Proforma Invoices</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <select className="select" style={{ width: 'auto' }} value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value as PlanTier)}>
            <option value="PRO">Verified Pro ($79/mo | $790/yr)</option>
            <option value="ENTERPRISE">Enterprise OEM ($249/mo | $2,490/yr)</option>
          </select>
          <select className="select" style={{ width: 'auto' }} value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)}>
            <option value="MONTHLY">Monthly</option>
            <option value="ANNUAL">Annual</option>
          </select>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await apiClient.requestPlanUpgrade(selectedPlan, cycle);
                showToast('Proforma invoice generated.', 'success');
                await loadMeta();
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Failed.', 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            Generate Proforma Invoice
          </button>
        </div>

        {invoices.length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Reference</th>
                  <th>PDF</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.invoiceId}>
                    <td className="mono">{inv.invoiceNumber}</td>
                    <td>{inv.planTier} ({inv.billingCycle})</td>
                    <td className="mono">{formatCurrency(inv.totalAmount)}</td>
                    <td><StatusBadge status={inv.status} /></td>
                    <td>
                      {inv.status === 'UNPAID' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            className="input"
                            style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                            placeholder="Wire ref #"
                            value={payRefs[inv.invoiceId] || ''}
                            onChange={(e) => setPayRefs((p) => ({ ...p, [inv.invoiceId]: e.target.value }))}
                          />
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy}
                            onClick={() => handleSubmitPayRef(inv.invoiceId)}
                          >
                            Submit
                          </button>
                        </div>
                      ) : (
                        <span className="mono text-xs">{inv.paymentReference || '—'}</span>
                      )}
                    </td>
                    <td>
                      {inv.drivePdfId && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDownloadInvoice(inv.drivePdfId)}
                        >
                          <Download size={14} /> PDF
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};
