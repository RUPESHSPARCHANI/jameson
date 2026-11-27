# 🛡️ WarrantIQ AI — Autonomous Warranty & Service Ingestion Engine
**Topic:** Product Warranty and Service Reminder System  
**Subject:** Gen AI Applications (BTIN337) — Continuous Internal Assessment Practical (CIA-P)  
**Student:** Rupesh Parchani  
**Hosting & Deployment:** Vercel Ready (Next.js 16 App Router)  
**AI Model:** Google Gemini 2.0 Flash (`@google/genai`)  

---

## 🚀 Live Demo & Concept
**WarrantIQ AI** is an event-driven AI agent inspired by ManyChat and modern automation workflows. Instead of forcing users to fill tedious manual forms or dig up old paper receipts, the system connects directly to incoming communication channels (WhatsApp, Telegram, Instagram DMs, and E-commerce order webhooks). 

When a user sends a casual text like:
> *"Hey! I just bought an Asus ROG Strix gaming laptop today for ₹1,24,990 from Reliance Digital. It has a 2-year warranty. Bill no: ROG-88192."*

The **Gemini 2.0 Flash Agent**:
1. Intercepts the message via the Inbound Webhook (`/api/v1/webhooks/ingest`).
2. Extracts product name, brand, purchase date, warranty duration, and expiry date.
3. Calculates proactive maintenance intervals (e.g. 6-month thermal paste & diagnostic).
4. Generates a **1-Click "Add to Google Calendar"** sync link and downloadable `.ics` file.
5. Auto-replies with a ManyChat-style bot confirmation.
6. Dispatches outbound webhook events (`warranty.created`, `warranty.expiring_soon`).

---

## 🎯 7 Mandatory CIA-P Requirements Checklist

| # | College Requirement | How WarrantIQ AI Fulfills It |
|---|---|---|
| **1** | **Application Development** | Complete web application for managing warranties, upcoming maintenance, and AI dispute claim letters. |
| **2** | **Deployment on Vercel** | Built with Next.js 16 (App Router) + Tailwind CSS, 100% optimized for zero-config Vercel deployment. |
| **3** | **API Integration (Direct Gemini API)** | Native integration with Google Gemini 2.0 Flash (`@google/genai`) for entity extraction, fine-print analysis, and chat triage. |
| **4** | **API Export Methods** | Fully functional REST APIs: `GET /api/v1/warranties`, `POST /api/v1/warranties`, `GET /api/v1/warranties/{id}`, `POST /api/v1/claim-advocate`. |
| **5** | **Webhooks** | **2-Way Webhooks:** Inbound webhook (`/api/v1/webhooks/ingest`) + Outbound webhook dispatcher (`/api/v1/webhooks/dispatch`) with standard JSON payloads & HTTP status codes. |
| **6** | **API Key Authentication** | Structured `x-api-key` header verification for all external API endpoints, with in-app key generation and revocation. |
| **7** | **Documentation** | Built-in interactive API Documentation page detailing endpoints, cURL requests, and request/response JSON schemas. |

---

## 🛠️ Tech Stack
* **Framework:** Next.js 16 (App Router, TypeScript)
* **Styling:** Tailwind CSS 4, Lucide Icons
* **Generative AI:** Google Gemini 2.0 Flash (`@google/genai`)
* **Calendar Sync:** Google Calendar Template API + RFC 5545 iCalendar (`.ics`) engine
* **Authentication:** API Key Guard (`x-api-key` header)

---

## 💻 Local Setup & Development

### 1. Clone the repository
```bash
git clone https://github.com/kamathn-blr/GenAI-CIAP-2025Batch.git
cd "gen ai project"
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create `.env.local` based on `.env.example`:
```env
# Google Gemini API Key (Get a free key at https://aistudio.google.com/)
GEMINI_API_KEY=your_gemini_api_key_here

# Master API Key for External API calls
MASTER_API_KEY=wnt_live_master_demo_key_2026

# Host URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🌐 Deploy to Vercel in 1 Click
1. Push this repository to GitHub.
2. Go to [Vercel](https://vercel.com) and click **"Add New Project"**.
3. Import your repository.
4. Add the environment variable:
   - `GEMINI_API_KEY`: *(Your Google AI Studio Gemini key)*
   - `MASTER_API_KEY`: `wnt_live_master_demo_key_2026`
5. Click **Deploy**. Your application will be live at `https://warrantiq-ai.vercel.app`!

---

## 📖 Key API Endpoints & cURL Examples

### 1. Inbound Webhook (Message Ingestion)
```bash
curl -X POST "http://localhost:3000/api/v1/webhooks/ingest" \
  -H "Content-Type: application/json" \
  -H "x-api-key: wnt_live_master_demo_key_2026" \
  -d '{
    "text": "Bought LG 343L Refrigerator from Croma today for 38500 with 10 yr compressor warranty.",
    "channel": "whatsapp",
    "sender": "Rupesh Parchani"
  }'
```

### 2. Export / Query Warranties
```bash
curl -X GET "http://localhost:3000/api/v1/warranties?status=EXPIRING_SOON" \
  -H "x-api-key: wnt_live_master_demo_key_2026"
```

### 3. Claim Advocate AI (Dispute & Coverage Triage)
```bash
curl -X POST "http://localhost:3000/api/v1/claim-advocate" \
  -H "Content-Type: application/json" \
  -H "x-api-key: wnt_live_master_demo_key_2026" \
  -d '{
    "productName": "Samsung 55\" Neo QLED TV",
    "brand": "Samsung",
    "issueDescription": "Display screen has flickering horizontal lines after firmware update."
  }'
```

### 4. Trigger Outbound Webhook Alert
```bash
curl -X POST "http://localhost:3000/api/v1/webhooks/dispatch" \
  -H "Content-Type: application/json" \
  -H "x-api-key: wnt_live_master_demo_key_2026" \
  -d '{
    "event": "warranty.expiring_soon",
    "data": {
      "productName": "Samsung 55\" Neo QLED TV",
      "daysRemaining": 13
    }
  }'
```
