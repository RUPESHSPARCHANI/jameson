'use client';

import React, { useState } from 'react';
import { Sparkles, X, CheckCircle2, AlertTriangle, Copy, Check, FileText, ArrowRight, Shield } from 'lucide-react';
import { WarrantyItem, ClaimAdvocateResponse } from '@/lib/types';

interface ClaimAdvocateModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedWarranty?: WarrantyItem | null;
  warranties: WarrantyItem[];
}

export function ClaimAdvocateModal({ isOpen, onClose, selectedWarranty, warranties }: ClaimAdvocateModalProps) {
  const [activeItem, setActiveItem] = useState<WarrantyItem | null>(selectedWarranty || warranties[0] || null);
  const [issueDescription, setIssueDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ClaimAdvocateResponse | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentItem = activeItem || selectedWarranty || warranties[0];

  const handleAnalyze = async () => {
    if (!issueDescription.trim() || !currentItem) return;
    setIsLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/v1/claim-advocate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'wnt_live_master_demo_key_2026'
        },
        body: JSON.stringify({
          warrantyId: currentItem.id,
          productName: currentItem.productName,
          brand: currentItem.brand,
          purchaseDate: currentItem.purchaseDate,
          warrantyExpiryDate: currentItem.warrantyExpiryDate,
          coverageSummary: currentItem.coverageSummary,
          issueDescription
        })
      });

      const json = await response.json();
      if (json.success && json.data?.evaluation) {
        setResult(json.data.evaluation);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyLetter = () => {
    if (!result?.claimLetterDraft) return;
    navigator.clipboard.writeText(result.claimLetterDraft);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base flex items-center gap-2">
                <span>Jameson</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">AI</span>
              </h2>
              <p className="text-xs text-slate-400">Your dedicated warranty dispute advisor & formal claim letter writer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Target Product Selector */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-2">
              Select Product to Audit:
            </label>
            <select
              value={currentItem?.id || ''}
              onChange={e => {
                const found = warranties.find(w => w.id === e.target.value);
                if (found) setActiveItem(found);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
            >
              {warranties.map(w => (
                <option key={w.id} value={w.id}>
                  {w.productName} ({w.brand}) — Expiry: {w.warrantyExpiryDate}
                </option>
              ))}
            </select>
          </div>

          {/* Issue Input */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Describe the Hardware Defect or Problem:
              </label>
              <span className="text-[11px] text-purple-400 font-medium">Be specific about symptoms</span>
            </div>
            <textarea
              rows={3}
              value={issueDescription}
              onChange={e => setIssueDescription(e.target.value)}
              placeholder="e.g. Display screen has a vertical green line and flickers after software update; no physical drops or water exposure."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 leading-relaxed"
            />
            <div className="flex justify-end mt-2">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isLoading || !issueDescription.trim()}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-medium text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-purple-950/50 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isLoading ? 'Jameson is auditing policy...' : 'Ask Jameson to Audit & Draft Claim'}</span>
              </button>
            </div>
          </div>

          {/* AI Result Card */}
          {result && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-purple-900/40 space-y-4 animate-fade-in">
              {/* Coverage Banner */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex items-center gap-2.5">
                  {result.isCovered === 'YES' || result.isCovered === 'PROBABLE' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                  )}
                  <div>
                    <span className="text-xs text-slate-400 block">Coverage Determination</span>
                    <span className="font-extrabold text-sm text-white">
                      Status: {result.isCovered} ({result.confidenceScore}% Confidence)
                    </span>
                  </div>
                </div>
              </div>

              {/* Explanation */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Legal & Policy Assessment:
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                  {result.explanation}
                </p>
              </div>

              {/* Step by step checklist */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Action Checklist for User:
                </h4>
                <ul className="space-y-1.5">
                  {result.suggestedSteps.map((step, idx) => (
                    <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-purple-950 text-purple-400 border border-purple-800 flex items-center justify-center text-[10px] font-bold mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Drafted Claim Notice */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-purple-400" /> Formal Warranty Claim Letter:
                  </h4>
                  <button
                    onClick={handleCopyLetter}
                    className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied to Clipboard!' : 'Copy Letter'}</span>
                  </button>
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-200 text-xs font-mono whitespace-pre-wrap leading-relaxed border border-slate-800 overflow-x-auto max-h-60">
                  {result.claimLetterDraft}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
