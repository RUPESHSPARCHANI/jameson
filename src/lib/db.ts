import { WarrantyItem, ServiceSchedule, ApiKey, WebhookLog, OutboundWebhookConfig } from './types';
import { generateGoogleCalendarUrl } from './calendar';

// Initial realistic seed items for demo and faculty evaluation
const INITIAL_WARRANTIES: WarrantyItem[] = [
  {
    id: 'wnt-macbook-pro',
    productName: 'Apple MacBook Pro 16" (M3 Max, 36GB)',
    brand: 'Apple',
    model: 'A2991',
    serialNumber: 'C02G90JPMD6R',
    category: 'Electronics',
    purchaseDate: '2026-03-15',
    purchasePrice: '₹2,49,900',
    retailer: 'Apple Store BKC',
    warrantyPeriodMonths: 24,
    warrantyExpiryDate: '2028-03-15',
    warrantyType: 'Extended / AppleCare',
    status: 'ACTIVE',
    coverageSummary: 'AppleCare+ includes unlimited incidents of accidental damage protection, battery replacement if <80% health, and 24/7 priority tech support.',
    supportContact: '1800-425-4664 / getsupport.apple.com',
    sourceChannel: 'ecommerce_webhook',
    calendarUrl: generateGoogleCalendarUrl({
      title: 'AppleCare+ Expiry: Apple MacBook Pro 16"',
      details: 'Check battery health and overall hardware condition before AppleCare+ coverage ends.',
      dateStr: '2028-03-15'
    }),
    services: [
      {
        id: 'srv-mac-1',
        warrantyId: 'wnt-macbook-pro',
        serviceName: 'Annual Battery & Thermal Inspection',
        dueDate: '2027-03-15',
        status: 'PENDING',
        notes: 'Book complimentary Apple Store Genius Bar appointment for fan cleaning and battery diagnostic.',
        calendarUrl: generateGoogleCalendarUrl({
          title: 'MacBook Pro Genius Bar Annual Diagnostic',
          details: 'Complimentary hardware inspection under AppleCare.',
          dateStr: '2027-03-15'
        })
      }
    ],
    createdAt: '2026-03-15T10:30:00Z'
  },
  {
    id: 'wnt-samsung-tv',
    productName: 'Samsung 55" Neo QLED 4K Smart TV',
    brand: 'Samsung',
    model: 'QN55QN85C',
    serialNumber: '08343CWR800192',
    category: 'Electronics',
    purchaseDate: '2025-12-10',
    purchasePrice: '₹94,990',
    retailer: 'Reliance Digital',
    warrantyPeriodMonths: 12,
    warrantyExpiryDate: '2026-12-10', // Expiring in ~13 days relative to Nov 2026!
    warrantyType: 'Comprehensive',
    status: 'EXPIRING_SOON',
    coverageSummary: '1-year comprehensive standard warranty on all electronic panels, power supply board, and remote controller.',
    supportContact: '1800-407-267864 / samsung.com/in/support',
    sourceChannel: 'whatsapp',
    calendarUrl: generateGoogleCalendarUrl({
      title: '⚠️ Warranty Expiry Alert: Samsung 55" Neo QLED TV',
      details: 'Comprehensive 1-year warranty is ending! Inspect panel for dead pixels or backlight bleed before warranty lapses.',
      dateStr: '2026-12-10'
    }),
    services: [
      {
        id: 'srv-sam-1',
        warrantyId: 'wnt-samsung-tv',
        serviceName: 'Final Warranty Panel Diagnostic Check',
        dueDate: '2026-12-05',
        status: 'PENDING',
        notes: 'Run screen test pattern to verify no panel burn-in or horizontal lines before warranty window closes.',
        calendarUrl: generateGoogleCalendarUrl({
          title: 'Run TV Panel Diagnostic Before Warranty Expiry',
          details: 'Test all HDMI ports and screen pixels.',
          dateStr: '2026-12-05'
        })
      }
    ],
    createdAt: '2025-12-10T14:15:00Z'
  },
  {
    id: 'wnt-lg-fridge',
    productName: 'LG 343L Smart Inverter Frost-Free Refrigerator',
    brand: 'LG',
    model: 'GL-T382VPZX',
    serialNumber: '908KRPX00492',
    category: 'Home Appliance',
    purchaseDate: '2026-06-01',
    purchasePrice: '₹38,500',
    retailer: 'Croma Retail',
    warrantyPeriodMonths: 120, // 10 years compressor, 1 yr comprehensive
    warrantyExpiryDate: '2036-06-01',
    warrantyType: 'Comprehensive',
    status: 'ACTIVE',
    coverageSummary: '1-year comprehensive on refrigerator unit + 10-year Smart Inverter compressor replacement warranty.',
    supportContact: '1800-315-9999 / lg.com/in/support',
    sourceChannel: 'whatsapp',
    calendarUrl: generateGoogleCalendarUrl({
      title: 'LG Refrigerator Compressor Warranty Expiry',
      details: '10-Year compressor protection ends.',
      dateStr: '2036-06-01'
    }),
    services: [
      {
        id: 'srv-lg-1',
        warrantyId: 'wnt-lg-fridge',
        serviceName: '6-Month Condenser Coil Cleaning & Door Gasket Inspection',
        dueDate: '2026-12-01', // Due in a few days!
        status: 'PENDING',
        notes: 'Clean dust from rear compressor coil to maintain 5-star power efficiency and prevent voiding compressor warranty.',
        calendarUrl: generateGoogleCalendarUrl({
          title: 'LG Fridge Free Routine Service',
          details: 'Routine gasket seal check & condenser cleaning.',
          dateStr: '2026-12-01'
        })
      }
    ],
    createdAt: '2026-06-01T09:00:00Z'
  },
  {
    id: 'wnt-sony-headphones',
    productName: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones',
    brand: 'Sony',
    model: 'WH-1000XM5/BM',
    serialNumber: 'S01-5928341-H',
    category: 'Gadget',
    purchaseDate: '2026-08-20',
    purchasePrice: '₹26,990',
    retailer: 'Amazon.in',
    warrantyPeriodMonths: 12,
    warrantyExpiryDate: '2027-08-20',
    warrantyType: 'Standard Manufacturer',
    status: 'ACTIVE',
    coverageSummary: '1-Year Limited warranty covering driver units, active noise cancelling circuitry, and Bluetooth chipset.',
    supportContact: '1800-103-7799 / sony.co.in',
    sourceChannel: 'ecommerce_webhook',
    calendarUrl: generateGoogleCalendarUrl({
      title: 'Sony WH-1000XM5 Warranty Expiry',
      details: 'Check hinge integrity and ANC mic quality.',
      dateStr: '2027-08-20'
    }),
    services: [],
    createdAt: '2026-08-20T11:22:00Z'
  }
];

