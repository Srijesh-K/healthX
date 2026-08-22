'use client';

import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  XCircle, 
  ArrowUpRight, 
  Phone, 
  MapPin, 
  FileText, 
  ShieldAlert,
  Loader2 
} from 'lucide-react';

const CRITICALITY_STYLES = {
  critical: 'bg-red-500/20 text-red-300 border-red-500/40 animate-pulse',
  high: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  low: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
};

const STATUS_BADGES = {
  pending: { label: 'Pending Response', style: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
  accepted: { label: 'Accepted', style: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
  rejected: { label: 'Rejected', style: 'bg-red-500/10 text-red-400 border-red-500/30' },
  expired: { label: 'Timed Out', style: 'bg-slate-500/10 text-slate-400 border-slate-500/30' },
  escalated: { label: 'Auto-Escalated', style: 'bg-purple-500/10 text-purple-400 border-purple-500/30' },
};

export default function ReferralCard({ referral, token, isStaff = false, onActionComplete }) {
  const [secondsRemaining, setSecondsRemaining] = useState(
    Math.max(0, Math.floor((new Date(referral.expires_at) - new Date()) / 1000))
  );
  const [submitting, setSubmitting] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  useEffect(() => {
    if (referral.status !== 'pending') return;

    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.floor((new Date(referral.expires_at) - new Date()) / 1000));
      setSecondsRemaining(remaining);
    }, 1000);

    return () => clearInterval(timer);
  }, [referral.expires_at, referral.status]);

  const handleRespond = async (action) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/referrals/${referral.id}/respond`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, note: rejectNote }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to respond to referral');
      }

      if (onActionComplete) {
        onActionComplete(data.referral);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
      setShowRejectBox(false);
    }
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  const statusInfo = STATUS_BADGES[referral.status] || STATUS_BADGES.pending;

  return (
    <div className={`bg-slate-900/90 rounded-2xl border p-6 shadow-xl transition-all ${
      referral.status === 'pending'
        ? referral.criticality === 'critical'
          ? 'border-red-500/50 bg-red-950/20'
          : 'border-slate-700'
        : 'border-slate-800 opacity-90'
    }`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            REF-{referral.id}
          </span>
          <span className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full border ${CRITICALITY_STYLES[referral.criticality]}`}>
            {referral.criticality} Priority
          </span>
          {referral.escalation_level > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3" />
              Escalation Level {referral.escalation_level}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {referral.status === 'pending' && (
            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold ${
              secondsRemaining < 30 ? 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse' : 'bg-slate-800 text-teal-300 border border-slate-700'
            }`}>
              <Clock className="w-3.5 h-3.5" />
              <span>Timeout: {formatTime(secondsRemaining)}</span>
            </div>
          )}

          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${statusInfo.style}`}>
            {statusInfo.label}
          </span>
        </div>
      </div>

      {/* Body Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 text-sm">
        <div className="space-y-2">
          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">Resource Needed</span>
            <p className="text-base font-bold text-teal-300 capitalize">
              {referral.resource_type.replace('_', ' ')}
            </p>
          </div>

          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">Target Facility</span>
            <p className="text-slate-200 font-medium">{referral.target_hospital_name || `Hospital #${referral.target_hospital_id}`}</p>
            {referral.target_hospital_phone && (
              <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                <Phone className="w-3 h-3 text-teal-400" />
                {referral.target_hospital_phone}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">Dispatcher / Requester</span>
            <p className="text-slate-200 font-medium">{referral.requester_name || `User #${referral.requested_by}`}</p>
            {referral.requester_email && (
              <p className="text-xs text-slate-400">{referral.requester_email}</p>
            )}
          </div>

          <div>
            <span className="text-xs text-slate-400 uppercase font-semibold">Dispatched At</span>
            <p className="text-slate-300 text-xs">
              {new Date(referral.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} ({new Date(referral.created_at).toLocaleDateString()})
            </p>
          </div>
        </div>
      </div>

      {/* Patient Note Box */}
      <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80 mb-4 flex items-start gap-2.5">
        <FileText className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase">Patient Transfer Clinical Notes:</span>
          <p className="text-sm text-slate-200 mt-0.5">{referral.patient_note || 'No additional clinical notes provided.'}</p>
        </div>
      </div>

      {/* Escalation History Trail if available */}
      {referral.history && referral.history.length > 0 && (
        <div className="mb-4 p-3 bg-purple-950/20 rounded-xl border border-purple-900/40">
          <span className="text-xs font-semibold text-purple-300 uppercase flex items-center gap-1 mb-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            Audit History Trail:
          </span>
          <div className="space-y-1">
            {referral.history.map((h, i) => (
              <div key={i} className="text-xs text-purple-200/80 flex items-center justify-between">
                <span>• Hospital: <strong>{h.hospital_name || `#${h.hospital_id}`}</strong></span>
                <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-purple-900/40">{h.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Staff Action Buttons (Only when pending and viewer is staff/admin) */}
      {isStaff && referral.status === 'pending' && (
        <div className="pt-3 border-t border-slate-800/80">
          {!showRejectBox ? (
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleRespond('accepted')}
                disabled={submitting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950 transition-all active:scale-98"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Accept & Reserve Bed
              </button>

              <button
                onClick={() => setShowRejectBox(true)}
                disabled={submitting}
                className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40 border border-slate-700 text-slate-300 font-semibold text-sm transition-all"
              >
                Decline Request
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 bg-slate-950/80 p-3 rounded-xl border border-red-500/30">
              <label className="text-xs text-red-300 font-medium">Decline Reason (Optional note for dispatcher):</label>
              <input
                type="text"
                placeholder="e.g. ICU full, emergency in progress..."
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-400"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setShowRejectBox(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleRespond('rejected')}
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all"
                >
                  Confirm Decline
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
