'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import ResourceCounter from '@/components/ResourceCounter';
import Link from 'next/link';
import { 
  Building2, 
  Phone, 
  MapPin, 
  History, 
  Inbox, 
  AlertCircle, 
  RefreshCw, 
  Activity, 
  Loader2 
} from 'lucide-react';

export default function DashboardPage() {
  const { user, token } = useAuth();
  const { latestResourceUpdate } = useSocket();
  const [hospitalData, setHospitalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingReferralsCount, setPendingReferralsCount] = useState(0);

  const fetchHospitalData = useCallback(async () => {
    if (!user || (!user.hospital_id && user.role !== 'admin')) return;

    const hospitalId = user.hospital_id || 1; // Default to 1 for admin view
    try {
      const res = await fetch(`/api/hospitals/${hospitalId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setHospitalData(data.hospital);
      }
    } catch (err) {
      console.error('Failed to fetch hospital data:', err);
    } finally {
      setLoading(false);
    }
  }, [user, token]);

  const fetchPendingReferrals = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/referrals?incoming=1', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.referrals) {
        const pending = data.referrals.filter(r => r.status === 'pending');
        setPendingReferralsCount(pending.length);
      }
    } catch (err) {
      console.error('Failed to fetch referrals:', err);
    }
  }, [token]);

  useEffect(() => {
    fetchHospitalData();
    fetchPendingReferrals();
  }, [fetchHospitalData, fetchPendingReferrals]);

  // Reconcile socket updates if relevant to this hospital
  useEffect(() => {
    if (!latestResourceUpdate || !hospitalData) return;

    if (latestResourceUpdate.hospital_id === hospitalData.id) {
      setHospitalData((prev) => {
        if (!prev) return prev;
        const updatedResources = prev.resources.map((r) => {
          if (r.id === latestResourceUpdate.resource_id) {
            return {
              ...r,
              available_count: latestResourceUpdate.new_available,
              total_count: latestResourceUpdate.total_count ?? r.total_count,
              updated_at: latestResourceUpdate.updated_at
            };
          }
          return r;
        });

        // Add to recent logs
        const newLog = {
          id: latestResourceUpdate.log_id || Date.now(),
          resource_id: latestResourceUpdate.resource_id,
          resource_type: latestResourceUpdate.resource_type,
          previous_available: latestResourceUpdate.previous_available,
          new_available: latestResourceUpdate.new_available,
          created_at: latestResourceUpdate.updated_at,
          changed_by_name: latestResourceUpdate.changed_by_name || 'Staff'
        };

        return {
          ...prev,
          resources: updatedResources,
          recentLogs: [newLog, ...(prev.recentLogs || []).slice(0, 19)]
        };
      });
    }
  }, [latestResourceUpdate]);

  return (
    <ProtectedRoute allowedRoles={['hospital_staff', 'admin']}>
      <div className="space-y-8">
        {/* Pending Referrals Alert Banner */}
        {pendingReferralsCount > 0 && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/40 text-red-200 flex flex-wrap items-center justify-between gap-3 animate-pulse shadow-lg shadow-red-950/40">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-red-400">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm">
                  {pendingReferralsCount} Urgent Incoming Referral{pendingReferralsCount > 1 ? 's' : ''} Awaiting Review!
                </h4>
                <p className="text-xs text-red-300/80">
                  Patient transfer requests with active auto-escalation timers are pending your acceptance.
                </p>
              </div>
            </div>

            <Link
              href="/referrals/incoming"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-red-950 transition-all"
            >
              <Inbox className="w-4 h-4" />
              View Queue
            </Link>
          </div>
        )}

        {/* Facility Header */}
        {loading ? (
          <div className="min-h-[200px] flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
          </div>
        ) : hospitalData ? (
          <>
            <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6 shadow-xl">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-400 uppercase tracking-wider mb-2">
                  <Building2 className="w-4 h-4" />
                  Staff Management Portal
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {hospitalData.name}
                </h1>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                    {hospitalData.address}
                  </span>
                  {hospitalData.phone && (
                    <span className="flex items-center gap-1 text-teal-300">
                      <Phone className="w-3.5 h-3.5" />
                      {hospitalData.phone}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={fetchHospitalData}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
                  title="Refresh counts from MySQL"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sync DB
                </button>
                <Link
                  href="/referrals/incoming"
                  className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-teal-950 transition-all"
                >
                  <Inbox className="w-4 h-4" />
                  Incoming Referrals ({pendingReferralsCount})
                </Link>
              </div>
            </div>

            {/* Live Resource Counters Grid */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-teal-400" />
                    Live Hospital Capacity Counters
                  </h2>
                  <p className="text-xs text-slate-400">
                    Changes made here directly commit to MySQL and broadcast live to the city dispatch network.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {hospitalData.resources.map((resource) => (
                  <ResourceCounter
                    key={resource.id}
                    resource={resource}
                    token={token}
                    onUpdated={() => {
                      fetchHospitalData();
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Audit Log Table */}
            <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-teal-400" />
                  <h3 className="font-bold text-base text-white">Demonstrable Resource Audit Trail</h3>
                </div>
                <span className="text-xs text-slate-400">Table: <code className="text-teal-300">resource_update_log</code></span>
              </div>

              {hospitalData.recentLogs && hospitalData.recentLogs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-800 uppercase tracking-wider">
                        <th className="pb-3 font-semibold">Timestamp</th>
                        <th className="pb-3 font-semibold">Resource</th>
                        <th className="pb-3 font-semibold">Staff Member</th>
                        <th className="pb-3 font-semibold">Previous</th>
                        <th className="pb-3 font-semibold">New Available</th>
                        <th className="pb-3 font-semibold">Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {hospitalData.recentLogs.map((log) => {
                        const delta = log.new_available - log.previous_available;
                        return (
                          <tr key={log.id} className="hover:bg-slate-800/40">
                            <td className="py-3 font-mono text-slate-400">
                              {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </td>
                            <td className="py-3 font-semibold capitalize text-teal-300">
                              {log.resource_type?.replace('_', ' ')}
                            </td>
                            <td className="py-3 text-slate-200">
                              {log.changed_by_name || 'Staff User'}
                            </td>
                            <td className="py-3 font-mono text-slate-400">
                              {log.previous_available}
                            </td>
                            <td className="py-3 font-mono font-bold text-white">
                              {log.new_available}
                            </td>
                            <td className="py-3">
                              <span className={`px-2 py-0.5 rounded font-mono font-semibold text-[11px] ${
                                delta > 0 ? 'bg-emerald-500/20 text-emerald-300' : delta < 0 ? 'bg-red-500/20 text-red-300' : 'bg-slate-800 text-slate-400'
                              }`}>
                                {delta > 0 ? `+${delta}` : delta}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-4 text-center">No update logs recorded yet.</p>
              )}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-slate-400">Hospital not found.</div>
        )}
      </div>
    </ProtectedRoute>
  );
}
