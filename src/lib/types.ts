export type ProductCategory = 
  | 'Electronics' 
  | 'Home Appliance' 
  | 'Vehicle' 
  | 'Gadget' 
  | 'Software / License' 
  | 'Furniture' 
  | 'Other';

export type WarrantyStatus = 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';

export type WarrantyType = 
  | 'Standard Manufacturer' 
  | 'Extended / AppleCare' 
  | 'Comprehensive' 
  | 'Limited';

export interface ServiceSchedule {
  id: string;
  warrantyId: string;
  serviceName: string;
  dueDate: string; // YYYY-MM-DD
  status: 'PENDING' | 'COMPLETED' | 'OVERDUE';
  notes: string;
  calendarUrl?: string;
}

export interface WarrantyItem {
  id: string;
  productName: string;
  brand: string;
  model?: string;
  serialNumber?: string;
  category: ProductCategory;
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice?: string;
  retailer?: string;
  warrantyPeriodMonths: number;
  warrantyExpiryDate: string; // YYYY-MM-DD
  warrantyType: WarrantyType;
  status: WarrantyStatus;
  coverageSummary: string;
  termsAndConditions?: string;
  supportContact?: string;
  sourceChannel: 'whatsapp' | 'telegram' | 'instagram' | 'ecommerce_webhook' | 'invoice_upload' | 'manual';
  services: ServiceSchedule[];
  calendarUrl?: string;
  createdAt: string;
}

export interface ApiKey {
  id: string;
  name: string;
  key: string;
  createdAt: string;
  lastUsedAt?: string;
  isActive: boolean;
}

export interface WebhookLog {
  id: string;
  type: 'INBOUND' | 'OUTBOUND';
  channel: string;
  direction: 'IN' | 'OUT';
  payload: Record<string, unknown>;
  status: number;
  timestamp: string;
  summary: string;
}

export interface OutboundWebhookConfig {
  id: string;
  targetUrl: string;
  name: string;
  secret?: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
}

export interface ParsedWarrantyResult {
  productName: string;
  brand: string;
  model?: string;
  serialNumber?: string;
  category: ProductCategory;
  purchaseDate: string;
  purchasePrice?: string;
  retailer?: string;
  warrantyPeriodMonths: number;
  warrantyExpiryDate: string;
  warrantyType: WarrantyType;
  coverageSummary: string;
  supportContact?: string;
  services: Array<{
    serviceName: string;
    dueDate: string;
    notes: string;
  }>;
  autoReplyMessage: string;
}

export interface ClaimAdvocateResponse {
  isCovered: 'YES' | 'PROBABLE' | 'NO' | 'CONDITIONAL';
  confidenceScore: number;
  explanation: string;
  suggestedSteps: string[];
  claimLetterDraft: string;
  disputeAdvice: string;
}
