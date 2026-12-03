import { isBackendConfigured, SITE_CONFIG } from '../config/siteConfig';
import {
  ApiEnvelope,
  AppNotification,
  AuthSessionData,
  BillingCycle,
  Campaign,
  CatalogPart,
  DocType,
  Expense,
  Invoice,
  MoqTier,
  Organization,
  PlanTier,
  RfqDetailResponse,
  RfqMessage,
  RfqSummary,
  SupplierDoc,
  SupplierProfile,
  SupplierPublicProfileData,
  SupportTicket,
  ThreadSummary,
  UnitOfMeasure,
  User,
  UserRole,
  Vertical
} from '../types';

const TOKEN_STORAGE_KEY = 'IND_SESSION_TOKEN';

export class ApiClientError extends Error {
  code: string;
  constructor(message: string, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
  }
}

export const tokenStore = {
  get(): string {
    try {
      return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  },
  set(token: string): void {
    try {
      if (token) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage access restriction
    }
  },
  clear(): void {
    try {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
};

async function invokeAction<T>(action: string, payload: unknown = {}, includeToken = true): Promise<T> {
  if (!isBackendConfigured()) {
    throw new ApiClientError(
      'Backend Web App URL (VITE_APPS_SCRIPT_URL) is not configured yet. Deploy backend/Code.gs and set VITE_APPS_SCRIPT_URL.',
      'BACKEND_UNCONFIGURED'
    );
  }

  const token = includeToken ? tokenStore.get() : '';
  const response = await fetch(SITE_CONFIG.apiBaseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({ action, token, payload })
  });

  if (!response.ok) {
    throw new ApiClientError(`Network request failed (${response.status})`, 'HTTP_ERROR');
  }

  const envelope = (await response.json()) as ApiEnvelope<T>;
  if (!envelope || !envelope.ok) {
    const code = envelope?.error?.code || 'SERVER_ERROR';
    const message = envelope?.error?.message || 'Unexpected backend error.';
    if (code === 'UNAUTHORIZED') {
      tokenStore.clear();
    }
    throw new ApiClientError(message, code);
  }

  return envelope.data as T;
}

export function readFileAsBase64(file: File): Promise<{ fileName: string; mimeType: string; base64Data: string }> {
  const MAX_BYTES = 4 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    return Promise.reject(new ApiClientError('File exceeds maximum allowed size of 4 MB.', 'PAYLOAD_TOO_LARGE'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data: result
      });
    };
    reader.onerror = () => reject(new ApiClientError('Failed to read selected file.', 'FILE_READ_ERROR'));
    reader.readAsDataURL(file);
  });
}