const INITIAL_API_KEYS: ApiKey[] = [
  {
    id: 'key-default-eval',
    name: 'College CIA-P Evaluation Client',
    key: 'wnt_live_eval_student_rupesh_2026',
    createdAt: '2026-11-20T08:00:00Z',
    lastUsedAt: '2026-11-26T10:15:00Z',
    isActive: true
  },
  {
    id: 'key-whatsapp-connector',
    name: 'WhatsApp Business / ManyChat Connector',
    key: 'wnt_live_whatsapp_webhook_channel_key',
    createdAt: '2026-11-22T09:30:00Z',
    lastUsedAt: '2026-11-27T08:45:00Z',
    isActive: true
  }
];

const INITIAL_WEBHOOK_LOGS: WebhookLog[] = [
  {
    id: 'log-seed-1',
    type: 'INBOUND',
    channel: 'whatsapp',
    direction: 'IN',
    payload: {
      from: '+919876543210',
      text: 'Just bought Samsung 55 QLED TV from Reliance Digital today for 94990 with 1 yr warranty',
      timestamp: '2025-12-10T14:15:00Z'
    },
    status: 200,
    timestamp: '2025-12-10T14:15:02Z',
    summary: 'Auto-registered Samsung 55" Neo QLED TV from WhatsApp stream.'
  },
  {
    id: 'log-seed-2',
    type: 'OUTBOUND',
    channel: 'discord_webhook',
    direction: 'OUT',
    payload: {
      event: 'warranty.expiring_soon',
      productId: 'wnt-samsung-tv',
      productName: 'Samsung 55" Neo QLED 4K Smart TV',
      daysRemaining: 13
    },
    status: 200,
    timestamp: '2026-11-26T09:00:00Z',
    summary: 'Fired 14-day warranty expiration alert to notification webhook.'
  }
];

