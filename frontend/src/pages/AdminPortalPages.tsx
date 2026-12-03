import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Play,
  ShieldAlert,
  Sparkles,
  XCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient, downloadBase64File } from '../services/apiClient';
import {
  Campaign,
  Expense,
  Invoice,
  Organization,
  RfqSummary,
  SupplierDoc,
  SupplierProfile,
  SupportTicket,
  User
} from '../types';
import { formatCurrency, formatDate, formatDateTime } from '../utils/calculations';
import { PortalLayout } from '../components/layout/SiteLayout';
import {
  AlertBanner,
  ConfirmModal,
  LoadingSpinner,
  StatusBadge,
  VerificationBadge
} from '../components/ui/CommonUI';

/* =========================================================================
   1. ADMIN OVERVIEW DASHBOARD & SECURITY PASSWORD ROTATION
   ========================================================================= */

export const AdminDashboardPage: React.FC = () => {
  const { showToast } = useAuth();
  const [data, setData] = useState<Awaited<ReturnType<typeof apiClient.adminGetAnalyticsOverview>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    apiClient
      .adminGetAnalyticsOverview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load admin overview.'))
      .finally(() => setLoading(false));
  }, []);

  const handleAdminPasswordRotate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    try {
      await apiClient.changePassword(currPw, newPw);
      setCurrPw('');
      setNewPw('');
      showToast('Administrator password rotated securely.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password rotation failed.', 'error');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <PortalLayout title="Admin Command Centre">
      {error && <AlertBanner type="error">{error}</AlertBanner>}
      {loading || !data ? (
        <LoadingSpinner label="Loading platform telemetry..." />
      ) : (
        <>
          <div className="grid-4" style={{ marginBottom: 22 }}>
            <div className="stat-card">
              <div className="stat-label">Buyers / OEMs</div>
              <div className="stat-value">
                {data.kpis.totalBuyers} / {data.kpis.totalSuppliers}
              </div>
              <div className="text-xs text-muted">{data.kpis.verifiedSuppliers} Verified OEMs</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Active SKUs</div>
              <div className="stat-value">{data.kpis.activeParts}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">RFQs (Open / Awarded)</div>
              <div className="stat-value">
                {data.kpis.openRfqs} / {data.kpis.awardedRfqs}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Net Margin (Paid - Exp)</div>
              <div className="stat-value" style={{ color: data.financials.netMargin >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                {formatCurrency(data.financials.netMargin)}
              </div>
            </div>
          </div>

          <div className="grid-3" style={{ marginBottom: 22 }}>
            <div className="card">
              <h3>Supplier KYC Queue</h3>
              <p className="text-sm text-muted">Audit uploaded ISO, CE, UL, and tax licenses in Drive Vault.</p>
              <Link to="/admin/verifications" className="btn btn-primary btn-sm">Review Verifications →</Link>
            </div>
            <div className="card">
              <h3>Billing & Expense Ledger</h3>
              <p className="text-sm text-muted">
                Pending Receivables: <strong className="mono">{formatCurrency(data.financials.pendingReceivables)}</strong>
              </p>
              <Link to="/admin/billing" className="btn btn-outline btn-sm">Open Financial Ledger →</Link>
            </div>
            <div className="card">
              <h3>Automation & Quotas</h3>
              <p className="text-sm text-muted">Monitor Gmail quota, scheduled sweeps, and Drive backups.</p>
              <Link to="/admin/automation" className="btn btn-outline btn-sm">Automation Centre →</Link>
            </div>
          </div>

          <form className="card" onSubmit={handleAdminPasswordRotate} style={{ maxWidth: 560 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <KeyRound size={18} color="var(--brand-primary)" />
              <h3 style={{ margin: 0 }}>Administrator Password Rotation</h3>
            </div>
            <p className="text-xs text-muted">
              Rotate the initial setup password immediately after first login and periodically thereafter.
            </p>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="input"
                  required
                  value={currPw}
                  onChange={(e) => setCurrPw(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">New Strong Password</label>
                <input
                  type="password"
                  className="input"
                  required
                  minLength={8}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={pwBusy}>
              {pwBusy ? 'Updating...' : 'Rotate Admin Password'}
            </button>
          </form>
        </>
      )}
    </PortalLayout>
  );
};

/* =========================================================================
   2. SUPPLIER KYC VERIFICATION QUEUE
   ========================================================================= */

export const AdminVerificationPage: React.FC = () => {
  const { showToast } = useAuth();
  const [suppliers, setSuppliers] = useState<Array<Organization & { profile: SupplierProfile; docs: SupplierDoc[] }>>([]);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.adminGetVerificationQueue();
      setSuppliers(res.suppliers);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load KYC queue.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleReviewDoc = async (
    docId: string,
    reviewStatus: 'APPROVED' | 'REJECTED',
    orgVerificationStatus?: 'VERIFIED' | 'REJECTED' | 'REVIEW_REQUIRED'
  ) => {
    setBusy(true);
    try {
      await apiClient.adminReviewSupplierDoc({
        docId,
        reviewStatus,
        reviewerNotes: notesMap[docId] || '',
        orgVerificationStatus
      });
      showToast(`Document ${reviewStatus.toLowerCase()}.`, 'success');
      await loadQueue();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleInspectDoc = async (driveFileId: string) => {
    try {
      const f = await apiClient.getAuthorizedFile(driveFileId, 'KYC_DOC');
      downloadBase64File(f.fileName, f.mimeType, f.base64Data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open compliance file.', 'error');
    }
  };

  return (
    <PortalLayout title="Supplier KYC Verification Queue">
      {loading ? (
        <LoadingSpinner label="Loading supplier compliance files..." />
      ) : suppliers.length === 0 ? (
        <AlertBanner type="info">No OEM suppliers registered yet.</AlertBanner>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {suppliers.map((sup) => (
            <div key={sup.orgId} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{sup.orgName}</h3>
                  <div className="text-xs text-muted">
                    {sup.industryVertical} · {sup.country} · Score: <strong className="mono">{sup.verificationScore}/100</strong>
                  </div>
                </div>
                <VerificationBadge status={sup.verificationStatus} />
              </div>

              {sup.docs.length === 0 ? (
                <p className="text-xs text-muted" style={{ marginBottom: 0 }}>No compliance documents uploaded yet.</p>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Expiry</th>
                        <th>Status</th>
                        <th>Reviewer Notes</th>
                        <th>Inspect</th>
                        <th>Decision</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sup.docs.map((d) => (
                        <tr key={d.docId}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{d.docType}</div>
                            <div className="text-xs text-muted">{d.fileName}</div>
                          </td>
                          <td className="mono text-xs">{formatDate(d.expiryDate)}</td>
                          <td><StatusBadge status={d.reviewStatus} /></td>
                          <td>
                            <input
                              className="input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              placeholder="Optional notes..."
                              value={notesMap[d.docId] ?? d.reviewerNotes ?? ''}
                              onChange={(e) => setNotesMap((m) => ({ ...m, [d.docId]: e.target.value }))}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleInspectDoc(d.driveFileId)}
                            >
                              <Download size={13} /> Open
                            </button>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={busy}
                                onClick={() => handleReviewDoc(d.docId, 'APPROVED', 'VERIFIED')}
                              >
                                <CheckCircle2 size={13} /> Approve & Verify OEM
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={busy}
                                onClick={() => handleReviewDoc(d.docId, 'REJECTED')}
                              >
                                Reject Doc
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={busy}
                                onClick={() => handleReviewDoc(d.docId, 'REJECTED', 'REJECTED')}
                              >
                                <XCircle size={13} /> Reject & Flag Org
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
};

/* =========================================================================
   3. USERS, RFQS & SUPPORT TICKETS GOVERNANCE
   ========================================================================= */

export const AdminUsersAndOpsPage: React.FC = () => {
  const { showToast } = useAuth();
  const [users, setUsers] = useState<Array<User & { organization: Organization | null }>>([]);
  const [rfqs, setRfqs] = useState<RfqSummary[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [confirmUser, setConfirmUser] = useState<{ userId: string; nextStatus: 'ACTIVE' | 'SUSPENDED' } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes, tRes] = await Promise.all([
        apiClient.adminListUsersAndOrgs(),
        apiClient.adminListAllRfqs(),
        apiClient.adminListSupportTickets()
      ]);
      setUsers(uRes);
      setRfqs(rRes);
      setTickets(tRes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load operations data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleConfirmUserStatus = async () => {
    if (!confirmUser) return;
    setBusy(true);
    try {
      await apiClient.adminSetUserStatus(confirmUser.userId, confirmUser.nextStatus);
      setConfirmUser(null);
      showToast('User status updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAiTriage = async (ticketId: string) => {
    setBusy(true);
    try {
      const res = await apiClient.adminTriageSupportTicket(ticketId);
      setReplyMap((m) => ({ ...m, [ticketId]: res.draftReply }));
      showToast(`Drafted via ${res.source} (Tag: ${res.suggestedTag})`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI triage failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveTicket = async (ticketId: string) => {
    setBusy(true);
    try {
      await apiClient.adminResolveSupportTicket({
        ticketId,
        adminResponse: replyMap[ticketId] || 'Resolved by operations team.',
        status: 'RESOLVED'
      });
      showToast('Ticket resolved & response queued.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to resolve ticket.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalLayout title="Users, RFQ Oversight & Support Desk">
      {loading ? (
        <LoadingSpinner label="Loading platform records..." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="card">
            <h3>Registered Accounts ({users.length})</h3>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Organization</th>
                    <th>Plan</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.userId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.fullName}</div>
                        <div className="text-xs text-muted">{u.email}</div>
                      </td>
                      <td><span className="badge badge-info">{u.role}</span></td>
                      <td>{u.organization?.orgName || u.orgId}</td>
                      <td>{u.organization?.planTier || '—'}</td>
                      <td><StatusBadge status={u.status} /></td>
                      <td>
                        {u.role !== 'ADMIN' && (
                          <button
                            type="button"
                            className={`btn btn-sm ${u.status === 'ACTIVE' ? 'btn-danger' : 'btn-success'}`}
                            onClick={() =>
                              setConfirmUser({
                                userId: u.userId,
                                nextStatus: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
                              })
                            }
                          >
                            {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>Platform RFQs ({rfqs.length})</h3>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>RFQ #</th>
                    <th>Buyer & Title</th>
                    <th>Status</th>
                    <th>Bids</th>
                    <th>Deadline</th>
                  </tr>
                </thead>
                <tbody>
                  {rfqs.map((r) => (
                    <tr key={r.rfqId}>
                      <td className="mono">{r.rfqNumber}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{r.title}</div>
                        <div className="text-xs text-muted">{r.buyerOrgName} ({r.category})</div>
                      </td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="mono">{r.bidCount}</td>
                      <td className="mono text-xs">{formatDateTime(r.bidDeadline)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>Support Tickets ({tickets.length})</h3>
            {tickets.length === 0 ? (
              <p className="text-sm text-muted">No support tickets logged.</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Sender & Subject</th>
                      <th>Status</th>
                      <th>AI Triage & Response</th>
                      <th>Resolve</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((t) => (
                      <tr key={t.ticketId}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{t.subject}</div>
                          <div className="text-xs text-muted">{t.email} · {t.category}</div>
                          <p className="text-xs" style={{ marginTop: 4 }}>{t.message}</p>
                        </td>
                        <td>
                          <StatusBadge status={t.status} />
                          {t.aiSuggestedTag && <div className="text-xs mono text-muted">Tag: {t.aiSuggestedTag}</div>}
                        </td>
                        <td>
                          <textarea
                            className="textarea"
                            style={{ minHeight: 60 }}
                            placeholder="Write human-approved reply..."
                            value={replyMap[t.ticketId] ?? t.adminResponse ?? ''}
                            onChange={(e) => setReplyMap((m) => ({ ...m, [t.ticketId]: e.target.value }))}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={busy}
                              onClick={() => handleAiTriage(t.ticketId)}
                            >
                              <Sparkles size={13} /> AI Draft
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy}
                              onClick={() => handleResolveTicket(t.ticketId)}
                            >
                              Send & Resolve
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmUser)}
        title="Confirm Account Status Change"
        message={`Change account status to ${confirmUser?.nextStatus}? Suspended users are immediately logged out.`}
        confirmLabel="Confirm"
        danger={confirmUser?.nextStatus === 'SUSPENDED'}
        busy={busy}
        onConfirm={handleConfirmUserStatus}
        onCancel={() => setConfirmUser(null)}
      />
    </PortalLayout>
  );
};

/* =========================================================================
   4. BILLING, REVENUE & EXPENSE LEDGER
   ========================================================================= */

export const AdminBillingLedgerPage: React.FC = () => {
  const { showToast } = useAuth();
  const [ledger, setLedger] = useState<{
    invoices: Invoice[];
    expenses: Expense[];
    summary: { totalPaidRevenue: number; pendingReceivables: number; totalExpenses: number; netMargin: number };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmInv, setConfirmInv] = useState<{ invoiceId: string; action: 'CONFIRM' | 'VOID' } | null>(null);
  const [busy, setBusy] = useState(false);

  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expCat, setExpCat] = useState<Expense['category']>('OPERATIONS');
  const [expVendor, setExpVendor] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState(0);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.adminGetFinancialLedger();
      setLedger(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load ledger.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.adminRecordExpense({
        date: new Date(expDate).toISOString(),
        category: expCat,
        vendor: expVendor,
        description: expDesc,
        amount: Number(expAmt)
      });
      setExpVendor('');
      setExpDesc('');
      setExpAmt(0);
      showToast('Operating expense recorded.', 'success');
      await loadLedger();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Expense save failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async (drivePdfId: string) => {
    try {
      const f = await apiClient.getAuthorizedFile(drivePdfId, 'INVOICE');
      downloadBase64File(f.fileName, f.mimeType, f.base64Data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invoice PDF download failed.', 'error');
    }
  };

  return (
    <PortalLayout title="Subscriptions, Revenue & Expense Ledger">
      {loading || !ledger ? (
        <LoadingSpinner label="Loading financial ledger..." />
      ) : (
        <>
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="stat-card">
              <div className="stat-label">Collected Revenue</div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{formatCurrency(ledger.summary.totalPaidRevenue)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Pending Receivables</div>
              <div className="stat-value">{formatCurrency(ledger.summary.pendingReceivables)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Expenses</div>
              <div className="stat-value">{formatCurrency(ledger.summary.totalExpenses)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Net Margin</div>
              <div className="stat-value">{formatCurrency(ledger.summary.netMargin)}</div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h3>Customer Subscription Invoices ({ledger.invoices.length})</h3>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Organization</th>
                    <th>Plan</th>
                    <th>Total</th>
                    <th>Reference</th>
                    <th>Status</th>
                    <th>PDF</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.invoices.map((inv) => (
                    <tr key={inv.invoiceId}>
                      <td className="mono">{inv.invoiceNumber}</td>
                      <td>{inv.orgName}</td>
                      <td>{inv.planTier} ({inv.billingCycle})</td>
                      <td className="mono">{formatCurrency(inv.totalAmount)}</td>
                      <td className="mono text-xs">{inv.paymentReference || '—'}</td>
                      <td><StatusBadge status={inv.status} /></td>
                      <td>
                        {inv.drivePdfId ? (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDownloadPdf(inv.drivePdfId)}>
                            <Download size={13} /> PDF
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {(inv.status === 'UNPAID' || inv.status === 'PENDING_VERIFY') && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => setConfirmInv({ invoiceId: inv.invoiceId, action: 'CONFIRM' })}
                            >
                              Confirm Paid
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setConfirmInv({ invoiceId: inv.invoiceId, action: 'VOID' })}
                            >
                              Void
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid-2">
            <form className="card" onSubmit={handleRecordExpense}>
              <h3>Record Operating Expense</h3>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Date</label>
                  <input type="date" className="input mono" value={expDate} onChange={(e) => setExpDate(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="select" value={expCat} onChange={(e) => setExpCat(e.target.value as Expense['category'])}>
                    <option value="INFRASTRUCTURE">INFRASTRUCTURE</option>
                    <option value="MARKETING">MARKETING</option>
                    <option value="COMPLIANCE">COMPLIANCE</option>
                    <option value="OPERATIONS">OPERATIONS</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Vendor</label>
                  <input className="input" required value={expVendor} onChange={(e) => setExpVendor(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Amount (USD)</label>
                  <input type="number" step="0.01" min={0.01} className="input mono" required value={expAmt} onChange={(e) => setExpAmt(Number(e.target.value))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <input className="input" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Record Expense</button>
            </form>

            <div className="card">
              <h3>Recorded Expenses ({ledger.expenses.length})</h3>
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: 360 }}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Vendor</th>
                      <th>Category</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.expenses.map((ex) => (
                      <tr key={ex.expenseId}>
                        <td className="mono text-xs">{formatDate(ex.date)}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{ex.vendor}</div>
                          <div className="text-xs text-muted">{ex.description}</div>
                        </td>
                        <td><span className="badge badge-neutral">{ex.category}</span></td>
                        <td className="mono">{formatCurrency(ex.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmInv)}
        title={confirmInv?.action === 'CONFIRM' ? 'Confirm Payment & Activate Subscription' : 'Void Invoice'}
        message={
          confirmInv?.action === 'CONFIRM'
            ? 'Confirming payment marks this invoice PAID and immediately activates the customer’s Pro/Enterprise plan.'
            : 'Voiding marks this invoice permanently cancelled.'
        }
        confirmLabel={confirmInv?.action === 'CONFIRM' ? 'Confirm & Activate' : 'Void Invoice'}
        danger={confirmInv?.action === 'VOID'}
        busy={busy}
        onConfirm={async () => {
          if (!confirmInv) return;
          setBusy(true);
          try {
            await apiClient.adminConfirmInvoicePayment(confirmInv.invoiceId, confirmInv.action);
            setConfirmInv(null);
            showToast('Invoice updated.', 'success');
            await loadLedger();
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Unable to update invoice.', 'error');
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setConfirmInv(null)}
      />
    </PortalLayout>
  );
};

/* =========================================================================
   5. AUTOMATION & QUOTA MONITORING CENTRE
   ========================================================================= */

export const AdminAutomationPage: React.FC = () => {
  const { showToast } = useAuth();
  const [status, setStatus] = useState<Awaited<ReturnType<typeof apiClient.adminGetAutomationStatus>> | null>(null);
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiClient.adminGetAutomationStatus();
      setStatus(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load automation status.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const runJob = async (jobName: 'HOURLY_SWEEP' | 'DAILY_SWEEP' | 'EMAIL_QUEUE' | 'BACKUP_NOW') => {
    setBusy(true);
    try {
      await apiClient.adminTriggerJob(jobName);
      showToast(`Executed ${jobName} successfully.`, 'success');
      await loadStatus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Job execution failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalLayout title="Automation Centre & Google Quotas">
      {!status ? (
        <LoadingSpinner label="Checking Apps Script trigger logs..." />
      ) : (
        <>
          <div className="grid-3" style={{ marginBottom: 20 }}>
            <div className="stat-card">
              <div className="stat-label">Remaining Daily Gmail Quota</div>
              <div className="stat-value">{status.remainingDailyEmailQuota}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Pending Email Queue</div>
              <div className="stat-value">{status.queuePendingCount}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Failed Email Retries</div>
              <div className="stat-value" style={{ color: status.queueFailedCount > 0 ? 'var(--danger)' : undefined }}>
                {status.queueFailedCount}
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h3>Manual Trigger Controls</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => runJob('HOURLY_SWEEP')}>
                <Play size={14} /> Run Hourly Sweep (RFQs + Email)
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => runJob('DAILY_SWEEP')}>
                <Play size={14} /> Run Daily Sweep (Certs + Nudges + Backup)
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => runJob('EMAIL_QUEUE')}>
                <Play size={14} /> Flush Email Queue
              </button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => runJob('BACKUP_NOW')}>
                <Play size={14} /> Create Drive DB Backup Now
              </button>
            </div>
          </div>

          <div className="card">
            <h3>Recent Automation Execution Logs</h3>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Status</th>
                    <th>Processed</th>
                    <th>Details</th>
                    <th>Executed (UTC)</th>
                  </tr>
                </thead>
                <tbody>
                  {status.recentLogs.map((l) => (
                    <tr key={l.runId}>
                      <td className="mono">{l.jobName}</td>
                      <td><StatusBadge status={l.status} /></td>
                      <td className="mono">{l.processedCount}</td>
                      <td className="text-xs">{l.errorMessage || '—'}</td>
                      <td className="mono text-xs">{formatDateTime(l.executedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </PortalLayout>
  );
};

/* =========================================================================
   6. GROWTH CAMPAIGNS & SECURITY AUDIT LOGS
   ========================================================================= */

export const AdminAnalyticsPage: React.FC = () => {
  const { showToast } = useAuth();
  const [data, setData] = useState<Awaited<ReturnType<typeof apiClient.adminGetAnalyticsOverview>> | null>(null);
  const [cName, setCName] = useState('');
  const [cChannel, setCChannel] = useState<Campaign['channel']>('LINKEDIN');
  const [cUtm, setCUtm] = useState('');
  const [cAud, setCAud] = useState<Campaign['targetAudience']>('BOTH');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.adminGetAnalyticsOverview();
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load analytics.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <PortalLayout title="Growth Funnel & Security Audit Logs">
        <LoadingSpinner label="Loading analytics and audit trail..." />
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title="Growth Funnel & Security Audit Logs">
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-label">Quoted RFQ Volume</div>
          <div className="stat-value">{formatCurrency(data.kpis.quotedVolumeUsd)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Referral Signups</div>
          <div className="stat-value">{data.kpis.referralSignups}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Referral Paid Conversions</div>
          <div className="stat-value">{data.kpis.paidConversions}</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <form
          className="card"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await apiClient.adminCreateCampaign({
                campaignName: cName,
                channel: cChannel,
                utmCode: cUtm,
                targetAudience: cAud
              });
              setCName('');
              setCUtm('');
              showToast('Campaign created.', 'success');
              await load();
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Campaign creation failed.', 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          <h3>Create 60–90 Day Growth Campaign</h3>
          <div className="form-group">
            <label className="form-label">Campaign Name</label>
            <input className="input" required value={cName} onChange={(e) => setCName(e.target.value)} />
          </div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Channel</label>
              <select className="select" value={cChannel} onChange={(e) => setCChannel(e.target.value as Campaign['channel'])}>
                <option value="LINKEDIN">LINKEDIN</option>
                <option value="WHATSAPP">WHATSAPP</option>
                <option value="EMAIL">EMAIL</option>
                <option value="REFERRAL">REFERRAL</option>
                <option value="SEO">SEO</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">UTM Code</label>
              <input className="input mono" required placeholder="q3_fasteners" value={cUtm} onChange={(e) => setCUtm(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Audience</label>
              <select className="select" value={cAud} onChange={(e) => setCAud(e.target.value as Campaign['targetAudience'])}>
                <option value="BOTH">BOTH</option>
                <option value="BUYER">BUYER</option>
                <option value="SUPPLIER">SUPPLIER</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? 'Creating...' : 'Launch Tracked Campaign'}
          </button>
        </form>

        <div className="card">
          <h3>Active Tracked Campaigns ({data.campaigns.length})</h3>
          {data.campaigns.length === 0 ? (
            <p className="text-sm text-muted">No campaigns created yet.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table" style={{ minWidth: 360 }}>
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Channel</th>
                    <th>Share URL Param</th>
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map((c) => (
                    <tr key={c.campaignId}>
                      <td>{c.campaignName}</td>
                      <td><span className="badge badge-info">{c.channel}</span></td>
                      <td className="mono text-xs">?utm={c.utmCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Immutable Security & Operations Audit Log (Latest 50)</h3>
          <span className="badge badge-verified"><ShieldAlert size={13} /> Append-Only</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp (UTC)</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {data.recentAuditLogs.map((l) => (
                <tr key={l.logId}>
                  <td className="mono text-xs">{formatDateTime(l.timestamp)}</td>
                  <td className="text-xs">
                    <span className="badge badge-neutral">{l.actorRole}</span> {l.actorUserId}
                  </td>
                  <td className="mono" style={{ fontWeight: 700 }}>{l.action}</td>
                  <td className="mono text-xs">{l.targetEntity} {l.targetId}</td>
                  <td className="mono text-xs">{l.detailsJson}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalLayout>
  );
};
