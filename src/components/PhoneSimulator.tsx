'use client';

import React, { useState } from 'react';
import { Send, Sparkles, Calendar, Download, CheckCircle2, Shield, Wrench, Smartphone, RefreshCw } from 'lucide-react';
import { WarrantyItem } from '@/lib/types';

interface Message {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  warrantyData?: WarrantyItem;
  calendarUrl?: string;
}

interface PhoneSimulatorProps {
  onWarrantyAdded: () => void;
  onOpenClaimAdvocate?: (item: WarrantyItem) => void;
}

const PRESET_PROMPTS = [
  {
    label: '💻 Asus ROG Gaming Laptop',
    text: 'Hey! I just bought an Asus ROG Strix G16 gaming laptop today for ₹1,24,990 from Reliance Digital. It has a 2-year manufacturer warranty. Bill number: ROG-88192.'
  },
  {
    label: '❄️ Voltas Inverter AC',
    text: 'Just completed installation for Voltas 1.5 Ton 5-Star Split Inverter AC. Purchase date is Nov 20, 2026. 1-year comprehensive warranty and 10-year compressor warranty. 2 free maintenance visits included.'
  },
  {
    label: '⌚ Apple Watch Ultra',
    text: 'Bought Apple Watch Ultra 2 from Apple Store today for ₹89,900 with AppleCare+ 2-year coverage. Serial number: W7902KL1.'
  },
  {
    label: '🚗 Hyundai Creta Service',
    text: 'Hyundai dealership message: Your Creta 2nd free service inspection is scheduled for Dec 15, 2026. Warranty valid up to 3 years or 100,000 km.'
  }
];