const INITIAL_OUTBOUND_CONFIGS: OutboundWebhookConfig[] = [
  {
    id: 'cfg-simulated-slack',
    name: 'Ecosystem Notification Dispatcher (Slack / Discord / Webhook)',
    targetUrl: 'https://webhook.site/demo-warrantiq-alerts',
    events: ['warranty.created', 'warranty.expiring_soon', 'service.due'],
    isActive: true,
    createdAt: '2026-11-20T08:00:00Z'
  }
];

// Global in-memory singleton state
declare global {
  var __warrantiq_store: {
    warranties: WarrantyItem[];
    apiKeys: ApiKey[];
    webhookLogs: WebhookLog[];
    outboundConfigs: OutboundWebhookConfig[];
  } | undefined;
}

if (!globalThis.__warrantiq_store) {
  globalThis.__warrantiq_store = {
    warranties: [...INITIAL_WARRANTIES],
    apiKeys: [...INITIAL_API_KEYS],
    webhookLogs: [...INITIAL_WEBHOOK_LOGS],
    outboundConfigs: [...INITIAL_OUTBOUND_CONFIGS]
  };
}

const store = globalThis.__warrantiq_store;

// Database Methods
export function getWarranties(): WarrantyItem[] {
  // Update statuses dynamically based on current date
  const now = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

  return store.warranties.map(item => {
    const expiry = new Date(item.warrantyExpiryDate);
    let status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' = 'ACTIVE';

    if (expiry < now) {
      status = 'EXPIRED';
    } else if (expiry <= thirtyDaysFromNow) {
      status = 'EXPIRING_SOON';
    }

    return { ...item, status };
  });
}

export function getWarrantyById(id: string): WarrantyItem | undefined {
  const all = getWarranties();
  return all.find(w => w.id === id);
}

export function addWarranty(item: WarrantyItem): WarrantyItem {
  store.warranties.unshift(item);
  return item;
}

export function updateWarranty(id: string, updates: Partial<WarrantyItem>): WarrantyItem | null {
  const index = store.warranties.findIndex(w => w.id === id);
  if (index === -1) return null;
  store.warranties[index] = { ...store.warranties[index], ...updates };
  return store.warranties[index];
}

export function deleteWarranty(id: string): boolean {
  const index = store.warranties.findIndex(w => w.id === id);
  if (index === -1) return false;
  store.warranties.splice(index, 1);
  return true;
}

export function getAllServices(): ServiceSchedule[] {
  const warranties = getWarranties();
  const services: ServiceSchedule[] = [];
  warranties.forEach(w => {
    if (w.services && Array.isArray(w.services)) {
      services.push(...w.services);
    }
  });
  return services.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
}

export function getApiKeys(): ApiKey[] {
  return store.apiKeys;
}

export function createApiKeyInDb(name: string): ApiKey {
  const randomSuffix = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
  const newKey: ApiKey = {
    id: `key-${Date.now()}`,
    name: name || 'External Integration Key',
    key: `wnt_live_${randomSuffix}`,
    createdAt: new Date().toISOString(),
    isActive: true
  };
  store.apiKeys.unshift(newKey);
  return newKey;
}

export function revokeApiKeyInDb(id: string): boolean {
  const key = store.apiKeys.find(k => k.id === id);
  if (!key) return false;
  key.isActive = false;
  return true;
}

export function validateApiKeyInDb(keyStr: string): ApiKey | null {
  const found = store.apiKeys.find(k => k.key === keyStr && k.isActive);
  if (found) {
    found.lastUsedAt = new Date().toISOString();
    return found;
  }
  return null;
}

export function getWebhookLogs(): WebhookLog[] {
  return store.webhookLogs;
}

export function addWebhookLog(log: Omit<WebhookLog, 'id'>): WebhookLog {
  const fullLog: WebhookLog = {
    ...log,
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
  };
  store.webhookLogs.unshift(fullLog);
  // Keep last 50 logs
  if (store.webhookLogs.length > 50) {
    store.webhookLogs.pop();
  }
  return fullLog;
}

export function getOutboundConfigs(): OutboundWebhookConfig[] {
  return store.outboundConfigs;
}

export function addOutboundConfig(config: Omit<OutboundWebhookConfig, 'id' | 'createdAt'>): OutboundWebhookConfig {
  const newCfg: OutboundWebhookConfig = {
    ...config,
    id: `cfg-${Date.now()}`,
    createdAt: new Date().toISOString()
  };
  store.outboundConfigs.unshift(newCfg);
  return newCfg;
}
