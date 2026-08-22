'use client';

import React, { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { 
  Building2, 
  Search, 
  Filter, 
  MapPin, 
  Phone, 
  Activity, 
  Bed, 
  HeartPulse, 
  Send, 
  RefreshCw, 
  Loader2 
} from 'lucide-react';

// Dynamic import with ssr: false for Leaflet
const LiveMap = dynamic(() => import('@/components/LiveMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[650px] rounded-2xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center gap-3">
      <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
      <span className="text-sm text-slate-400">Loading Geospatial Canvas...</span>
    </div>
  ),
});

export default function MapPage() {
  const { user, token } = useAuth();
  const { latestResourceUpdate } = useSocket();
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedHospital, setSelectedHospital] = useState(null);

  const fetchHospitals = useCallback(async () => {
    try {
      const res = await fetch('/api/hospitals', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (res.ok) {
        setHospitals(data.hospitals || []);
      }
    } catch (err) {
      console.error('Failed to fetch hospitals:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchHospitals();
  }, [fetchHospitals]);

  // Real-time synchronization when socket event fires
  useEffect(() => {
    if (!latestResourceUpdate) return;

    setHospitals((prevHospitals) =>
      prevHospitals.map((h) => {
        if (h.id === latestResourceUpdate.hospital_id) {
          const updatedResources = {
            ...h.resources,
            [latestResourceUpdate.resource_type]: {
              ...(h.resources?.[latestResourceUpdate.resource_type] || {}),
              available: latestResourceUpdate.new_available,
              total: latestResourceUpdate.total_count ?? h.resources?.[latestResourceUpdate.resource_type]?.total,
              updated_at: latestResourceUpdate.updated_at,
            },
          };

          // Recompute stats
          const totalBeds = (updatedResources.general_bed?.total || 0);
          const availBeds = (updatedResources.general_bed?.available || 0);
          const totalIcu = (updatedResources.icu_bed?.total || 0);
          const availIcu = (updatedResources.icu_bed?.available || 0);

          const overallTotal = totalBeds + totalIcu;
          const overallAvail = availBeds + availIcu;
          const availabilityRate = overallTotal > 0 ? (overallAvail / overallTotal) * 100 : 0;

          let statusColor = 'green';
          if (availabilityRate < 10) statusColor = 'red';
          else if (availabilityRate <= 30) statusColor = 'amber';

          const updatedHospital = {
            ...h,
            resources: updatedResources,
            stats: {
              ...h.stats,
              totalBeds,
              availableBeds: availBeds,
              totalIcu,
              availableIcu: availIcu,
              availabilityRate: Math.round(availabilityRate * 10) / 10,
              statusColor,
            },
          };

          // Update selectedHospital if it's currently selected
          if (selectedHospital?.id === h.id) {
            setSelectedHospital(updatedHospital);
          }

          return updatedHospital;
        }
        return h;
      })
    );
  }, [latestResourceUpdate, selectedHospital]);

  const filteredHospitals = hospitals.filter((h) => {
    const matchesSearch =
      h.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (h.address && h.address.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'available' && h.stats?.statusColor === 'green') ||
      (statusFilter === 'constrained' && h.stats?.statusColor === 'amber') ||
      (statusFilter === 'critical' && h.stats?.statusColor === 'red');

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Activity className="w-7 h-7 text-teal-400" />
            Live Municipal Bed & ICU Map
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Real-time geospatial visibility into city hospital resource capacity and critical shortages.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchHospitals}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Map
          </button>
          {(user?.role === 'dispatcher' || user?.role === 'admin') && (
            <Link
              href="/search"
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-teal-950 transition-all"
            >
              <Send className="w-4 h-4" />
              Dispatch Referral
            </Link>
          )}
        </div>
      </div>

      {/* Main Grid: Map & Side Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Interactive Map Canvas */}
        <div className="lg:col-span-2 h-[650px]">
          <LiveMap
            hospitals={filteredHospitals}
            selectedHospital={selectedHospital}
            onSelectHospital={(h) => setSelectedHospital(h)}
            userRole={user?.role}
          />
        </div>

        {/* Right 1 Col: Search & Facility Directory */}
        <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-5 flex flex-col h-[650px] shadow-2xl">
          {/* Search & Filter Controls */}
          <div className="space-y-3 pb-4 border-b border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search facility name or area..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                  statusFilter === 'all'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                All ({hospitals.length})
              </button>
              <button
                onClick={() => setStatusFilter('available')}
                className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-all ${
                  statusFilter === 'available'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Optimal
              </button>
              <button
                onClick={() => setStatusFilter('constrained')}
                className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-all ${
                  statusFilter === 'constrained'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Constrained
              </button>
              <button
                onClick={() => setStatusFilter('critical')}
                className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-all ${
                  statusFilter === 'critical'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                    : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                Critical
              </button>
            </div>
          </div>

          {/* Hospitals Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 pr-1 mt-2 space-y-1">
            {filteredHospitals.map((h) => {
              const isSelected = selectedHospital?.id === h.id;
              const statusColor = h.stats?.statusColor || 'green';

              return (
                <div
                  key={h.id}
                  onClick={() => setSelectedHospital(h)}
                  className={`p-3 rounded-2xl cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-teal-950/30 border border-teal-500/40'
                      : 'hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-slate-100 truncate">{h.name}</h4>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{h.address}</p>
                    </div>

                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        statusColor === 'green'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : statusColor === 'amber'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : 'bg-red-500/10 text-red-400 border-red-500/30 animate-pulse'
                      }`}
                    >
                      {h.stats?.availabilityRate ?? 0}% Avail
                    </span>
                  </div>

                  {/* Resource Badges */}
                  <div className="grid grid-cols-4 gap-1.5 mt-2.5 text-center text-[11px]">
                    <div className="bg-slate-950/80 p-1.5 rounded-lg border border-slate-800">
                      <span className="text-[9px] text-slate-400 uppercase block">Beds</span>
                      <strong className="text-white">{h.resources?.general_bed?.available ?? 0}</strong>
                    </div>
                    <div className="bg-slate-950/80 p-1.5 rounded-lg border border-slate-800">
                      <span className="text-[9px] text-slate-400 uppercase block">ICU</span>
                      <strong className="text-white">{h.resources?.icu_bed?.available ?? 0}</strong>
                    </div>
                    <div className="bg-slate-950/80 p-1.5 rounded-lg border border-slate-800">
                      <span className="text-[9px] text-slate-400 uppercase block">Vent</span>
                      <strong className="text-white">{h.resources?.ventilator?.available ?? 0}</strong>
                    </div>
                    <div className="bg-slate-950/80 p-1.5 rounded-lg border border-slate-800">
                      <span className="text-[9px] text-slate-400 uppercase block">Amb</span>
                      <strong className="text-white">{h.resources?.ambulance?.available ?? 0}</strong>
                    </div>
                  </div>

                  {isSelected && (
                    <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-[11px] text-teal-400 font-medium">📍 Centered on Map</span>
                      <Link
                        href={`/search?target=${h.id}`}
                        className="px-3 py-1 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition-all"
                      >
                        <Send className="w-3 h-3" />
                        Refer Here
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