export function downloadBase64File(fileName: string, mimeType: string, base64Data: string): void {
  const byteChars = atob(base64Data);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    bytes[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const apiClient = {
  // Public
  health: () => invokeAction<{ app: string; version: string; status: string; timestamp: string }>('health', {}, false),

  register: (payload: {
    role: 'BUYER' | 'SUPPLIER';
    email: string;
    password: string;
    fullName: string;
    orgName: string;
    industryVertical: Vertical;
    country: string;
    city?: string;
    taxRegNo?: string;
    website?: string;
    factoryCapacityDesc?: string;
    referredByCode?: string;
    utmCode?: string;
  }) => invokeAction<AuthSessionData>('register', payload, false),

  login: (payload: { email: string; password: string; requireAdmin?: boolean }) =>
    invokeAction<AuthSessionData>('login', payload, false),

  logout: () => invokeAction<{ loggedOut: boolean }>('logout', {}, true),

  getMe: () =>
    invokeAction<{
      user: User;
      organization: Organization;
      supplierProfile: SupplierProfile | null;
      notifications: AppNotification[];
    }>('getMe', {}),

  updateProfile: (payload: {
    fullName?: string;
    orgName?: string;
    country?: string;
    city?: string;
    taxRegNo?: string;
    website?: string;
    supplierProfile?: Partial<SupplierProfile>;
  }) => invokeAction<{ user: User; organization: Organization; supplierProfile: SupplierProfile | null }>('updateProfile', payload),

  changePassword: (currentPassword: string, newPassword: string) =>
    invokeAction<{ changed: boolean }>('changePassword', { currentPassword, newPassword }),

  markNotificationsRead: (notifId?: string) =>
    invokeAction<{ updatedCount: number }>('markNotificationsRead', { notifId }),

  searchCatalog: (filters: {
    query?: string;
    category?: Vertical | '';
    material?: string;
    certification?: string;
    maxMoq?: number | '';
    maxLeadTime?: number | '';
    verifiedOnly?: boolean;
    supplierId?: string;
    sortBy?: string;
  }) => invokeAction<{ items: CatalogPart[]; total: number }>('searchCatalog', filters, false),

  getPartDetails: (partId: string) =>
    invokeAction<{
      part: CatalogPart;
      supplier: SupplierPublicProfileData['supplier'];
      reviews: SupplierPublicProfileData['reviews'];
      relatedParts: CatalogPart[];
    }>('getPartDetails', { partId }, false),

  getSupplierPublicProfile: (supplierId: string) =>
    invokeAction<SupplierPublicProfileData>('getSupplierPublicProfile', { supplierId }, false),

  submitSupportTicket: (payload: { email: string; subject: string; category: string; message: string }) =>
    invokeAction<SupportTicket>('submitSupportTicket', payload, true),

  trackGrowthClick: (referralCode: string, utmCode: string) =>
    invokeAction<{ tracked: boolean }>('trackGrowthClick', { referralCode, utmCode }, false),

  // Files
  uploadComplianceDoc: (payload: {
    docType: DocType;
    fileName: string;
    mimeType: string;
    base64Data: string;
    issueDate?: string;
    expiryDate: string;
  }) => invokeAction<SupplierDoc>('uploadComplianceDoc', payload),

  getMyComplianceDocs: () => invokeAction<SupplierDoc[]>('getMyComplianceDocs', {}),

  uploadGeneralAttachment: (payload: {
    purpose: 'PART_SPEC' | 'RFQ_ATTACHMENT' | 'EXPENSE_RECEIPT';
    fileName: string;
    mimeType: string;
    base64Data: string;
  }) => invokeAction<{ driveFileId: string; fileName: string; sizeBytes: number }>('uploadGeneralAttachment', payload),

  getAuthorizedFile: (driveFileId: string, contextType: 'KYC_DOC' | 'INVOICE' | 'RFQ_ATTACHMENT' | 'PART_SPEC') =>
    invokeAction<{ fileName: string; mimeType: string; base64Data: string }>('getAuthorizedFile', {
      driveFileId,
      contextType
    }),

  // Supplier Catalog
  getMyParts: () => invokeAction<CatalogPart[]>('getMyParts', {}),

  upsertPart: (payload: {
    partId?: string;
    sku: string;
    partName: string;
    category: Vertical;
    subCategory: string;
    description: string;
    specs: Record<string, string>;
    unitOfMeasure: UnitOfMeasure;
    leadTimeDays: number;
    baselineMarketPrice?: number;
    status: 'ACTIVE' | 'DRAFT';
    imageDriveId?: string;
    moqTiers: MoqTier[];
  }) => invokeAction<{ partId: string; sku: string; status: string }>('upsertPart', payload),

  archivePart: (partId: string) => invokeAction<{ partId: string; status: string }>('archivePart', { partId }),

  // RFQs & Bidding
  createBulkRfq: (payload: {
    title: string;
    category: Vertical;
    deliveryLocation: string;
    targetDeliveryDate: string;
    bidDeadline: string;
    attachmentDriveId?: string;
    publishNow: boolean;
    targetSupplierIds?: string[];
    items: Array<{
      partId?: string;
      itemName: string;
      requestedSpecs?: Record<string, string>;
      quantity: number;
      unitOfMeasure: UnitOfMeasure;
      targetUnitPrice?: number;
      baselineUnitPrice?: number;
    }>;
  }) => invokeAction<{ rfq: RfqSummary; invitedSuppliersCount: number }>('createBulkRfq', payload),

  publishDraftRfq: (rfqId: string, bidDeadline?: string) =>
    invokeAction<{ rfqId: string; status: string; invitedSuppliersCount: number }>('publishDraftRfq', {
      rfqId,
      bidDeadline
    }),

  getBuyerRfqs: () => invokeAction<RfqSummary[]>('getBuyerRfqs', {}),
  getSupplierRfqs: () => invokeAction<RfqSummary[]>('getSupplierRfqs', {}),
  getRfqDetail: (rfqId: string) => invokeAction<RfqDetailResponse>('getRfqDetail', { rfqId }),

  submitQuote: (payload: {
    rfqId: string;
    lineQuotes: Array<{ rfqItemId: string; unitPrice: number; moqMet: boolean }>;
    freightCost: number;
    leadTimeDays: number;
    validUntil: string;
    paymentTerms: string;
    notes?: string;
  }) => invokeAction<{ quoteId: string; totalAmount: number; freightCost: number; grandTotal: number }>('submitQuote', payload),

  awardRfq: (rfqId: string, quoteId: string) =>
    invokeAction<{ rfqId: string; status: string; awardedBidId: string }>('awardRfq', { rfqId, quoteId }),

  cancelRfq: (rfqId: string) => invokeAction<{ rfqId: string; status: string }>('cancelRfq', { rfqId }),

  submitVerifiedReview: (payload: {
    rfqId: string;
    qualityRating: number;
    deliveryRating: number;
    communicationRating: number;
    comment: string;
  }) => invokeAction<{ reviewId: string }>('submitVerifiedReview', payload),

  // Messaging
  listMyThreads: () => invokeAction<ThreadSummary[]>('listMyThreads', {}),
  getRfqMessages: (rfqId: string) => invokeAction<RfqMessage[]>('getRfqMessages', { rfqId }),
  sendRfqMessage: (payload: { rfqId: string; body: string; attachmentDriveId?: string }) =>
    invokeAction<RfqMessage>('sendRfqMessage', payload),

  // Billing & Referrals
  getMyInvoices: () => invokeAction<Invoice[]>('getMyInvoices', {}),
  requestPlanUpgrade: (planTier: PlanTier, billingCycle: BillingCycle) =>
    invokeAction<Invoice>('requestPlanUpgrade', { planTier, billingCycle }),
  submitPaymentReference: (invoiceId: string, paymentReference: string) =>
    invokeAction<Invoice>('submitPaymentReference', { invoiceId, paymentReference }),
  getMyReferralStats: () =>
    invokeAction<{ referralCode: string; signupsReferred: number; paidConversions: number }>('getMyReferralStats', {}),

  // AI Assistants
  parseBomToRfqItems: (rawText: string) =>
    invokeAction<{
      source: string;
      reason?: string;
      items: Array<{
        itemName: string;
        quantity: number;
        unitOfMeasure: UnitOfMeasure;
        requestedSpecs: Record<string, string>;
      }>;
    }>('parseBomToRfqItems', { rawText }),

  adviseSpecCompleteness: (payload: { category: Vertical; title: string; specs: Record<string, string> }) =>
    invokeAction<{
      source: string;
      completenessScore: number;
      missingAttributes: string[];
      recommendations: string[];
    }>('adviseSpecCompleteness', payload),

  analyzeBidMatrix: (rfqId: string) =>
    invokeAction<{ source: string; summary: string; anomalyFlags: string[] }>('analyzeBidMatrix', { rfqId }),

  // Admin
  adminGetAnalyticsOverview: () =>
    invokeAction<{
      kpis: Record<string, number>;
      financials: { totalPaidRevenue: number; pendingReceivables: number; totalExpenses: number; netMargin: number };
      campaigns: Campaign[];
      recentAuditLogs: Array<{
        logId: string;
        timestamp: string;
        actorUserId: string;
        actorRole: string;
        action: string;
        targetEntity: string;
        targetId: string;
        detailsJson: string;
      }>;
      recentAutomationLogs: Array<{
        runId: string;
        jobName: string;
        status: string;
        processedCount: number;
        errorMessage: string;
        executedAt: string;
      }>;
    }>('adminGetAnalyticsOverview', {}),

  adminGetVerificationQueue: () =>
    invokeAction<{
      suppliers: Array<
        Organization & {
          profile: SupplierProfile;
          docs: SupplierDoc[];
        }
      >;
      pendingDocsCount: number;
    }>('adminGetVerificationQueue', {}),

  adminReviewSupplierDoc: (payload: {
    docId: string;
    reviewStatus: 'APPROVED' | 'REJECTED';
    reviewerNotes?: string;
    orgVerificationStatus?: 'VERIFIED' | 'REJECTED' | 'PENDING' | 'REVIEW_REQUIRED';
  }) => invokeAction<{ docId: string; reviewStatus: string; verificationScore: number }>('adminReviewSupplierDoc', payload),

  adminListUsersAndOrgs: () =>
    invokeAction<Array<User & { organization: Organization | null }>>('adminListUsersAndOrgs', {}),

  adminSetUserStatus: (userId: string, status: 'ACTIVE' | 'SUSPENDED') =>
    invokeAction<{ userId: string; status: string }>('adminSetUserStatus', { userId, status }),

  adminListAllRfqs: () => invokeAction<RfqSummary[]>('adminListAllRfqs', {}),

  adminGetFinancialLedger: () =>
    invokeAction<{
      invoices: Invoice[];
      expenses: Expense[];
      summary: { totalPaidRevenue: number; pendingReceivables: number; totalExpenses: number; netMargin: number };
    }>('adminGetFinancialLedger', {}),

  adminConfirmInvoicePayment: (invoiceId: string, action: 'CONFIRM' | 'VOID') =>
    invokeAction<Invoice>('adminConfirmInvoicePayment', { invoiceId, action }),

  adminRecordExpense: (payload: {
    date: string;
    category: Expense['category'];
    vendor: string;
    description: string;
    amount: number;
  }) => invokeAction<Expense>('adminRecordExpense', payload),

  adminListSupportTickets: () => invokeAction<SupportTicket[]>('adminListSupportTickets', {}),

  adminResolveSupportTicket: (payload: { ticketId: string; adminResponse: string; status: 'OPEN' | 'RESOLVED' }) =>
    invokeAction<SupportTicket>('adminResolveSupportTicket', payload),

  adminCreateCampaign: (payload: {
    campaignName: string;
    channel: Campaign['channel'];
    utmCode: string;
    targetAudience: Campaign['targetAudience'];
    startDate?: string;
    endDate?: string;
  }) => invokeAction<Campaign>('adminCreateCampaign', payload),

  adminTriageSupportTicket: (ticketId: string) =>
    invokeAction<{ source: string; suggestedTag: string; draftReply: string }>('adminTriageSupportTicket', { ticketId }),

  adminGetAutomationStatus: () =>
    invokeAction<{
      remainingDailyEmailQuota: number;
      queuePendingCount: number;
      queueFailedCount: number;
      recentLogs: Array<{
        runId: string;
        jobName: string;
        status: string;
        processedCount: number;
        errorMessage: string;
        executedAt: string;
      }>;
    }>('adminGetAutomationStatus', {}),

  adminTriggerJob: (jobName: 'HOURLY_SWEEP' | 'DAILY_SWEEP' | 'EMAIL_QUEUE' | 'BACKUP_NOW') =>
    invokeAction<{ job: string; result: unknown }>('adminTriggerJob', { jobName })
};

export function getPortalHomeForRole(role?: UserRole): string {
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'SUPPLIER') return '/supplier/dashboard';
  return '/buyer/dashboard';
}