export function PhoneSimulator({ onWarrantyAdded, onOpenClaimAdvocate }: PhoneSimulatorProps) {
  const [channel, setChannel] = useState<'whatsapp' | 'instagram' | 'telegram'>('whatsapp');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'msg-welcome',
      sender: 'agent',
      text: '👋 Hi Rupesh! I am your WarrantIQ Autonomous Agent.\n\nSend me any casual purchase message, receipt text, or forward an invoice email. I will automatically extract your warranty terms, schedule maintenance visits, and sync directly to your Google Calendar!',
      timestamp: '10:00 AM'
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim() || isLoading) return;

    const userMsgId = `usr-${Date.now()}`;
    const userTimestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages(prev => [
      ...prev,
      {
        id: userMsgId,
        sender: 'user',
        text,
        timestamp: userTimestamp
      }
    ]);

    setInputText('');
    setIsLoading(true);

    try {
      // Send to Inbound Webhook endpoint
      const response = await fetch('/api/v1/webhooks/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'wnt_live_master_demo_key_2026'
        },
        body: JSON.stringify({
          text,
          channel,
          sender: 'Rupesh Parchani (+91 98765 43210)',
          source: 'Live Phone Simulator'
        })
      });

      const data = await response.json();

      if (data.success && data.data) {
        const { warranty, autoReply, googleCalendarUrl } = data.data;

        setMessages(prev => [
          ...prev,
          {
            id: `agent-${Date.now()}`,
            sender: 'agent',
            text: autoReply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            warrantyData: warranty,
            calendarUrl: googleCalendarUrl
          }
        ]);

        // Trigger refresh in parent vault
        onWarrantyAdded();
      } else {
        setMessages(prev => [
          ...prev,
          {
            id: `agent-${Date.now()}`,
            sender: 'agent',
            text: `⚠️ Error from WarrantIQ Agent: ${data.error || 'Failed to parse message.'}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      }
    } catch (err: unknown) {
      const e = err as Error;
      setMessages(prev => [
        ...prev,
        {
          id: `agent-${Date.now()}`,
          sender: 'agent',
          text: `⚠️ Network error: ${e.message}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadIcs = (warrantyId: string) => {
    window.open(`/api/v1/calendar/ics?warrantyId=${warrantyId}`, '_blank');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start py-6">
      {/* Left Column: Context & Presets */}
      <div className="lg:col-span-5 space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <Smartphone className="w-3.5 h-3.5" /> ManyChat-Style Ingestion
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Zero-Friction Inbound Simulator</h2>
          <p className="text-slate-400 text-sm mt-2 leading-relaxed">
            In reality, users don't open apps to type dates. They buy something and get a message or receipt. 
            Test how the <strong>Gemini 2.0 Flash Agent</strong> intercepts natural language, infers fine-print warranty terms, calculates service deadlines, and triggers calendar sync.
          </p>
        </div>

        {/* Channel Switcher */}
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
            Simulate Channel Webhook:
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setChannel('whatsapp')}
              className={`py-2 px-3 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 transition-all ${
                channel === 'whatsapp'
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span> WhatsApp
            </button>

            <button
              type="button"
              onClick={() => setChannel('instagram')}
              className={`py-2 px-3 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 transition-all ${
                channel === 'instagram'
                  ? 'bg-pink-600/20 border-pink-500 text-pink-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-pink-500"></span> Instagram DM
            </button>

            <button
              type="button"
              onClick={() => setChannel('telegram')}
              className={`py-2 px-3 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 transition-all ${
                channel === 'telegram'
                  ? 'bg-sky-600/20 border-sky-500 text-sky-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-sky-500"></span> Telegram Bot
            </button>
          </div>
        </div>

        {/* 1-Click Preset Prompts for Faculty Evaluation */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              One-Click Evaluation Prompts:
            </span>
            <span className="text-[11px] text-cyan-400 font-medium">Click any to test</span>
          </div>

          <div className="space-y-2">
            {PRESET_PROMPTS.map((preset, index) => (
              <button
                key={index}
                onClick={() => handleSendMessage(preset.text)}
                disabled={isLoading}
                className="w-full text-left p-3 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-slate-700 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white group-hover:text-cyan-300 transition-colors">
                    {preset.label}
                  </span>
                  <Sparkles className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 transition-colors" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {preset.text}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Smartphone Mockup */}
      <div className="lg:col-span-7 flex justify-center">
        <div className="w-full max-w-[420px] rounded-[42px] p-3 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 shadow-2xl shadow-black/80 border-4 border-slate-700/60 relative">
          {/* Outer Phone Shell */}
          <div className="w-full rounded-[34px] bg-slate-950 overflow-hidden border border-slate-800 flex flex-col h-[680px]">
            {/* Phone Top Notch / Island */}
            <div className="bg-slate-950 px-6 pt-2 pb-1 flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-900">
              <span className="font-semibold text-white">9:41</span>
              <div className="w-20 h-4 bg-black rounded-full mx-auto"></div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <span>5G</span>
                <span className="text-emerald-400 font-bold">100%</span>
              </div>
            </div>

            {/* App Header (WhatsApp / Instagram / Telegram) */}
            <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center font-bold text-white shadow-md">
                    <Shield className="w-5 h-5 text-white" />
                  </div>
                  <span className="w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-950 absolute bottom-0 right-0"></span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-sm text-white">WarrantIQ Agent</h3>
                    <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400/20" />
                  </div>
                  <p className="text-[11px] text-emerald-400 font-medium">Gemini 2.0 Flash • Connected</p>
                </div>
              </div>

              <button
                onClick={() => setMessages([messages[0]])}
                title="Reset conversation"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900/60 text-xs">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-md leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-none'
                        : 'bg-slate-800/90 text-slate-100 rounded-bl-none border border-slate-700/60'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {/* Rich Warranty Action Card embedded inside Agent message */}
                    {msg.warrantyData && (
                      <div className="mt-3 pt-3 border-t border-slate-700/60 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white text-xs flex items-center gap-1">
                            <Shield className="w-3.5 h-3.5 text-cyan-400" />
                            {msg.warrantyData.productName}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            {msg.warrantyData.warrantyType}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Warranty Expiry:</span>
                            <span className="font-bold text-amber-300">{msg.warrantyData.warrantyExpiryDate}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Coverage Duration:</span>
                            <span className="font-medium text-white">{msg.warrantyData.warrantyPeriodMonths} Months</span>
                          </div>
                        </div>

                        {/* Services List Preview */}
                        {msg.warrantyData.services && msg.warrantyData.services.length > 0 && (
                          <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800 space-y-1">
                            <div className="flex items-center gap-1 text-[10px] font-semibold text-indigo-300">
                              <Wrench className="w-3 h-3 text-indigo-400" /> Scheduled Maintenance:
                            </div>
                            {msg.warrantyData.services.map(srv => (
                              <div key={srv.id} className="text-[10px] text-slate-300 flex items-center justify-between">
                                <span>• {srv.serviceName}</span>
                                <span className="text-indigo-400 font-semibold">{srv.dueDate}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Action Buttons: 1-Click Calendar Sync */}
                        <div className="flex flex-col gap-1.5 pt-1">
                          {msg.calendarUrl && (
                            <a
                              href={msg.calendarUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-[11px] flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              Add to Google Calendar
                            </a>
                          )}

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadIcs(msg.warrantyData!.id)}
                              className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-700 text-slate-300 text-[10px] font-medium border border-slate-700 flex items-center justify-center gap-1 transition-colors"
                            >
                              <Download className="w-3 h-3" /> Download .ics
                            </button>

                            {onOpenClaimAdvocate && (
                              <button
                                type="button"
                                onClick={() => onOpenClaimAdvocate(msg.warrantyData!)}
                                className="py-1.5 px-2 rounded-lg bg-purple-900/60 hover:bg-purple-800 text-purple-200 text-[10px] font-medium border border-purple-700/60 flex items-center justify-center gap-1 transition-colors"
                              >
                                <Sparkles className="w-3 h-3 text-purple-400" /> Claim Advocate
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <span className="text-[9px] text-slate-400 mt-1 block text-right">
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-slate-400 bg-slate-900/90 border border-slate-800 px-3 py-2 rounded-2xl w-fit">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                  <span className="text-xs">Gemini 2.0 Agent analyzing message...</span>
                </div>
              )}
            </div>

            {/* Chat Input Bar */}
            <div className="p-3 bg-slate-900 border-t border-slate-800">
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  placeholder="Type purchase message or paste bill text..."
                  disabled={isLoading}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-full px-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={isLoading || !inputText.trim()}
                  className="w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white flex items-center justify-center transition-colors shadow-md"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
