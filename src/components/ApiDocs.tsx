'use client';

import React, { useState } from 'react';
import { BookOpen, Copy, Check, Terminal, ExternalLink, ShieldCheck, Code2 } from 'lucide-react';

interface EndpointDoc {
  method: 'GET' | 'POST' | 'DELETE' | 'PATCH';
  path: string;
  title: string;
  description: string;
  requiresAuth: boolean;
  requestBody?: string;
  responseBody: string;
  curlExample: string;
}

const ENDPOINTS: EndpointDoc[] = [
  {
    method: 'POST',
    path: '/api/v1/webhooks/ingest',
    title: 'Inbound Webhook & Message Ingestion (Gemini 2.0 Agent)',
    description: 'Receives raw text or JSON payloads from WhatsApp, Telegram, Instagram, or e-commerce webhooks. Gemini 2.0 extracts warranty dates, schedules services, and generates 1-click Google Calendar links.',
    requiresAuth: true,
    requestBody: JSON.stringify({
      text: 'Just bought an Asus ROG Strix laptop today for ₹1,20,000, 2-year warranty, bill #ROG-9921.',
      channel: 'whatsapp',
      sender: 'Rupesh Parchani'
    }, null, 2),
    responseBody: JSON.stringify({
      success: true,
      statusCode: 201,
      message: 'Warranty and service reminders registered successfully by Gemini Agent.',
      data: {
        warranty: {
          id: 'wnt-1732684920',
          productName: 'Asus ROG Strix Laptop',
          brand: 'Asus',
          category: 'Electronics',
          purchaseDate: '2026-11-27',
          warrantyExpiryDate: '2028-11-27',
          status: 'ACTIVE',
          coverageSummary: 'Standard 2-year manufacturer warranty on motherboard, display, and components.',
          calendarUrl: 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Warranty+Expiry'
        },
        autoReply: '✅ Saved! Your Asus ROG Strix Laptop is protected until 2028-11-27.',
        googleCalendarUrl: 'https://calendar.google.com/calendar/render?...'
      }
    }, null, 2),
    curlExample: `curl -X POST "https://warrantiq.vercel.app/api/v1/webhooks/ingest" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: wnt_live_master_demo_key_2026" \\
  -d '{"text": "Bought Sony WH-1000XM5 today for 26990 with 1 yr warranty", "channel": "whatsapp"}'`
  },
  {
    method: 'GET',
    path: '/api/v1/warranties',
    title: 'List All Warranties (Export Method)',
    description: 'Retrieves all tracked products with current warranty lifecycle status, remaining days, and maintenance intervals.',
    requiresAuth: true,
    responseBody: JSON.stringify({
      success: true,
      statusCode: 200,
      count: 4,
      data: [
        {
          id: 'wnt-macbook-pro',
          productName: 'Apple MacBook Pro 16"',
          brand: 'Apple',
          status: 'ACTIVE',
          warrantyExpiryDate: '2028-03-15'
        }
      ]
    }, null, 2),
    curlExample: `curl -X GET "https://warrantiq.vercel.app/api/v1/warranties?status=EXPIRING_SOON" \\
  -H "x-api-key: wnt_live_master_demo_key_2026"`
  },
  {
    method: 'POST',
    path: '/api/v1/claim-advocate',
    title: 'Jameson AI: Claim & Dispute Drafter',
    description: 'Jameson evaluates hardware faults against product warranty terms and drafts a formal legal claim letter to customer support.',
    requiresAuth: true,
    requestBody: JSON.stringify({
      productName: 'Samsung 55" Neo QLED TV',
      brand: 'Samsung',
      purchaseDate: '2025-12-10',
      warrantyExpiryDate: '2026-12-10',
      issueDescription: 'Screen has horizontal colored flickering lines after firmware update.'
    }, null, 2),
    responseBody: JSON.stringify({
      success: true,
      statusCode: 200,
      data: {
        evaluation: {
          isCovered: 'PROBABLE',
          confidenceScore: 92,
          explanation: 'Panel failure not resulting from physical impact is fully covered under Section 3.2.',
          claimLetterDraft: 'Subject: Formal Warranty Claim Request - Samsung 55" Neo QLED TV...'
        }
      }
    }, null, 2),
    curlExample: `curl -X POST "https://warrantiq.vercel.app/api/v1/claim-advocate" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: wnt_live_master_demo_key_2026" \\
  -d '{"productName": "Sony TV", "issueDescription": "Display flickering"}'`
  },
  {
    method: 'POST',
    path: '/api/v1/webhooks/dispatch',
    title: 'Trigger Outbound Webhook Alert',
    description: 'Fires real-time webhook events (e.g. warranty.expiring_soon) to external endpoints following proper JSON payloads and HTTP status codes.',
    requiresAuth: true,
    requestBody: JSON.stringify({
      event: 'warranty.expiring_soon',
      data: {
        productName: 'Samsung TV',
        daysRemaining: 13
      }
    }, null, 2),
    responseBody: JSON.stringify({
      success: true,
      statusCode: 200,
      message: 'Outbound webhook "warranty.expiring_soon" dispatched to 1 configured targets.',
      dispatchResults: [
        { targetUrl: 'https://webhook.site/demo-alerts', status: 200, success: true }
      ]
    }, null, 2),
    curlExample: `curl -X POST "https://warrantiq.vercel.app/api/v1/webhooks/dispatch" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: wnt_live_master_demo_key_2026" \\
  -d '{"event": "warranty.expiring_soon"}'`
  },
  {
    method: 'GET',
    path: '/api/v1/calendar/ics',
    title: 'Download RFC 5545 iCalendar (.ics) File',
    description: 'Exports standard calendar event files directly downloadable for import into Apple Calendar, Google Calendar, or Outlook.',
    requiresAuth: false,
    responseBody: `BEGIN:VCALENDAR\nVERSION:2.0\nSUMMARY:🛡️ Warranty Expiry\nEND:VCALENDAR`,
    curlExample: `curl -X GET "https://warrantiq.vercel.app/api/v1/calendar/ics?warrantyId=wnt-samsung-tv" -o reminder.ics`
  }
];

