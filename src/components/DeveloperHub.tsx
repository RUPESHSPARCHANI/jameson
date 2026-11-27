'use client';

import React, { useState, useEffect } from 'react';
import { Terminal, Send, CheckCircle2, AlertCircle, Copy, Check, Radio, Clock, RefreshCw } from 'lucide-react';
import { WebhookLog, OutboundWebhookConfig } from '@/lib/types';

export function DeveloperHub() {
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [configs, setConfigs] = useState<OutboundWebhookConfig[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<'warranty.created' | 'warranty.expiring_soon' | 'service.due'>('warranty.expiring_soon');
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<any>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const inboundUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/api/v1/webhooks/ingest`
    : 'https://warrantiq.vercel.app/api/v1/webhooks/ingest';

  const fetchWebhooks = async () => {
    try {
      const res = await fetch('/api/v1/webhooks/dispatch', {
        headers: { 'x-api-key': 'wnt_live_master_demo_key_2026' }
      });
      const data = await res.json();
      if (data.success && data.data) {
        setLogs(data.data.logs || []);
        setConfigs(data.data.configs || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchWebhooks();
  }, []);

  const handleTestDispatch = async () => {
    setIsDispatching(true);
    setDispatchResult(null);

    try {
      const res = await fetch('/api/v1/webhooks/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'wnt_live_master_demo_key_2026'
        },
        body: JSON.stringify({
          event: selectedEvent,
          data: {
            alertType: selectedEvent,
            productName: 'Samsung 55" Neo QLED 4K Smart TV',
            daysRemaining: 13,
            warrantyExpiryDate: '2026-12-10',
            urgency: 'HIGH',
            recommendedAction: 'Schedule free authorized technician panel check before warranty expiration.',
            calendarSyncUrl: 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Warranty+Expiry'
          }
        })
      });

      const json = await res.json();
      setDispatchResult(json);
      fetchWebhooks();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDispatching(false);
    }
  };

  const copyInboundUrl = () => {
    navigator.clipboard.writeText(inboundUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="space-y-8 py-6">
      {/* Title */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-950/60 border border-indigo-500/30 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Terminal className="w-3.5 h-3.5" /> Requirement #5: 2-Way Webhooks
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Webhook Engine & Live Dispatcher</h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">
          Receive incoming events from WhatsApp / E-Commerce, and trigger outbound webhook notifications to external systems.
        </p>
      </div>

      {/* Grid: Inbound & Outbound Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Inbound Webhook Endpoint */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span> Inbound Ingestion Webhook
            </h3>
            <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full">
              POST Endpoint
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Point your WhatsApp Twilio webhook, ManyChat bot, or Shopify order notification to this URL with your <code>x-api-key</code>:
          </p>

          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-cyan-300">
            <span className="truncate flex-1">{inboundUrl}</span>
            <button
              onClick={copyInboundUrl}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white transition-colors"
              title="Copy URL"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
            <span className="font-semibold text-slate-300 block text-[11px]">cURL Ingestion Example:</span>
            <pre className="text-[11px] text-slate-400 overflow-x-auto font-mono p-2 bg-slate-900 rounded-lg">
{`curl -X POST "${inboundUrl}" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: wnt_live_master_demo_key_2026" \\
  -d '{"text": "Bought Sony WH-1000XM5 today for 26990 with 1 yr warranty", "channel": "whatsapp"}'`}
            </pre>
          </div>
        </div>

        {/* Card 2: Outbound Webhook Test Dispatcher */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 animate-pulse"></span> Outbound Webhook Simulator
            </h3>
            <span className="text-[10px] uppercase font-bold text-indigo-400 bg-indigo-950/60 border border-indigo-800/40 px-2 py-0.5 rounded-full">
              Live Dispatch
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Test firing real-time webhook payloads to registered subscriber endpoints (e.g. 14-day warranty expiration alert or scheduled maintenance):
          </p>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 block">Select Webhook Event to Fire:</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSelectedEvent('warranty.expiring_soon')}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-all ${
                  selectedEvent === 'warranty.expiring_soon'
                    ? 'bg-amber-600/20 border-amber-500 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ⚠️ Expiring Soon
              </button>
              <button
                type="button"
                onClick={() => setSelectedEvent('service.due')}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-all ${
                  selectedEvent === 'service.due'
                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                🔧 Service Due
              </button>
              <button
                type="button"
                onClick={() => setSelectedEvent('warranty.created')}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-all ${
                  selectedEvent === 'warranty.created'
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ✅ Created
              </button>
            </div>
          </div>

          <button
            onClick={handleTestDispatch}
            disabled={isDispatching}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isDispatching ? 'Dispatching Webhook...' : `Dispatch "${selectedEvent}" Event`}</span>
          </button>

          {dispatchResult && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Webhook Dispatched (Status 200 OK)
              </div>
              <p className="text-slate-400 text-[11px]">{dispatchResult.message}</p>
            </div>
          )}
        </div>
      </div>

      {/* Live Webhook Event Audit Log Stream */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400 animate-pulse" />
            <h3 className="font-bold text-white text-sm">Live Webhook Event Stream</h3>
          </div>
          <button
            onClick={fetchWebhooks}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Refresh stream"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Channel / Target</th>
                <th className="py-2.5 px-3">Summary</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {logs.map(log => (
                <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full font-semibold text-[9px] ${
                      log.type === 'INBOUND'
                        ? 'bg-emerald-950/70 border border-emerald-800/40 text-emerald-400'
                        : 'bg-indigo-950/70 border border-indigo-800/40 text-indigo-300'
                    }`}>
                      {log.type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-white font-medium">{log.channel}</td>
                  <td className="py-2.5 px-3 text-slate-300 font-sans">{log.summary}</td>
                  <td className="py-2.5 px-3">
                    <span className={`font-bold ${log.status >= 200 && log.status < 300 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {log.status} {log.status === 201 ? 'CREATED' : log.status === 200 ? 'OK' : 'ERR'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 text-right">{new Date(log.timestamp).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
