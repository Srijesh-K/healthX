'use client';

import React, { useState } from 'react';
import { Bed, HeartPulse, Activity, Ambulance, Plus, Minus, Check, Loader2 } from 'lucide-react';

const ICONS = {
  general_bed: Bed,
  icu_bed: HeartPulse,
  ventilator: Activity,
  ambulance: Ambulance,
};

const LABELS = {
  general_bed: 'General Beds',
  icu_bed: 'ICU Beds',
  ventilator: 'Ventilators',
  ambulance: 'Ambulances',
};

export default function ResourceCounter({ resource, token, onUpdated }) {
  const [available, setAvailable] = useState(resource.available_count);
  const [total, setTotal] = useState(resource.total_count);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const Icon = ICONS[resource.resource_type] || Activity;
  const label = LABELS[resource.resource_type] || resource.resource_type;

  const availabilityRatio = total > 0 ? (available / total) * 100 : 0;
  let statusBadge = {
    color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    dot: 'bg-emerald-500',
    text: 'Sufficient'
  };

  if (availabilityRatio < 10) {
    statusBadge = {
      color: 'bg-red-500/10 text-red-400 border-red-500/30 animate-pulse',
      dot: 'bg-red-500',
      text: 'Critical Low'
    };
  } else if (availabilityRatio <= 30) {
    statusBadge = {
      color: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      dot: 'bg-amber-500',
      text: 'Constrained'
    };
  }

  const handleUpdate = async (newAvailable) => {
    if (newAvailable < 0 || newAvailable > total) return;
    
    // Optimistic update
    const previous = available;
    setAvailable(newAvailable);
    setSaving(true);
    setErrorMsg('');

    try {
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ available_count: newAvailable }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update resource');
      }

      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);

      if (onUpdated) {
        onUpdated(data.resource);
      }
    } catch (err) {
      console.error('Resource update failed:', err);
      // Revert optimistic update
      setAvailable(previous);
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-6 flex flex-col justify-between hover:border-slate-700 transition-all shadow-xl">
      <div>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-400">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-slate-100">{label}</h3>
              <p className="text-xs text-slate-400">Total Capacity: <span className="font-semibold text-slate-200">{total}</span></p>
            </div>
          </div>

          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${statusBadge.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
            {statusBadge.text}
          </span>
        </div>

        {/* Big Counter Display */}
        <div className="my-6 flex items-center justify-between bg-slate-950/60 rounded-xl p-4 border border-slate-800/80">
          <div className="flex flex-col">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Available</span>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-white tracking-tight">{available}</span>
              <span className="text-sm text-slate-400">/ {total} units</span>
            </div>
          </div>

          {/* Quick Adjust Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleUpdate(available - 1)}
              disabled={saving || available <= 0}
              className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 flex items-center justify-center text-slate-200 transition-all active:scale-95"
              title="Decrease by 1"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleUpdate(available + 1)}
              disabled={saving || available >= total}
              className="w-10 h-10 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold flex items-center justify-center transition-all shadow-md shadow-teal-950 active:scale-95"
              title="Increase by 1"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Availability Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Availability: {Math.round(availabilityRatio)}%</span>
            <span>Occupied: {total - available}</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                availabilityRatio < 10
                  ? 'bg-red-500'
                  : availabilityRatio <= 30
                  ? 'bg-amber-500'
                  : 'bg-teal-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, availabilityRatio))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer info & saving state */}
      <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs">
        <span className="text-slate-400">
          Updated: {new Date(resource.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>

        <div>
          {saving && (
            <span className="flex items-center gap-1 text-teal-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Syncing DB...
            </span>
          )}
          {justSaved && (
            <span className="flex items-center gap-1 text-emerald-400 font-medium animate-fadeIn">
              <Check className="w-3.5 h-3.5" />
              Live Synced
            </span>
          )}
          {errorMsg && <span className="text-red-400">{errorMsg}</span>}
        </div>
      </div>
    </div>
  );
}
