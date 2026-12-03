import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Download,
  FilePlus2,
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
  Invoice,
  PlanTier,
  RfqDetailResponse,
  RfqMessage,
  RfqSummary,
  ThreadSummary,
  UnitOfMeasure,
  Vertical
} from '../types';
import { formatCurrency, formatDate, formatDateTime, roundCurrency } from '../utils/calculations';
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
   1. BUYER DASHBOARD
   ========================================================================= */

export const BuyerDashboardPage: React.FC = () => {
  const [rfqs, setRfqs] = useState<RfqSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    apiClient
      .getBuyerRfqs()
      .then(setRfqs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load RFQs.'))
      .finally(() => setLoading(false));
  }, []);

  const openCount = rfqs.filter((r) => r.status === 'OPEN' || r.status === 'EVALUATION').length;
  const awardedCount = rfqs.filter((r) => r.status === 'AWARDED').length;
  const totalBids = rfqs.reduce((acc, r) => acc + (r.bidCount || 0), 0);
  const totalSavings = roundCurrency(rfqs.reduce((acc, r) => acc + (r.estimatedSavings || 0), 0));

  return (
    <PortalLayout title="Buyer Procurement Dashboard">
      {error && <AlertBanner type="error">{error}</AlertBanner>}

      <div className="grid-4" style={{ marginBottom: 22 }}>
        <div className="stat-card">
          <div className="stat-label">Active / Evaluating RFQs</div>
          <div className="stat-value">{openCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Vendor Quotes Received</div>
          <div className="stat-value">{totalBids}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Awarded Contracts</div>
          <div className="stat-value">{awardedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Identified Baseline Savings</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{formatCurrency(totalSavings)}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Your Multi-Vendor Bulk RFQs</h3>
          <Link to="/buyer/rfq/new" className="btn btn-primary btn-sm">
            <FilePlus2 size={15} /> New Bulk RFQ
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading RFQs..." />
        ) : rfqs.length === 0 ? (
          <EmptyState
            title="No Bulk RFQs Created Yet"
            description="Create a multi-line Bulk RFQ or add components from the Parametric Catalog to receive direct quotes from Verified OEM factories."
            actionLabel="Launch Bulk RFQ Builder"
            onAction={() => navigate('/buyer/rfq/new')}
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>RFQ #</th>
                  <th>Title & Category</th>
                  <th>Status</th>
                  <th>Items</th>
                  <th>Bids</th>
                  <th>Lowest Quote</th>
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
                      <div className="text-xs text-muted">{r.category} · {r.deliveryLocation}</div>
                    </td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="mono">{r.itemCount}</td>
                    <td className="mono">{r.bidCount}</td>
                    <td className="mono">
                      {r.lowestBidTotal !== null && r.lowestBidTotal !== undefined
                        ? formatCurrency(r.lowestBidTotal)
                        : '—'}
                    </td>
                    <td className="text-xs mono">{formatDateTime(r.bidDeadline)}</td>
                    <td>
                      <Link to={`/buyer/rfq/${r.rfqId}`} className="btn btn-outline btn-sm">
                        Compare & Manage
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
   2. BULK RFQ BUILDER (WITH AI BOM PARSER & SPEC ADVISOR)
   ========================================================================= */

interface DraftItemRow {
  partId: string;
  itemName: string;
  quantity: number;
  unitOfMeasure: UnitOfMeasure;
  targetUnitPrice: number;
  baselineUnitPrice: number;
  requestedSpecs: Record<string, string>;
  targetSupplierId?: string;
}

const emptyLineItem = (): DraftItemRow => ({
  partId: '',
  itemName: '',
  quantity: 100,
  unitOfMeasure: 'PCS',
  targetUnitPrice: 0,
  baselineUnitPrice: 0,
  requestedSpecs: {}
});

export const BulkRfqBuilderPage: React.FC = () => {
  const { showToast } = useAuth();
  const navigate = useNavigate();

  const defaultDeadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const defaultDelivery = new Date(Date.now() + 28 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Vertical>('MACHINERY');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [bidDeadline, setBidDeadline] = useState(defaultDeadline);
  const [targetDeliveryDate, setTargetDeliveryDate] = useState(defaultDelivery);
  const [attachmentDriveId, setAttachmentDriveId] = useState('');
  const [bomRawText, setBomRawText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [specHint, setSpecHint] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [items, setItems] = useState<DraftItemRow[]>(() => {
    try {
      const raw = window.sessionStorage.getItem('IND_RFQ_DRAFT_ITEMS');
      if (raw) {
        const parsed = JSON.parse(raw) as DraftItemRow[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore
    }
    return [emptyLineItem()];
  });

  const handleParseBom = async () => {
    if (!bomRawText.trim()) return;
    setAiBusy(true);
    setError('');
    try {
      const res = await apiClient.parseBomToRfqItems(bomRawText);
      const parsedRows: DraftItemRow[] = res.items.map((it) => ({
        partId: '',
        itemName: it.itemName,
        quantity: it.quantity,
        unitOfMeasure: it.unitOfMeasure,
        targetUnitPrice: 0,
        baselineUnitPrice: 0,
        requestedSpecs: it.requestedSpecs || {}
      }));
      setItems(parsedRows);
      showToast(
        `Extracted ${parsedRows.length} BOM item(s) via ${res.source === 'GEMINI' ? 'Gemini AI' : 'deterministic parser'}.`,
        'success'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse BOM.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleCheckSpecs = async () => {
    setAiBusy(true);
    try {
      const res = await apiClient.adviseSpecCompleteness({
        category,
        title: title || items[0]?.itemName || 'Industrial Hardware',
        specs: items[0]?.requestedSpecs || {}
      });
      setSpecHint(
        `Completeness Score: ${res.completenessScore}/100 (${res.source}). ` +
          (res.recommendations[0] || 'Core specs look solid.')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Advisor unavailable.', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAttachFile = async (fileData: { fileName: string; mimeType: string; base64Data: string }) => {
    try {
      const saved = await apiClient.uploadGeneralAttachment({
        purpose: 'RFQ_ATTACHMENT',
        ...fileData
      });
      setAttachmentDriveId(saved.driveFileId);
      showToast(`Attachment "${saved.fileName}" uploaded to Drive Vault.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Attachment upload failed.', 'error');
    }
  };

  const handleClearDraft = () => {
    try {
      window.sessionStorage.removeItem('IND_RFQ_DRAFT_ITEMS');
    } catch {
      // Ignore
    }
    setItems([emptyLineItem()]);
    showToast('RFQ line items reset.', 'info');
  };

  const validateClientForm = (): string | null => {
    if (title.trim().length < 4) return 'RFQ Title must be at least 4 characters.';
    if (deliveryLocation.trim().length < 2) return 'Delivery Location is required.';
    if (new Date(bidDeadline).getTime() <= Date.now()) return 'Bid submission deadline must be in the future.';
    if (new Date(targetDeliveryDate).getTime() <= Date.now()) return 'Target delivery date must be in the future.';
    if (items.length === 0) return 'At least one BOM line item is required.';
    for (let i = 0; i < items.length; i++) {
      if (items[i].itemName.trim().length < 2) {
        return `Line item #${i + 1} requires a part or specification name.`;
      }
      if (!Number.isInteger(Number(items[i].quantity)) || Number(items[i].quantity) < 1) {
        return `Line item #${i + 1} quantity must be a whole integer >= 1.`;
      }
    }
    return null;
  };

  const handlePublish = async (publishNow: boolean) => {
    const clientErr = validateClientForm();
    if (clientErr) {
      setError(clientErr);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const targetSupplierIds = Array.from(
        new Set(items.map((i) => i.targetSupplierId).filter(Boolean) as string[])
      );

      const res = await apiClient.createBulkRfq({
        title: title.trim(),
        category,
        deliveryLocation: deliveryLocation.trim(),
        targetDeliveryDate: new Date(targetDeliveryDate).toISOString(),
        bidDeadline: new Date(bidDeadline).toISOString(),
        attachmentDriveId,
        publishNow,
        targetSupplierIds,
        items: items.map((it) => ({
          partId: it.partId,
          itemName: it.itemName.trim(),
          requestedSpecs: it.requestedSpecs,
          quantity: Number(it.quantity),
          unitOfMeasure: it.unitOfMeasure,
          targetUnitPrice: Number(it.targetUnitPrice) || 0,
          baselineUnitPrice: Number(it.baselineUnitPrice) || 0
        }))
      });
      try {
        window.sessionStorage.removeItem('IND_RFQ_DRAFT_ITEMS');
      } catch {
        // Ignore
      }
      showToast(
        publishNow
          ? `RFQ ${res.rfq.rfqNumber} published! Invited ${res.invitedSuppliersCount} Verified OEM(s).`
          : `RFQ ${res.rfq.rfqNumber} saved as Draft.`,
        'success'
      );
      navigate(`/buyer/rfq/${res.rfq.rfqId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create RFQ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout title="Multi-Vendor Bulk RFQ Builder">
      {error && <AlertBanner type="error">{error}</AlertBanner>}

      {/* AI BOM-to-RFQ Parser */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Sparkles size={18} color="var(--brand-primary)" />
          <h3 style={{ margin: 0 }}>AI BOM-to-RFQ Parser (Optional)</h3>
        </div>
        <p className="text-xs text-muted">
          Paste an unstructured Bill of Materials or engineering email to auto-populate line items below.
        </p>
        <textarea
          className="textarea"
          placeholder="Example: 5000 pcs M12x60 SS304 Hex Flange Bolts; 150 pcs IP65 Steel Electrical Enclosures 600x400x200mm"
          value={bomRawText}
          onChange={(e) => setBomRawText(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleParseBom} disabled={aiBusy || !bomRawText.trim()}>
            <Sparkles size={14} /> {aiBusy ? 'Parsing...' : 'Parse BOM into Line Items'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleCheckSpecs} disabled={aiBusy}>
            Check Spec Completeness
          </button>
        </div>
        {specHint && (
          <div style={{ marginTop: 10 }}>
            <AlertBanner type="info">{specHint}</AlertBanner>
          </div>
        )}
      </div>

      {/* Main RFQ Metadata + Line Items */}
      <div className="card">
        <h3>RFQ Details & Delivery Schedule</h3>
        <div className="grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="rfq-title">RFQ Title</label>
            <input
              id="rfq-title"
              className="input"
              placeholder="e.g. Q3 Plant Expansion Fasteners & Enclosures"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="rfq-cat">Primary Category</label>
            <select
              id="rfq-cat"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as Vertical)}
            >
              {SITE_CONFIG.verticals.map((v) => (
                <option key={v.code} value={v.code}>{v.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid-3">
          <div className="form-group">
            <label className="form-label" htmlFor="rfq-loc">Delivery Location / Port</label>
            <input
              id="rfq-loc"
              className="input"
              placeholder="e.g. Houston, TX / FOB Hamburg"
              value={deliveryLocation}
              onChange={(e) => setDeliveryLocation(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="rfq-dead">Bid Submission Deadline</label>
            <input
              id="rfq-dead"
              type="datetime-local"
              className="input mono"
              value={bidDeadline}
              onChange={(e) => setBidDeadline(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="rfq-deliv">Target Delivery Date</label>
            <input
              id="rfq-deliv"
              type="date"
              className="input mono"
              value={targetDeliveryDate}
              onChange={(e) => setTargetDeliveryDate(e.target.value)}
            />
          </div>
        </div>

        <FileUploadBox label="Optional Technical Drawing / Spec Sheet (PDF/Image/CSV)" onFileReady={handleAttachFile} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '18px 0 10px', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ margin: 0 }}>BOM Line Items ({items.length})</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleClearDraft}>
              Reset Items
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setItems((prev) => [...prev, emptyLineItem()])}
            >
              <Plus size={14} /> Add Line Item
            </button>
          </div>
        </div>

        <div className="table-scroll" style={{ marginBottom: 18 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Part / Specification Name</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Target Unit ($)</th>
                <th>Baseline Market ($)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td>
                    <input
                      className="input"
                      placeholder="Part name & key spec"
                      value={it.itemName}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].itemName = e.target.value;
                        setItems(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={1}
                      className="input mono"
                      value={it.quantity}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].quantity = Math.max(1, Number(e.target.value) || 1);
                        setItems(copy);
                      }}
                    />
                  </td>
                  <td>
                    <select
                      className="select"
                      value={it.unitOfMeasure}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].unitOfMeasure = e.target.value as UnitOfMeasure;
                        setItems(copy);
                      }}
                    >
                      {SITE_CONFIG.unitsOfMeasure.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      className="input mono"
                      value={it.targetUnitPrice}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].targetUnitPrice = Number(e.target.value) || 0;
                        setItems(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      className="input mono"
                      value={it.baselineUnitPrice}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].baselineUnitPrice = Number(e.target.value) || 0;
                        setItems(copy);
                      }}
                    />
                  </td>
                  <td>
                    {items.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label="Remove item"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={15} color="var(--danger)" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" disabled={submitting} onClick={() => handlePublish(false)}>
            Save Draft
          </button>
          <button type="button" className="btn btn-primary" disabled={submitting} onClick={() => handlePublish(true)}>
            {submitting ? 'Publishing...' : 'Publish & Auto-Match Verified OEMs'}
          </button>
        </div>
      </div>
    </PortalLayout>
  );
};

/* =========================================================================
   3. BUYER RFQ DETAIL, BID COMPARISON MATRIX, AWARD & AUDIT MESSAGING
   ========================================================================= */

export const BuyerRfqDetailPage: React.FC = () => {
  const { rfqId } = useParams<{ rfqId: string }>();
  const { user, showToast } = useAuth();

  const [detail, setDetail] = useState<RfqDetailResponse | null>(null);
  const [messages, setMessages] = useState<RfqMessage[]>([]);
  const [msgBody, setMsgBody] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState<{ summary: string; anomalyFlags: string[]; source: string } | null>(null);
  const [awardQuoteId, setAwardQuoteId] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Verified Post-Award Review state
  const [qRating, setQRating] = useState(5);
  const [dRating, setDRating] = useState(5);
  const [cRating, setCRating] = useState(5);
  const [revComment, setRevComment] = useState('');

  const loadAll = useCallback(async () => {
    if (!rfqId) return;
    setLoading(true);
    setError('');
    try {
      const [rfqRes, msgRes] = await Promise.all([
        apiClient.getRfqDetail(rfqId),
        apiClient.getRfqMessages(rfqId)
      ]);
      setDetail(rfqRes);
      setMessages(msgRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load RFQ details.');
    } finally {
      setLoading(false);
    }
  }, [rfqId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqId || !msgBody.trim()) return;
    setBusy(true);
    try {
      const sent = await apiClient.sendRfqMessage({ rfqId, body: msgBody });
      setMessages((prev) => [...prev, sent]);
      setMsgBody('');
      showToast('Audit-trailed message recorded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRunAiSummary = async () => {
    if (!rfqId) return;
    setBusy(true);
    try {
      const res = await apiClient.analyzeBidMatrix(rfqId);
      setAiAnalysis(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bid analysis unavailable.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPublishDraft = async () => {
    if (!rfqId || !detail) return;
    setBusy(true);
    try {
      const currentDeadlineMs = new Date(detail.rfq.bidDeadline).getTime();
      const nextDeadline =
        isNaN(currentDeadlineMs) || currentDeadlineMs <= Date.now()
          ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
          : undefined;
      const res = await apiClient.publishDraftRfq(rfqId, nextDeadline);
      setPublishOpen(false);
      showToast(`RFQ published! Invited ${res.invitedSuppliersCount} Verified OEM(s).`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish draft RFQ.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAward = async () => {
    if (!rfqId || !awardQuoteId) return;
    setBusy(true);
    try {
      await apiClient.awardRfq(rfqId, awardQuoteId);
      setAwardQuoteId(null);
      showToast('Contract awarded! Winning OEM factory has been notified.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Award failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!rfqId) return;
    setBusy(true);
    try {
      await apiClient.cancelRfq(rfqId);
      setCancelOpen(false);
      showToast('RFQ cancelled.', 'info');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel RFQ.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqId) return;
    setBusy(true);
    try {
      await apiClient.submitVerifiedReview({
        rfqId,
        qualityRating: qRating,
        deliveryRating: dRating,
        communicationRating: cRating,
        comment: revComment
      });
      showToast('Verified post-award review published!', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review submission failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAttachment = async () => {
    if (!detail?.rfq.attachmentDriveId) return;
    try {
      const file = await apiClient.getAuthorizedFile(detail.rfq.attachmentDriveId, 'RFQ_ATTACHMENT');
      downloadBase64File(file.fileName, file.mimeType, file.base64Data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  if (loading) {
    return (
      <PortalLayout title="RFQ Evaluation">
        <LoadingSpinner label="Loading RFQ bids and audit trail..." />
      </PortalLayout>
    );
  }

  if (error || !detail) {
    return (
      <PortalLayout title="RFQ Evaluation">
        <AlertBanner type="error">{error || 'RFQ not found.'}</AlertBanner>
      </PortalLayout>
    );
  }

  const { rfq, items, quotes, invitations, existingReview } = detail;
  const baselineTotal = roundCurrency(
    items.reduce((sum, it) => sum + (it.baselineUnitPrice || 0) * it.quantity, 0)
  );

  return (
    <PortalLayout title={`${rfq.rfqNumber} — ${rfq.title}`}>
      {rfq.status === 'DRAFT' && (
        <AlertBanner type="info">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span>This RFQ is saved as a <strong>DRAFT</strong>. Publish it to invite matched Verified OEM factories.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPublishOpen(true)}>
              Publish & Auto-Match Verified OEMs
            </button>
          </div>
        </AlertBanner>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="mono" style={{ fontWeight: 800 }}>{rfq.rfqNumber}</span>
              <StatusBadge status={rfq.status} />
            </div>
            <p className="text-sm text-muted" style={{ marginTop: 6 }}>
              Category: {rfq.category} · Delivery: {rfq.deliveryLocation} · Bid Deadline: {formatDateTime(rfq.bidDeadline)}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {rfq.attachmentDriveId && (
              <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadAttachment}>
                <Download size={14} /> Spec Attachment
              </button>
            )}
            {rfq.status === 'DRAFT' && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPublishOpen(true)}>
                Publish Draft
              </button>
            )}
            {rfq.status !== 'AWARDED' && rfq.status !== 'CANCELLED' && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelOpen(true)}>
                Cancel RFQ
              </button>
            )}
          </div>
        </div>

        <div className="grid-4" style={{ marginTop: 14 }}>
          <div className="stat-card">
            <div className="stat-label">Line Items</div>
            <div className="stat-value">{items.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">OEMs Invited</div>
            <div className="stat-value">{invitations.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Quotes Submitted</div>
            <div className="stat-value">{quotes.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Baseline Benchmark</div>
            <div className="stat-value">{baselineTotal > 0 ? formatCurrency(baselineTotal) : '—'}</div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Bid Comparison Matrix */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Side-by-Side OEM Bid Comparison Matrix</h3>
          {quotes.length > 0 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleRunAiSummary} disabled={busy}>
              <Sparkles size={14} /> AI Tradeoff & Anomaly Check
            </button>
          )}
        </div>

        {aiAnalysis && (
          <AlertBanner type={aiAnalysis.anomalyFlags.length > 0 ? 'warning' : 'info'}>
            <div>
              <strong>Bid Intelligence ({aiAnalysis.source}):</strong> {aiAnalysis.summary}
              {aiAnalysis.anomalyFlags.map((flag, i) => (
                <div key={i} className="text-xs" style={{ marginTop: 4 }}>• {flag}</div>
              ))}
            </div>
          </AlertBanner>
        )}

        {quotes.length === 0 ? (
          <p className="text-sm text-muted">
            {rfq.status === 'DRAFT'
              ? 'Publish this draft RFQ to invite Verified OEM factories and begin collecting quotes.'
              : 'No supplier quotes submitted yet. Invited verified OEMs have received notifications.'}
          </p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>OEM Supplier</th>
                  <th>Verification</th>
                  <th>Items Subtotal</th>
                  <th>Freight</th>
                  <th>Landed Grand Total</th>
                  <th>Savings vs Baseline</th>
                  <th>Lead Time</th>
                  <th>Terms</th>
                  <th>Status / Action</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((q, idx) => {
                  const savings = baselineTotal > q.grandTotal ? roundCurrency(baselineTotal - q.grandTotal) : 0;
                  return (
                    <tr key={q.quoteId} style={{ background: idx === 0 ? '#F0FDF4' : undefined }}>
                      <td>
                        <Link to={`/suppliers/${q.supplierId}`} style={{ fontWeight: 700 }}>
                          {q.supplierName}
                        </Link>
                        <div className="text-xs text-muted">{q.supplierCountry}</div>
                      </td>
                      <td>
                        <VerificationBadge status={q.verificationStatus} />
                        <div className="text-xs mono text-muted">Score: {q.verificationScore}/100</div>
                      </td>
                      <td className="mono">{formatCurrency(q.totalAmount)}</td>
                      <td className="mono">{formatCurrency(q.freightCost)}</td>
                      <td className="mono" style={{ fontWeight: 800 }}>
                        {formatCurrency(q.grandTotal)}
                      </td>
                      <td className="mono" style={{ color: savings > 0 ? 'var(--success)' : 'var(--text-muted)' }}>
                        {savings > 0 ? formatCurrency(savings) : '—'}
                      </td>
                      <td className="mono">{q.leadTimeDays}d</td>
                      <td className="text-xs">{q.paymentTerms}</td>
                      <td>
                        {rfq.status === 'AWARDED' ? (
                          <StatusBadge status={q.status} />
                        ) : rfq.status === 'CANCELLED' ? (
                          <StatusBadge status="CANCELLED" />
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setAwardQuoteId(q.quoteId)}
                          >
                            <Award size={14} /> Award PO
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Post-Award Verified Review */}
      {rfq.status === 'AWARDED' && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Verified Post-Award Supplier Review</h3>
          {existingReview ? (
            <AlertBanner type="success">
              Review submitted on {formatDate(existingReview.createdAt)}: Quality {existingReview.qualityRating}/5,
              Delivery {existingReview.deliveryRating}/5 — "{existingReview.comment}"
            </AlertBanner>
          ) : (
            <form onSubmit={handleSubmitReview}>
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Quality (1–5)</label>
                  <input type="number" min={1} max={5} className="input mono" value={qRating} onChange={(e) => setQRating(Number(e.target.value))} />
                </div>
                <div className="form-group">
                  <label className="form-label">On-Time Delivery (1–5)</label>
                  <input type="number" min={1} max={5} className="input mono" value={dRating} onChange={(e) => setDRating(Number(e.target.value))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Communication (1–5)</label>
                  <input type="number" min={1} max={5} className="input mono" value={cRating} onChange={(e) => setCRating(Number(e.target.value))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Delivery & Spec Verification Feedback</label>
                <textarea className="textarea" required minLength={5} value={revComment} onChange={(e) => setRevComment(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                <CheckCircle2 size={14} /> Publish Verified Review
              </button>
            </form>
          )}
        </div>
      )}

      {/* Immutable Audit-Trailed Messaging */}
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Immutable Audit-Trailed RFQ Messaging</h3>
          <span className="badge badge-verified">
            <ShieldCheck size={13} /> SHA-256 Tamper-Evident
          </span>
        </div>

        <div className="msg-list" style={{ marginBottom: 14 }}>
          {messages.length === 0 ? (
            <p className="text-xs text-muted" style={{ margin: 0 }}>
              No messages recorded yet. Send an update or clarification to invited OEMs below.
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.messageId} className={`msg-bubble ${m.senderUserId === user?.userId ? 'own' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                  <strong className="text-xs">
                    {m.senderName} ({m.senderOrgName} · {m.senderRole})
                  </strong>
                  <span className="text-xs mono text-muted">
                    {formatDateTime(m.createdAt)} · {m.integrityVerified ? 'Hash Verified' : 'Hash Mismatch'}
                  </span>
                </div>
                <p className="text-sm" style={{ marginBottom: 4 }}>{m.body}</p>
                <div className="mono text-xs text-muted" style={{ fontSize: '0.68rem', wordBreak: 'break-all' }}>
                  SHA-256: {m.integrityHash}
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: 10 }}>
          <input
            className="input"
            placeholder="Write a clarification or commercial update (immutable once sent)..."
            value={msgBody}
            onChange={(e) => setMsgBody(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Send size={15} /> Send
          </button>
        </form>
      </div>

      <ConfirmModal
        open={publishOpen}
        title="Publish Draft RFQ"
        message="Publishing this RFQ will match and notify Verified OEM factories in this category and create a bid deadline Calendar reminder. Proceed?"
        confirmLabel="Publish Now"
        busy={busy}
        onConfirm={handleConfirmPublishDraft}
        onCancel={() => setPublishOpen(false)}
      />

      <ConfirmModal
        open={Boolean(awardQuoteId)}
        title="Confirm Contract Award"
        message="Awarding this RFQ finalizes supplier selection, notifies all participating OEMs, and records an immutable award audit entry. Proceed?"
        confirmLabel="Confirm Award"
        busy={busy}
        onConfirm={handleConfirmAward}
        onCancel={() => setAwardQuoteId(null)}
      />

      <ConfirmModal
        open={cancelOpen}
        title="Cancel RFQ"
        message="Are you sure you want to cancel this RFQ? No further quotes will be accepted."
        confirmLabel="Cancel RFQ"
        danger
        busy={busy}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </PortalLayout>
  );
};

/* =========================================================================
   4. BUYER AUDIT MESSAGES INBOX
   ========================================================================= */

export const BuyerMessagesPage: React.FC = () => {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .listMyThreads()
      .then(setThreads)
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalLayout title="Audit-Trailed RFQ Message Threads">
      <div className="card">
        {loading ? (
          <LoadingSpinner label="Loading conversation threads..." />
        ) : threads.length === 0 ? (
          <EmptyState
            title="No RFQ Conversations Yet"
            description="Messages linked to your Bulk RFQs will appear here with SHA-256 audit hashes."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>RFQ #</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Messages</th>
                  <th>Latest Activity</th>
                  <th>Open</th>
                </tr>
              </thead>
              <tbody>
                {threads.map((t) => (
                  <tr key={t.rfqId}>
                    <td className="mono" style={{ fontWeight: 700 }}>{t.rfqNumber}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.title}</div>
                      <div className="text-xs text-muted">{t.lastMessagePreview}</div>
                    </td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="mono">{t.messageCount}</td>
                    <td className="text-xs mono">{formatDateTime(t.lastMessageAt)}</td>
                    <td>
                      <Link to={`/buyer/rfq/${t.rfqId}`} className="btn btn-outline btn-sm">
                        Open Thread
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
   5. BUYER SETTINGS, BILLING & REFERRALS
   ========================================================================= */

export const BuyerSettingsPage: React.FC = () => {
  const { user, organization, refreshMe, showToast } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [orgName, setOrgName] = useState(organization?.orgName || '');
  const [country, setCountry] = useState(organization?.country || '');
  const [city, setCity] = useState(organization?.city || '');

  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payRefs, setPayRefs] = useState<Record<string, string>>({});
  const [refStats, setRefStats] = useState<{ referralCode: string; signupsReferred: number; paidConversions: number } | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>('PRO');
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [busy, setBusy] = useState(false);

  const loadBillingAndRef = useCallback(async () => {
    try {
      const [invRes, refRes] = await Promise.all([
        apiClient.getMyInvoices(),
        apiClient.getMyReferralStats()
      ]);
      setInvoices(invRes);
      setRefStats(refRes);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadBillingAndRef();
  }, [loadBillingAndRef]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.updateProfile({ fullName, orgName, country, city });
      await refreshMe();
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Profile update failed.', 'error');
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

  const handleRequestInvoice = async () => {
    setBusy(true);
    try {
      const inv = await apiClient.requestPlanUpgrade(selectedPlan, cycle);
      showToast(`Proforma invoice ${inv.invoiceNumber} generated.`, 'success');
      await loadBillingAndRef();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invoice generation failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPayRef = async (invoiceId: string) => {
    const refVal = payRefs[invoiceId] || '';
    if (!refVal.trim()) return;
    setBusy(true);
    try {
      await apiClient.submitPaymentReference(invoiceId, refVal);
      showToast('Payment reference submitted for Admin verification.', 'success');
      await loadBillingAndRef();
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
      showToast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const referralUrl = `${window.location.origin}${window.location.pathname}#/?ref=${refStats?.referralCode || user?.referralCode || ''}`;

  return (
    <PortalLayout title="Profile, Subscription Billing & Referrals">
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <form className="card" onSubmit={handleSaveProfile}>
          <h3>Company & Contact Profile</h3>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Company Name</label>
            <input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Country</label>
              <input className="input" value={country} onChange={(e) => setCountry(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">City</label>
              <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Profile</button>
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
            <h3>Partner Referral Tracking</h3>
            <p className="text-xs text-muted">
              Invite procurement peers or OEM factories using your referral link:
            </p>
            <div className="mono text-xs" style={{ background: 'var(--bg-subtle)', padding: 10, borderRadius: 'var(--radius-sm)', wordBreak: 'break-all', marginBottom: 10 }}>
              {referralUrl}
            </div>
            <div className="text-xs" style={{ marginBottom: 10 }}>
              Referred Signups: <strong className="mono">{refStats?.signupsReferred ?? 0}</strong> ·
              Paid Conversions: <strong className="mono">{refStats?.paidConversions ?? 0}</strong>
            </div>
            <ShareWidget title="Join me on IndustroLink™" url={referralUrl} />
          </div>
        </div>
      </div>

      {/* Subscription Upgrade & Invoices */}
      <div className="card">
        <h3>Subscription Tier & Proforma Invoices</h3>
        <p className="text-sm text-muted">
          Current Plan: <strong>{organization?.planTier}</strong>
          {organization?.planExpiresAt ? ` (Valid until ${formatDate(organization.planExpiresAt)})` : ''}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 18 }}>
          <select className="select" style={{ width: 'auto' }} value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value as PlanTier)}>
            <option value="PRO">Verified Pro ($79/mo | $790/yr)</option>
            <option value="ENTERPRISE">Enterprise Team ($249/mo | $2,490/yr)</option>
          </select>
          <select className="select" style={{ width: 'auto' }} value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)}>
            <option value="MONTHLY">Monthly</option>
            <option value="ANNUAL">Annual (2 Months Free)</option>
          </select>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleRequestInvoice} disabled={busy}>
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
                  <th>Total</th>
                  <th>Status</th>
                  <th>Due Date</th>
                  <th>Payment Reference</th>
                  <th>PDF</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.invoiceId}>
                    <td className="mono" style={{ fontWeight: 700 }}>{inv.invoiceNumber}</td>
                    <td>{inv.planTier} ({inv.billingCycle})</td>
                    <td className="mono">{formatCurrency(inv.totalAmount)}</td>
                    <td><StatusBadge status={inv.status} /></td>
                    <td className="mono text-xs">{formatDate(inv.dueDate)}</td>
                    <td>
                      {inv.status === 'UNPAID' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            className="input"
                            style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                            placeholder="Bank wire ref #"
                            value={payRefs[inv.invoiceId] || ''}
                            onChange={(e) => setPayRefs((p) => ({ ...p, [inv.invoiceId]: e.target.value }))}
                          />
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => handleSubmitPayRef(inv.invoiceId)}>
                            Submit
                          </button>
                        </div>
                      ) : (
                        <span className="mono text-xs">{inv.paymentReference || '—'}</span>
                      )}
                    </td>
                    <td>
                      {inv.drivePdfId ? (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDownloadInvoice(inv.drivePdfId)}>
                          <Download size={14} /> PDF
                        </button>
                      ) : (
                        '—'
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
