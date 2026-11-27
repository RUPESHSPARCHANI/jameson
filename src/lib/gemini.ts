import { GoogleGenAI } from '@google/genai';
import { ParsedWarrantyResult, ClaimAdvocateResponse, ProductCategory, WarrantyType } from './types';

// Initialize Gemini client if API key is present
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

/**
 * Parses raw natural language messages (WhatsApp, Instagram, Telegram, Invoice text)
 * into a structured Warranty & Service record.
 */
export async function parseUnstructuredWarrantyMessage(
  text: string,
  channel: string = 'whatsapp'
): Promise<ParsedWarrantyResult> {
  const currentDate = new Date().toISOString().split('T')[0];

  const systemInstruction = `
You are the WarrantIQ AI agent, an expert in consumer products, warranties, electronics, appliances, and service schedules.
Analyze this message or invoice from a user (received via ${channel}) and extract product warranty and maintenance schedule details.
Today's date is: ${currentDate}.

Return ONLY valid JSON matching this exact structure:
{
  "productName": "string (e.g. Sony Bravia 55\\" 4K OLED TV)",
  "brand": "string (e.g. Sony)",
  "model": "string (e.g. XR-55A80L) or undefined",
  "serialNumber": "string or undefined",
  "category": "Electronics | Home Appliance | Vehicle | Gadget | Software / License | Furniture | Other",
  "purchaseDate": "YYYY-MM-DD (estimate from today if 'today', 'yesterday' or not specified)",
  "purchasePrice": "string (e.g. ₹64,999 or $850) or undefined",
  "retailer": "string (e.g. Amazon, Croma, BestBuy) or undefined",
  "warrantyPeriodMonths": number (default to 12 if standard 1 year, 24 for 2 years, etc.),
  "warrantyExpiryDate": "YYYY-MM-DD (calculated by adding warrantyPeriodMonths to purchaseDate)",
  "warrantyType": "Standard Manufacturer | Extended / AppleCare | Comprehensive | Limited",
  "coverageSummary": "Brief bullet-like summary of what is covered (parts, labor, screen, etc.)",
  "supportContact": "Customer support phone or website if known",
  "services": [
    {
      "serviceName": "Service title (e.g. Free 6-Month Filter Service, 1st Free Inspection)",
      "dueDate": "YYYY-MM-DD (calculated intermediate maintenance date)",
      "notes": "Actionable service instructions or checklist"
    }
  ],
  "autoReplyMessage": "A friendly, ManyChat-style WhatsApp bot response confirming registration, mentioning expiry date, next maintenance visit, and helpful tips."
}
`;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: [
          {
            role: 'user',
            parts: [
              { text: systemInstruction },
              { text: `Incoming Message:\n"""\n${text}\n"""` }
            ]
          }
        ],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        }
      });

      const rawText = response.text || '';
      const parsed = JSON.parse(rawText);
      return sanitizeParsedResult(parsed, text, currentDate);
    } catch (err) {
      console.warn('Gemini API call failed or rate-limited, falling back to smart heuristic parser:', err);
    }
  }

  // Graceful heuristic fallback if API key is not yet set
  return heuristicParseWarrantyMessage(text, currentDate);
}

/**
 * Jameson AI — Warranty Claim & Dispute Advisor
 */
