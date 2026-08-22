'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import ReferralCard from '@/components/ReferralCard';
import Link from 'next/link';
import { Radio, RefreshCw, Send, AlertTriangle, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';

export default function MyReferralsPage() {
  const { user, token } = useAuth();
  const { latestReferral } = useSocket();
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMyReferrals = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/referrals?mine=1', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setReferrals(data.referrals || []);
      }
    } catch (err) {
      console.error('Failed to fetch my referrals:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchMyReferrals();
  }, [fetchMyReferrals]);

  // Real-time updates for dispatcher
  useEffect(() => {
    if (!latestReferral) return;

    if (latestReferral.type === 'status' || latestReferral.type === 'escalated') {
      fetchMyReferrals();
    }
  }, [latestReferral, fetchMyReferrals]);

  return (
    <ProtectedRoute allowedRoles={['dispatcher', 'admin', 'hospital_staff']}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
              <Radio className="w-7 h-7 text-amber-400" />
              Dispatched Referrals Live Tracker
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Live status tracking, acceptance confirmation, and auto-escalation auditing for your emergency dispatches.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchMyReferrals}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Status
            </button>
            <Link
              href="/search"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-amber-950 transition-all"
            >
              <Send className="w-4 h-4" />
              New Referral
            </Link>
          </div>
        </div>

        {/* Referrals List */}
        {loading ? (
          <div className="min-h-[250px] flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
          </div>
        ) : referrals.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {referrals.map((referral) => (
              <ReferralCard
                key={referral.id}
                referral={referral}
                token={token}
                isStaff={false}
              />
            ))}
          </div>
        ) : (
          <div className="p-16 text-center bg-slate-900/40 rounded-3xl border border-slate-800 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <Send className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-200">No Active Referral Dispatches</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                You haven&apos;t dispatched any emergency referrals yet. Use the nearest facility locator to route a patient.
              </p>
            </div>
            <Link
              href="/search"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md shadow-teal-950"
            >
              Find Nearest Facility
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
