/**
 * TypeScript type definitions for the Certificate Generator
 */

// =============================================================================
// USER & AUTH
// =============================================================================

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'global_admin' | 'user';
  createdAt: string;
}

export interface AuthResponse {
  user: User & {
    organizations?: Organization[];
  };
  accessToken: string;
  refreshToken: string;
  message?: string;
}

// =============================================================================
// ORGANIZATION
// =============================================================================

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  role?: OrgRole;
  memberCount?: number;
  templateCount?: number;
  certificateCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type OrgRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface OrganizationMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: OrgRole;
  joinedAt: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  expiresAt: string;
  organizationName: string;
}

// =============================================================================
// TEMPLATE
// =============================================================================

export interface Template {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  backgroundType: 'color' | 'image';
  backgroundColor: string;
  backgroundImageUrl: string | null;
  width: number;
  height: number;
  isDefault: boolean;
  fieldsConfig: FieldConfig[];
  sampleData: Record<string, string> | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    certificates: number;
    batches: number;
  };
  organization?: {
    id: string;
    name: string;
    slug: string;
  };
}

// Alias for backward compatibility
export type TemplateFieldConfig = FieldConfig;

export interface FieldConfig {
  id: string;
  type: 'text' | 'qr' | 'image';
  key?: string;
  label?: string;
  value?: string;
  x: number;
  y: number;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  fontFamily?: string;
  fontColor?: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  textAlign?: 'left' | 'center' | 'right';
  width?: number;
  size?: number;
  isBold?: boolean;
  isItalic?: boolean;
}

// =============================================================================
// BATCH
// =============================================================================

export interface Batch {
  id: string;
  organizationId: string;
  templateId: string;
  name: string;
  description: string | null;
  status: BatchStatus;
  recipientsData: RecipientsData | null;
  createdAt: string;
  updatedAt: string;
  template?: {
    id: string;
    name: string;
  };
  _count?: {
    certificates: number;
  };
  certificates?: Certificate[];
}

export type BatchStatus = 'draft' | 'generating' | 'completed' | 'failed';

export interface RecipientsData {
  columns?: string[];
  records: Record<string, string>[];
  columnMapping?: ColumnMapping;
  uploadedAt?: string;
}

export interface ColumnMapping {
  recipientName?: string;
  recipientEmail?: string;
  courseName?: string;
  [key: string]: string | undefined;
}

// =============================================================================
// CERTIFICATE
// =============================================================================

export interface Certificate {
  id: string;
  batchId: string | null;
  organizationId: string;
  templateId: string;
  recipientName: string;
  recipientEmail: string;
  courseNameOrEvent: string;
  issueDate: string;
  certificateId: string;
  verificationStatus: VerificationStatus;
  emailStatus: EmailStatus;
  pdfUrl: string | null;
  verificationUrlSlug: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  template?: {
    id: string;
    name: string;
  };
  organization?: Organization;
  batch?: {
    id: string;
    name: string;
  };
  emailLogs?: EmailLog[];
}

export type EmailStatus = 'pending' | 'sent' | 'failed';

export type VerificationStatus = 'active' | 'revoked' | 'expired';

export interface VerificationResponse {
  valid: boolean;
  status: VerificationStatus;
  message?: string;
  certificate: {
    id: string;
    recipientName: string;
    courseNameOrEvent: string;
    issueDate: string;
    pdfUrl: string | null;
    organization: {
      name: string;
      logoUrl: string | null;
      primaryColor: string;
    };
    template: {
      name: string;
    };
  };
}

// =============================================================================
// LOGS
// =============================================================================

export interface EmailLog {
  id: string;
  certificateId: string;
  status: 'pending' | 'sending' | 'sent' | 'failed';
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationLog {
  id: string;
  certificateId: string;
  ipAddress: string | null;
  userAgent: string | null;
  verifiedAt: string;
}

// =============================================================================
// ANALYTICS
// =============================================================================

export interface AnalyticsOverview {
  overview: {
    totalCertificates: number;
    certificatesLast30Days: number;
    totalVerifications: number;
    verificationsLast30Days: number;
  };
  charts: {
    certificatesByMonth: MonthlyData[];
    verificationsByMonth: MonthlyData[];
  };
  topTemplates: {
    id: string;
    name: string;
    certificateCount: number;
  }[];
  recentCertificates: {
    id: string;
    certificateId: string;
    recipientName: string;
    templateName: string;
    createdAt: string;
  }[];
  batchStats: Record<string, number>;
}

export interface MonthlyData {
  month: string;
  label: string;
  count: number;
}

// =============================================================================
// WEBHOOKS
// =============================================================================

export interface Webhook {
  id: string;
  targetUrl: string;
  eventType: string;
  secret?: string;
  isActive: boolean;
  createdAt: string;
}

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
  details?: unknown[];
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// =============================================================================
// FORM TYPES
// =============================================================================

export interface LoginFormData {
  email: string;
  password: string;
}

export interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface CreateOrgFormData {
  name: string;
  slug: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export interface CreateTemplateFormData {
  name: string;
  description?: string;
  backgroundType: 'color' | 'image';
  backgroundColor?: string;
  backgroundImageUrl?: string;
  fieldsConfig?: FieldConfig[];
}

export interface CreateBatchFormData {
  name: string;
  description?: string;
  templateId: string;
}

export interface InviteMemberFormData {
  email: string;
  role: OrgRole;
}
