'use client';

import React, { useState, useEffect } from 'react';
import { Key, Plus, Trash2, Copy, Check, ShieldCheck, AlertCircle } from 'lucide-react';
import { ApiKey } from '@/lib/types';

export function ApiKeysManager() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  const fetchKeys = async () => {
    try {
      const res = await fetch('/api/v1/keys', {
        headers: { 'x-api-key': 'wnt_live_master_demo_key_2026' }
      });
      const data = await res.json();
      if (data.success && data.data) {
        setKeys(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || isCreating) return;
    setIsCreating(true);

    try {
      const res = await fetch('/api/v1/keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'wnt_live_master_demo_key_2026'
        },
        body: JSON.stringify({ name: newKeyName })
      });
      const data = await res.json();
      if (data.success) {
        setNewKeyName('');
        fetchKeys();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this API key?')) return;
    try {
      await fetch(`/api/v1/keys?id=${id}`, {
        method: 'DELETE',
        headers: { 'x-api-key': 'wnt_live_master_demo_key_2026' }
      });
      fetchKeys();
    } catch (err) {
      console.error(err);
    }
  };

  const copyToClipboard = (keyStr: string, id: string) => {
    navigator.clipboard.writeText(keyStr);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  return (
    <div className="space-y-8 py-6">
      {/* Title */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/60 border border-amber-500/30 text-amber-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Key className="w-3.5 h-3.5" /> Requirement #6: API Key Authentication
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">API Key Management & Access Control</h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">
          Generate, authenticate, and revoke API keys to securely authorize requests from external applications.
        </p>
      </div>

      {/* Create Key Card */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <h3 className="font-bold text-white text-sm">Create New API Key</h3>
        <form onSubmit={handleCreateKey} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newKeyName}
            onChange={e => setNewKeyName(e.target.value)}
            placeholder="Key Name (e.g. Production Shopify Webhook, Twilio WhatsApp Bot)"
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={isCreating || !newKeyName.trim()}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Key</span>
          </button>
        </form>
      </div>

      {/* Keys List */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <h3 className="font-bold text-white text-sm flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" /> Active API Keys
        </h3>

        <div className="space-y-3">
          {keys.map(keyItem => (
            <div
              key={keyItem.id}
              className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                keyItem.isActive
                  ? 'bg-slate-950/70 border-slate-800'
                  : 'bg-slate-950/40 border-red-900/30 opacity-60'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white text-sm">{keyItem.name}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    keyItem.isActive
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/40'
                      : 'bg-red-950/80 text-red-400 border border-red-800/40'
                  }`}>
                    {keyItem.isActive ? 'ACTIVE' : 'REVOKED'}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1.5 font-mono text-xs text-cyan-300">
                  <span>{keyItem.key}</span>
                  <button
                    onClick={() => copyToClipboard(keyItem.key, keyItem.id)}
                    className="p-1 rounded text-slate-400 hover:text-white transition-colors"
                    title="Copy API Key"
                  >
                    {copiedKeyId === keyItem.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Created: {new Date(keyItem.createdAt).toLocaleDateString()} • {keyItem.lastUsedAt ? `Last used: ${new Date(keyItem.lastUsedAt).toLocaleDateString()}` : 'Never used'}
                </div>
              </div>

              {keyItem.isActive && (
                <button
                  onClick={() => handleRevoke(keyItem.id)}
                  className="px-3 py-1.5 rounded-lg text-xs text-red-400 hover:text-red-300 hover:bg-red-950/40 border border-red-900/40 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