export function ApiDocs() {
  const [selectedEndpoint, setSelectedEndpoint] = useState<EndpointDoc>(ENDPOINTS[0]);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const copyCurl = () => {
    navigator.clipboard.writeText(selectedEndpoint.curlExample);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  return (
    <div className="space-y-8 py-6">
      {/* Title */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <BookOpen className="w-3.5 h-3.5" /> Requirement #7: REST API Documentation
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Interactive Developer API Documentation</h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">
          Complete REST API specification, JSON schemas, authentication requirements, and testable curl commands.
        </p>
      </div>

      {/* Auth Banner */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
        <div className="text-xs">
          <span className="font-bold text-white block">Authentication Header</span>
          <p className="text-slate-400 mt-0.5">
            All secured endpoints require an API key passed via the <code className="text-cyan-300 font-mono">x-api-key</code> HTTP header or <code className="text-cyan-300 font-mono">Authorization: Bearer &lt;key&gt;</code>.
            Default master demo key: <code className="text-amber-400 font-mono">wnt_live_master_demo_key_2026</code>.
          </p>
        </div>
      </div>

      {/* Interactive Docs Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Endpoints Sidebar */}
        <div className="lg:col-span-4 space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block px-1">
            Available API Endpoints:
          </span>
          {ENDPOINTS.map((ep, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedEndpoint(ep)}
              className={`w-full text-left p-3 rounded-xl border transition-all ${
                selectedEndpoint.path === ep.path && selectedEndpoint.method === ep.method
                  ? 'bg-slate-800 border-cyan-500/50 shadow-md'
                  : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-850 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded font-mono ${
                  ep.method === 'POST' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50' :
                  ep.method === 'GET' ? 'bg-blue-950 text-blue-400 border border-blue-800/50' :
                  'bg-red-950 text-red-400 border border-red-800/50'
                }`}>
                  {ep.method}
                </span>
                <span className="font-mono text-xs text-white truncate">{ep.path}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{ep.title}</p>
            </button>
          ))}
        </div>

        {/* Selected Endpoint Details */}
        <div className="lg:col-span-8 p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-2 py-0.5 rounded font-mono ${
                selectedEndpoint.method === 'POST' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50' :
                selectedEndpoint.method === 'GET' ? 'bg-blue-950 text-blue-400 border border-blue-800/50' :
                'bg-red-950 text-red-400 border border-red-800/50'
              }`}>
                {selectedEndpoint.method}
              </span>
              <span className="font-mono text-sm font-bold text-white">{selectedEndpoint.path}</span>
            </div>
            <h3 className="font-bold text-lg text-white mt-1">{selectedEndpoint.title}</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{selectedEndpoint.description}</p>
          </div>

          {/* cURL Snippet */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" /> cURL Request Example:
              </span>
              <button
                onClick={copyCurl}
                className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 transition-colors"
              >
                {copiedCurl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCurl ? 'Copied' : 'Copy cURL'}</span>
              </button>
            </div>
            <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-300 font-mono text-xs overflow-x-auto border border-slate-800/80">
              {selectedEndpoint.curlExample}
            </pre>
          </div>

          {/* Request Body (if applicable) */}
          {selectedEndpoint.requestBody && (
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
                Request JSON Payload:
              </span>
              <pre className="p-3.5 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs overflow-x-auto border border-slate-800/80 max-h-48">
                {selectedEndpoint.requestBody}
              </pre>
            </div>
          )}

          {/* Response Body */}
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
              Response (HTTP Status 200 / 201 JSON):
            </span>
            <pre className="p-3.5 rounded-xl bg-slate-950 text-cyan-300 font-mono text-xs overflow-x-auto border border-slate-800/80 max-h-60">
              {selectedEndpoint.responseBody}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