export async function askClaimAdvocate(params: {
  productName: string;
  brand: string;
  purchaseDate: string;
  warrantyExpiryDate: string;
  coverageSummary: string;
  issueDescription: string;
}): Promise<ClaimAdvocateResponse> {
  const { productName, brand, purchaseDate, warrantyExpiryDate, coverageSummary, issueDescription } = params;
  const today = new Date().toISOString().split('T')[0];
  const isCurrentlyExpired = new Date(warrantyExpiryDate) < new Date(today);

  const prompt = `
You are Jameson, the WarrantIQ AI dispute and consumer rights advisor — a specialized legal and warranty fine-print assistant.
Evaluate this user's warranty claim:

Product: ${productName} (Brand: ${brand})
Purchase Date: ${purchaseDate}
Warranty Expiry Date: ${warrantyExpiryDate} (Today: ${today}, Expired: ${isCurrentlyExpired})
Coverage Summary: ${coverageSummary}
Reported Issue: "${issueDescription}"

Task:
1. Determine if this issue is covered (isCovered: "YES" | "PROBABLE" | "NO" | "CONDITIONAL").
2. Confidence score (0 to 100).
3. Plain-English explanation of coverage rights and manufacturer liability clauses.
4. Step-by-step checklist for the user to maximize claim approval.
5. Draft a formal, professional Warranty Claim Letter / Email to the manufacturer customer service citing serial number placeholders, purchase date, and consumer protection fairness.
6. Proactive advice if rejected (escalation to consumer forum, known recall programs, executive escalation).

Return ONLY valid JSON:
{
  "isCovered": "YES" | "PROBABLE" | "NO" | "CONDITIONAL",
  "confidenceScore": number,
  "explanation": "string",
  "suggestedSteps": ["step 1", "step 2", "step 3"],
  "claimLetterDraft": "string",
  "disputeAdvice": "string"
}
`;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        }
      });
      const parsed = JSON.parse(response.text || '{}');
      return parsed as ClaimAdvocateResponse;
    } catch (err) {
      console.warn('Gemini Claim Advocate call failed, using heuristic advisor:', err);
    }
  }

  // Heuristic Claim Advocate Fallback
  return {
    isCovered: isCurrentlyExpired ? 'NO' : 'PROBABLE',
    confidenceScore: isCurrentlyExpired ? 85 : 90,
    explanation: isCurrentlyExpired
      ? `The standard warranty for ${productName} expired on ${warrantyExpiryDate}. However, if this is a known manufacturing defect or hardware recall, manufacturer out-of-warranty goodwill repair may apply.`
      : `Based on standard ${brand} manufacturer warranty terms, hardware failures and internal component faults not resulting from physical impact or water damage are fully covered.`,
    suggestedSteps: [
      'Locate original invoice / receipt or store bill.',
      'Take clear high-resolution photos and a 10-second video of the symptom/defect.',
      'Back up all personal data if applicable before handing device to technician.',
      `Contact authorized ${brand} service center or send the drafted claim notice below.`
    ],
    claimLetterDraft: `Subject: Formal Warranty Claim Request - ${productName} [Defect Notice]

Dear ${brand} Customer Support & Service Team,

I am writing to formally request warranty service and repair for my ${productName}, purchased on ${purchaseDate} (Active Warranty Valid Until: ${warrantyExpiryDate}).

Issue Description:
${issueDescription}

The product has been maintained under normal operating conditions in full compliance with user manual guidelines, with no physical, unauthorized tampering, or liquid damage. Under the terms of the manufacturer warranty and consumer protection regulations, I request an inspection and repair/replacement without cost.

Please provide a Service Authorization Ticket and dispatch instructions at your earliest convenience.

Kind regards,
Rupesh Parchani
Customer Contact: +91 98765 43210
City: Bangalore, India`,
    disputeAdvice: isCurrentlyExpired
      ? 'If denied due to expiry, ask for a paid diagnostic assessment quote or inquire about loyalty discount repair tier.'
      : 'If technician claims user damage without proof, request an itemized engineer inspection report in writing and escalate to the Brand Grievance Officer.'
  };
}

// Helper to sanitize JSON
function sanitizeParsedResult(data: Record<string, unknown>, rawText: string, today: string): ParsedWarrantyResult {
  const purchaseDate = (typeof data.purchaseDate === 'string' && data.purchaseDate) || today;
  const warrantyPeriodMonths = typeof data.warrantyPeriodMonths === 'number' ? data.warrantyPeriodMonths : 12;
  
  let warrantyExpiryDate = typeof data.warrantyExpiryDate === 'string' ? data.warrantyExpiryDate : '';
  if (!warrantyExpiryDate) {
    const pDate = new Date(purchaseDate);
    pDate.setMonth(pDate.getMonth() + warrantyPeriodMonths);
    warrantyExpiryDate = pDate.toISOString().split('T')[0];
  }

  return {
    productName: (data.productName as string) || 'Registered Appliance / Device',
    brand: (data.brand as string) || 'Generic',
    model: (data.model as string) || undefined,
    serialNumber: (data.serialNumber as string) || undefined,
    category: (data.category as ProductCategory) || 'Electronics',
    purchaseDate,
    purchasePrice: (data.purchasePrice as string) || undefined,
    retailer: (data.retailer as string) || undefined,
    warrantyPeriodMonths,
    warrantyExpiryDate,
    warrantyType: (data.warrantyType as WarrantyType) || 'Standard Manufacturer',
    coverageSummary: (data.coverageSummary as string) || 'Comprehensive hardware and manufacturing defects covered under manufacturer guidelines.',
    supportContact: (data.supportContact as string) || 'support@manufacturer.com',
    services: Array.isArray(data.services) && data.services.length > 0 ? (data.services as any) : [
      {
        serviceName: 'Recommended 6-Month Preventive Checkup',
        dueDate: calculateOffsetDate(purchaseDate, 6),
        notes: 'Routine diagnostic and cleaning to preserve peak efficiency and avoid voiding warranty.'
      }
    ],
    autoReplyMessage: (data.autoReplyMessage as string) || `✅ Registered ${(data.productName as string) || 'product'}! Warranty protected until ${warrantyExpiryDate}.`
  };
}

