'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import ReferralCard from '@/components/ReferralCard';
import { Inbox, RefreshCw, AlertCircle, CheckCircle2, Loader2, Filter } from 'lucide-react';

export default function IncomingReferralsPage() {
  const { user, token } = useAuth();
  const { latestReferral } = useSocket();
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, pending, resolved

  const fetchIncomingReferrals = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/referrals?incoming=1', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setReferrals(data.referrals || []);
      }
    } catch (err) {
      console.error('Failed to fetch incoming referrals:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchIncomingReferrals();
  }, [fetchIncomingReferrals]);

  // Real-time incoming referral event handling
  useEffect(() => {
    if (!latestReferral) return;

    if (latestReferral.type === 'new') {
      // Check if targeted to this hospital
      if (user?.hospital_id === latestReferral.target_hospital_id || user?.role === 'admin') {
        setReferrals((prev) => {
          if (prev.find((r) => r.id === latestReferral.id)) return prev;
          return [latestReferral, ...prev];
        });
      }
    } else if (latestReferral.type === 'status' || latestReferral.type === 'escalated') {
      setReferrals((prev) =>
        prev.map((r) => {
          if (r.id === latestReferral.id) {
            return {
              ...r,
              status: latestReferral.status,
              resolved_at: latestReferral.resolved_at || new Date().toISOString()
            };
          }
          return r;
        })
      );
    }
  }, [latestReferral, user]);

  const filteredReferrals = referrals.filter((r) => {
    if (filter === 'pending') return r.status === 'pending';
    if (filter === 'resolved') return r.status !== 'pending';
    return true;
  });

  const pendingCount = referrals.filter((r) => r.status === 'pending').length;

  return (
    <ProtectedRoute allowedRoles={['hospital_staff', 'admin']}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
              <Inbox className="w-7 h-7 text-teal-400" />
              Incoming Patient Referrals Queue
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Live inbound emergency transfers requiring clinical bed reservation and triage approval.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchIncomingReferrals}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center justify-between bg-slate-900/80 p-3 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-2 text-xs">
            <Filter className="w-4 h-4 text-slate-400 ml-1" />
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
                filter === 'all' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              All Inbound ({referrals.length})
            </button>
            <button
              onClick={() => setFilter('pending')}
              className={`px-3 py-1.5 rounded-xl font-medium transition-all flex items-center gap-1.5 ${
                filter === 'pending'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              Action Required ({pendingCount})
            </button>
            <button
              onClick={() => setFilter('resolved')}
              className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
                filter === 'resolved' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Resolved ({referrals.length - pendingCount})
            </button>
          </div>
        </div>

        {/* Referrals List */}
        {loading ? (
          <div className="min-h-[250px] flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
          </div>
        ) : filteredReferrals.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {filteredReferrals.map((referral) => (
              <ReferralCard
                key={referral.id}
                referral={referral}
                token={token}
                isStaff={true}
                onActionComplete={(updated) => {
                  setReferrals((prev) =>
                    prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
                  );
                }}
              />
            ))}
          </div>
        ) : (
          <div className="p-16 text-center bg-slate-900/40 rounded-3xl border border-slate-800">
            <CheckCircle2 className="w-10 h-10 text-teal-400/50 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-200">No Inbound Referral Requests</h3>
            <p className="text-xs text-slate-500 mt-1">
              Your incoming triage queue is clear. New referrals will arrive here in real-time via WebSockets.
            </p>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
