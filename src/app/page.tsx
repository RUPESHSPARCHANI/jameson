'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { WarrantyVault } from '@/components/WarrantyVault';
import { PhoneSimulator } from '@/components/PhoneSimulator';
import { ClaimAdvocateModal } from '@/components/ClaimAdvocateModal';
import { DeveloperHub } from '@/components/DeveloperHub';
import { ApiKeysManager } from '@/components/ApiKeysManager';
import { ApiDocs } from '@/components/ApiDocs';
import { WarrantyItem } from '@/lib/types';
import { Shield, Sparkles, CheckCircle2 } from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'vault' | 'simulator' | 'claim' | 'integrations' | 'keys' | 'docs'>('vault');
  const [warranties, setWarranties] = useState<WarrantyItem[]>([]);
  const [selectedWarrantyForClaim, setSelectedWarrantyForClaim] = useState<WarrantyItem | null>(null);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchWarranties = async () => {
    try {
      const res = await fetch('/api/v1/warranties', {
        headers: { 'x-api-key': 'wnt_live_master_demo_key_2026' }
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setWarranties(json.data);
      }
    } catch (err) {
      console.error('Failed to load warranties:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWarranties();
  }, []);

  const handleOpenClaimModal = (item?: WarrantyItem) => {
    setSelectedWarrantyForClaim(item || (warranties.length > 0 ? warranties[0] : null));
    setIsClaimModalOpen(true);
  };

  // Compute stats
  const total = warranties.length;
  const expiringSoon = warranties.filter(w => w.status === 'EXPIRING_SOON').length;
  const active = warranties.filter(w => w.status === 'ACTIVE').length;
  const services = warranties.reduce((acc, w) => acc + (w.services ? w.services.length : 0), 0);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        stats={{ total, expiringSoon, active, services }}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">
        {activeTab === 'vault' && (
          <WarrantyVault
            warranties={warranties}
            onRefresh={fetchWarranties}
            onOpenClaimAdvocate={item => handleOpenClaimModal(item)}
            onOpenSimulator={() => setActiveTab('simulator')}
          />
        )}

        {activeTab === 'simulator' && (
          <PhoneSimulator
            onWarrantyAdded={fetchWarranties}
            onOpenClaimAdvocate={item => handleOpenClaimModal(item)}
          />
        )}

        {activeTab === 'claim' && (
          <div className="py-6">
            <div className="mb-4">
              <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                <span>Jameson</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-800">AI Dispute Agent</span>
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm mt-1">
                Fine-print policy auditor & formal warranty claim letter generator powered by Gemini 2.0 Flash.
              </p>
            </div>
            <button
              onClick={() => handleOpenClaimModal()}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-purple-950/50"
            >
              <Sparkles className="w-4 h-4" /> Consult Jameson on a Claim
            </button>
            <div className="mt-6">
              <WarrantyVault
                warranties={warranties}
                onRefresh={fetchWarranties}
                onOpenClaimAdvocate={item => handleOpenClaimModal(item)}
                onOpenSimulator={() => setActiveTab('simulator')}
              />
            </div>
          </div>
        )}

        {activeTab === 'integrations' && <DeveloperHub />}

        {activeTab === 'keys' && <ApiKeysManager />}

        {activeTab === 'docs' && <ApiDocs />}
      </main>

      {/* Claim Advocate Modal */}
      <ClaimAdvocateModal
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        selectedWarranty={selectedWarrantyForClaim}
        warranties={warranties}
      />

      {/* Academic Footer */}
      <footer className="border-t border-slate-800 bg-slate-950/90 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span className="font-semibold text-slate-300">WarrantIQ AI</span>
            <span>• Continuous Internal Assessment Practical (CIA-P)</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="text-slate-400">Student: <strong className="text-white">Rupesh Parchani</strong></span>
            <span>•</span>
            <span className="text-slate-400">Course: <strong className="text-cyan-300">Gen AI Applications (BTIN337)</strong></span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3 h-3" /> Vercel Ready
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