// Fallback regex / heuristic extractor
function heuristicParseWarrantyMessage(text: string, today: string): ParsedWarrantyResult {
  const lower = text.toLowerCase();
  let category: ProductCategory = 'Electronics';
  if (/ac|fridge|refrigerator|washing machine|microwave|oven|purifier|fan/i.test(lower)) {
    category = 'Home Appliance';
  } else if (/car|bike|scooter|motor|ev|hyundai|tata|honda/i.test(lower)) {
    category = 'Vehicle';
  } else if (/headphone|earbud|watch|mouse|keyboard|charger/i.test(lower)) {
    category = 'Gadget';
  }

  // Detect brand
  let brand = 'Electronic';
  const brands = ['Samsung', 'Apple', 'Sony', 'Dell', 'LG', 'HP', 'Asus', 'Lenovo', 'OnePlus', 'Bose', 'Whirlpool', 'Hyundai'];
  for (const b of brands) {
    if (new RegExp(b, 'i').test(text)) {
      brand = b;
      break;
    }
  }

  // Detect product name
  let productName = `${brand} Device`;
  const firstSentence = text.split(/[.\n]/)[0];
  if (firstSentence && firstSentence.length > 5 && firstSentence.length < 50) {
    productName = firstSentence.replace(/hey|hi|hello|just bought|bought|here is my|i purchased/gi, '').trim();
  }

  // Detect warranty months
  let months = 12;
  const matchMonths = text.match(/(\d+)\s*(?:-| )*(?:year|yr)s?/i);
  if (matchMonths && matchMonths[1]) {
    months = parseInt(matchMonths[1], 10) * 12;
  } else {
    const matchDirectMonths = text.match(/(\d+)\s*months?/i);
    if (matchDirectMonths && matchDirectMonths[1]) {
      months = parseInt(matchDirectMonths[1], 10);
    }
  }

  const pDate = new Date(today);
  pDate.setMonth(pDate.getMonth() + months);
  const expiryDate = pDate.toISOString().split('T')[0];
  const serviceDate = calculateOffsetDate(today, 6);

  return {
    productName: productName.charAt(0).toUpperCase() + productName.slice(1),
    brand,
    category,
    purchaseDate: today,
    warrantyPeriodMonths: months,
    warrantyExpiryDate: expiryDate,
    warrantyType: months > 12 ? 'Extended / AppleCare' : 'Standard Manufacturer',
    coverageSummary: 'Covers internal electrical faults, motor/processor defects, and factory flaws.',
    supportContact: `support@${brand.toLowerCase().replace(/\s+/g, '')}.com`,
    services: [
      {
        serviceName: `${brand} 6-Month Free Inspection & Maintenance`,
        dueDate: serviceDate,
        notes: 'Check performance parameters, electrical seals, and firmware calibration.'
      }
    ],
    autoReplyMessage: `🎉 Great news! I've registered your ${productName}. Your ${months / 12}-year warranty is locked in until ${expiryDate}. First scheduled service due on ${serviceDate}.`
  };
}

function calculateOffsetDate(baseDateStr: string, monthsOffset: number): string {
  const d = new Date(baseDateStr);
  d.setMonth(d.getMonth() + monthsOffset);
  return d.toISOString().split('T')[0];
}
