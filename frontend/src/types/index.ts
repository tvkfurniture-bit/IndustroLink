export type UserRole = 'BUYER' | 'SUPPLIER' | 'ADMIN';
export type Vertical = 'CONSTRUCTION' | 'MACHINERY' | 'ELECTRICAL';
export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVIEW_REQUIRED';
export type PlanTier = 'FREE' | 'PRO' | 'ENTERPRISE';
export type BillingCycle = 'MONTHLY' | 'ANNUAL';
export type RfqStatus = 'DRAFT' | 'OPEN' | 'EVALUATION' | 'AWARDED' | 'CANCELLED';
export type QuoteStatus = 'SUBMITTED' | 'REVISED' | 'AWARDED' | 'REJECTED';
export type DocType = 'ISO9001' | 'CE' | 'UL' | 'ROHS' | 'TAX_LICENSE' | 'FACTORY_AUDIT';
export type UnitOfMeasure = 'PCS' | 'KG' | 'METERS' | 'SETS';

export interface ApiErrorInfo {
  code: string;
  message: string;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: ApiErrorInfo | null;
  meta: {
    timestamp: string;
    requestId: string;
  };
}

export interface User {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  orgId: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'PENDING';
  referralCode: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface Organization {
  orgId: string;
  orgName: string;
  orgType: 'BUYER' | 'SUPPLIER' | 'ADMIN';
  industryVertical: Vertical | string;
  country: string;
  city: string;
  taxRegNo?: string;
  website?: string;
  verificationStatus: VerificationStatus;
  verificationScore: number;
  planTier: PlanTier;
  planExpiresAt?: string;
  createdAt?: string;
}

export interface SupplierProfile {
  supplierId: string;
  factoryCapacityDesc: string;
  leadTimeAvgDays: number;
  certificationsCsv: string;
  exportCountriesCsv: string;
  minOrderValueUsd: number;
  yearEstablished: string | number;
  driveFolderId?: string;
  badgeApprovedBy?: string;
  badgeApprovedAt?: string;
}

export interface SupplierDoc {
  docId: string;
  supplierId: string;
  docType: DocType;
  fileName: string;
  driveFileId: string;
  issueDate: string;
  expiryDate: string;
  reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  reviewerNotes: string;
  uploadedAt: string;
  reviewedBy: string;
}

export interface MoqTier {
  tierId?: string;
  partId?: string;
  minQty: number;
  maxQty: number;
  unitPrice: number;
}

export interface SupplierSummary {
  supplierId: string;
  orgName: string;
  country: string;
  city: string;
  verificationStatus: VerificationStatus;
  verificationScore: number;
  planTier: PlanTier;
  certificationsCsv: string;
  yearEstablished: string | number;
}

export interface CatalogPart {
  partId: string;
  supplierId: string;
  sku: string;
  partName: string;
  category: Vertical;
  subCategory: string;
  description: string;
  specs: Record<string, string>;
  unitOfMeasure: UnitOfMeasure;
  moq: number;
  leadTimeDays: number;
  baselineMarketPrice: number;
  currency: string;
  imageDriveId: string;
  status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  moqTiers: MoqTier[];
  startingUnitPrice: number;
  lowestUnitPrice: number;
  supplierSummary: SupplierSummary;
}

export interface VerifiedReview {
  reviewId: string;
  buyerOrgName: string;
  qualityRating: number;
  deliveryRating: number;
  communicationRating: number;
  comment: string;
  createdAt: string;
}

export interface SupplierPublicProfileData {
  supplier: {
    supplierId: string;
    orgName: string;
    industryVertical: Vertical;
    country: string;
    city: string;
    website: string;
    verificationStatus: VerificationStatus;
    verificationScore: number;
    planTier: PlanTier;
    factoryCapacityDesc: string;
    leadTimeAvgDays: number;
    certificationsCsv: string;
    exportCountriesCsv: string;
    minOrderValueUsd: number;
    yearEstablished: string | number;
    approvedBadges: Array<{ docType: DocType; expiryDate: string }>;
    averageRating: number;
    reviewCount: number;
  };
  parts: CatalogPart[];
  reviews: VerifiedReview[];
}

export interface RfqSummary {
  rfqId: string;
  rfqNumber: string;
  buyerOrgId: string;
  buyerOrgName?: string;
  buyerCountry?: string;
  buyerUserId: string;
  title: string;
  category: Vertical;
  deliveryLocation: string;
  targetDeliveryDate: string;
  bidDeadline: string;
  attachmentDriveId?: string;
  status: RfqStatus;
  awardedBidId?: string;
  createdAt: string;
  itemCount?: number;
  bidCount?: number;
  lowestBidTotal?: number | null;
  baselineTotal?: number;
  estimatedSavings?: number;
  matchScore?: number;
  inviteStatus?: string;
  myQuote?: RfqQuote | null;
}

export interface RfqItem {
  rfqItemId: string;
  rfqId: string;
  partId: string;
  itemName: string;
  requestedSpecs: Record<string, string>;
  quantity: number;
  unitOfMeasure: UnitOfMeasure;
  targetUnitPrice: number;
  baselineUnitPrice: number;
}

export interface LineQuote {
  rfqItemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  moqMet: boolean;
  lineSubtotal: number;
}

export interface RfqQuote {
  quoteId: string;
  rfqId: string;
  supplierId: string;
  supplierName?: string;
  supplierCountry?: string;
  verificationStatus?: VerificationStatus;
  verificationScore?: number;
  lineQuotes: LineQuote[];
  totalAmount: number;
  freightCost: number;
  grandTotal: number;
  leadTimeDays: number;
  validUntil: string;
  paymentTerms: string;
  notes: string;
  status: QuoteStatus;
  submittedAt: string;
}

export interface RfqInvitation {
  inviteId: string;
  supplierId: string;
  supplierName: string;
  country: string;
  verificationStatus: VerificationStatus;
  matchScore: number;
  inviteStatus: string;
  sentAt: string;
}

export interface MoqLookupResult {
  moqMet: boolean;
  minMoq: number;
  unitPrice: number;
  lineSubtotal: number;
  matchedTier: MoqTier | null;
}

export interface RfqDetailResponse {
  rfq: RfqSummary;
  items: RfqItem[];
  quotes: RfqQuote[];
  invitations: RfqInvitation[];
  moqSuggestions: Record<string, MoqLookupResult>;
  existingReview: VerifiedReview | null;
}

export interface ThreadSummary {
  rfqId: string;
  rfqNumber: string;
  title: string;
  status: RfqStatus;
  messageCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
}

export interface RfqMessage {
  messageId: string;
  rfqId: string;
  senderUserId: string;
  senderOrgId: string;
  senderRole: UserRole;
  senderName: string;
  senderOrgName: string;
  body: string;
  attachmentDriveId: string;
  createdAt: string;
  integrityHash: string;
  integrityVerified: boolean;
}

export interface Invoice {
  invoiceId: string;
  invoiceNumber: string;
  orgId: string;
  orgName?: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  status: 'UNPAID' | 'PENDING_VERIFY' | 'PAID' | 'VOID';
  drivePdfId: string;
  paymentReference: string;
  dueDate: string;
  paidAt: string;
  verifiedByAdminId: string;
  createdAt: string;
}

export interface Expense {
  expenseId: string;
  date: string;
  category: 'INFRASTRUCTURE' | 'MARKETING' | 'COMPLIANCE' | 'OPERATIONS';
  vendor: string;
  description: string;
  amount: number;
  currency: string;
  recordedByAdminId: string;
  receiptDriveId: string;
  createdAt: string;
}

export interface AppNotification {
  notifId: string;
  userId: string;
  title: string;
  message: string;
  linkPath: string;
  isRead: boolean | string;
  createdAt: string;
}

export interface SupportTicket {
  ticketId: string;
  userId: string;
  email: string;
  subject: string;
  category: string;
  message: string;
  status: 'OPEN' | 'RESOLVED';
  aiSuggestedTag: string;
  adminResponse: string;
  createdAt: string;
  resolvedAt: string;
}

export interface Campaign {
  campaignId: string;
  campaignName: string;
  channel: 'LINKEDIN' | 'WHATSAPP' | 'EMAIL' | 'REFERRAL' | 'SEO';
  utmCode: string;
  targetAudience: 'BUYER' | 'SUPPLIER' | 'BOTH';
  status: string;
  startDate: string;
  endDate: string;
  createdAt: string;
}

export interface AuthSessionData {
  token: string;
  expiresAt: string;
  user: User;
  organization: Organization;
}
