'use client';

import React, { useState } from 'react';
import { 
  Shield, Calendar, AlertTriangle, CheckCircle2, Clock, 
  ExternalLink, Trash2, Sparkles, Search, Filter, Wrench, Download, Plus 
} from 'lucide-react';
import { WarrantyItem } from '@/lib/types';

interface WarrantyVaultProps {
  warranties: WarrantyItem[];
  onRefresh: () => void;
  onOpenClaimAdvocate: (item: WarrantyItem) => void;
  onOpenSimulator: () => void;
}

export function WarrantyVault({ warranties, onRefresh, onOpenClaimAdvocate, onOpenSimulator }: WarrantyVaultProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Filter items
  const filtered = warranties.filter(item => {
    const matchesSearch = 
      item.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.serialNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.retailer?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesCategory = categoryFilter === 'ALL' || item.category === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove "${name}" from your vault?`)) return;
    try {
      await fetch(`/api/v1/warranties/${id}`, {
        method: 'DELETE',
        headers: { 'x-api-key': 'wnt_live_master_demo_key_2026' }
      });
      onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const getDaysRemaining = (expiryDateStr: string): number => {
    const now = new Date();
    const expiry = new Date(expiryDateStr);
    const diffTime = expiry.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6 py-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            Warranty & Service Vault
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Real-time protection health, upcoming service intervals, and 1-click calendar sync.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSimulator}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium text-xs sm:text-sm shadow-lg shadow-emerald-950/40 transition-all"
          >
            <Sparkles className="w-4 h-4 text-emerald-200" />
            <span>AI Message Ingestion</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Search Input */}
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by product name, brand, serial #, or store..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Status Filters */}
        <div className="md:col-span-4 flex items-center gap-1 p-1 bg-slate-900/80 border border-slate-800 rounded-xl">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-medium transition-all ${
              statusFilter === 'ALL' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            All ({warranties.length})
          </button>
          <button
            onClick={() => setStatusFilter('EXPIRING_SOON')}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-medium transition-all ${
              statusFilter === 'EXPIRING_SOON' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-amber-400'
            }`}
          >
            Expiring ({warranties.filter(w => w.status === 'EXPIRING_SOON').length})
          </button>
          <button
            onClick={() => setStatusFilter('ACTIVE')}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-medium transition-all ${
              statusFilter === 'ACTIVE' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-emerald-400'
            }`}
          >
            Active ({warranties.filter(w => w.status === 'ACTIVE').length})
          </button>
        </div>

        {/* Category Dropdown */}
        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-300 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Categories</option>
            <option value="Electronics">Electronics</option>
            <option value="Home Appliance">Home Appliances</option>
            <option value="Gadget">Gadgets</option>
            <option value="Vehicle">Vehicles</option>
          </select>
        </div>
      </div>

      {/* Warranty Cards Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30">
          <Shield className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-300">No warranties match your query</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Try adjusting your search terms or switch to the Simulator to ingest a new product message.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(item => {
            const daysLeft = getDaysRemaining(item.warrantyExpiryDate);
            const isExpiring = item.status === 'EXPIRING_SOON' || (daysLeft > 0 && daysLeft <= 30);
            const isExpired = item.status === 'EXPIRED' || daysLeft <= 0;

            return (
              <div
                key={item.id}
                className="bg-slate-900/70 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg flex flex-col justify-between transition-all group hover:shadow-cyan-950/20"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block mb-1">
                        {item.brand} • {item.category}
                      </span>
                      <h3 className="font-bold text-white text-base leading-snug group-hover:text-cyan-200 transition-colors">
                        {item.productName}
                      </h3>
                      {item.model && (
                        <span className="text-[11px] text-slate-400 block mt-0.5">Model: {item.model}</span>
                      )}
                    </div>

                    {/* Status Badge */}
                    <div>
                      {isExpired ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-950/60 border border-red-800/40 text-red-400 text-[10px] font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Expired
                        </span>
                      ) : isExpiring ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-950/60 border border-amber-800/40 text-amber-300 text-[10px] font-semibold animate-pulse">
                          <Clock className="w-3 h-3" /> {daysLeft} Days Left
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/40 text-emerald-400 text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Details Matrix */}
                  <div className="grid grid-cols-2 gap-2 mt-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Purchase Date</span>
                      <span className="font-medium text-slate-200">{item.purchaseDate}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Warranty Valid Till</span>
                      <span className={`font-bold ${isExpiring ? 'text-amber-400' : 'text-slate-200'}`}>
                        {item.warrantyExpiryDate}
                      </span>
                    </div>
                    {item.purchasePrice && (
                      <div>
                        <span className="text-[10px] text-slate-400 block">Price / Retailer</span>
                        <span className="font-medium text-slate-300">{item.purchasePrice} ({item.retailer || 'Store'})</span>
                      </div>
                    )}
                    {item.serialNumber && (
                      <div>
                        <span className="text-[10px] text-slate-400 block">Serial Number</span>
                        <span className="font-mono text-[10px] text-slate-400 truncate block">{item.serialNumber}</span>
                      </div>
                    )}
                  </div>

                  {/* Coverage Snippet */}
                  <p className="text-xs text-slate-400 mt-3 line-clamp-2 leading-relaxed">
                    {item.coverageSummary}
                  </p>

                  {/* Services Schedule Preview */}
                  {item.services && item.services.length > 0 && (
                    <div className="mt-3 p-2.5 rounded-xl bg-indigo-950/30 border border-indigo-900/40 text-xs">
                      <div className="flex items-center justify-between text-indigo-300 text-[11px] font-semibold mb-1">
                        <span className="flex items-center gap-1">
                          <Wrench className="w-3 h-3 text-indigo-400" /> Maintenance Schedule
                        </span>
                        <span>{item.services[0].dueDate}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 truncate">
                        • {item.services[0].serviceName}
                      </p>
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {item.calendarUrl && (
                      <a
                        href={item.calendarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Add to Google Calendar"
                        className="p-2 rounded-lg bg-blue-950/60 hover:bg-blue-900 text-blue-300 border border-blue-800/50 flex items-center gap-1 text-xs font-medium transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Google Cal</span>
                      </a>
                    )}

                    <a
                      href={`/api/v1/calendar/ics?warrantyId=${item.id}`}
                      download
                      title="Download iCal (.ics) file"
                      className="p-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onOpenClaimAdvocate(item)}
                      title="Ask Jameson (AI Dispute & Claim Drafter)"
                      className="px-2.5 py-1.5 rounded-lg bg-purple-900/50 hover:bg-purple-800/70 text-purple-200 border border-purple-700/50 flex items-center gap-1 text-xs font-medium transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      <span>Ask Jameson</span>
                    </button>

                    <button
                      onClick={() => handleDelete(item.id, item.productName)}
                      title="Remove product"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-950/30 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
