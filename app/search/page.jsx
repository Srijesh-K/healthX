'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { 
  Search, 
  MapPin, 
  Send, 
  Bed, 
  HeartPulse, 
  Activity, 
  Ambulance, 
  Phone, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Loader2, 
  SlidersHorizontal 
} from 'lucide-react';

const RESOURCE_TYPES = [
  { id: 'general_bed', label: 'General Bed', icon: Bed },
  { id: 'icu_bed', label: 'ICU Bed', icon: HeartPulse },
  { id: 'ventilator', label: 'Ventilator', icon: Activity },
  { id: 'ambulance', label: 'Ambulance', icon: Ambulance },
];

const PRESET_ZONES = [
  { name: 'City Center (MG Road)', lat: 12.9716, lng: 77.5946 },
  { name: 'South Sector (Koramangala)', lat: 12.9352, lng: 77.6245 },
  { name: 'West Sector (Rajajinagar)', lat: 12.9904, lng: 77.5531 },
  { name: 'North Sector (Hebbal)', lat: 13.0573, lng: 77.5927 },
  { name: 'East Sector (Indiranagar)', lat: 12.9784, lng: 77.6408 },
  { name: 'Electronic City Zone', lat: 12.8229, lng: 77.6896 },
];

function SearchContent() {
  const { user, token } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [originLat, setOriginLat] = useState(12.9716);
  const [originLng, setOriginLng] = useState(77.5946);
  const [resourceType, setResourceType] = useState('icu_bed');
  const [radius, setRadius] = useState(25);
  const [minAvailable, setMinAvailable] = useState(1);

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  // Dispatch Modal State
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [targetHospital, setTargetHospital] = useState(null);
  const [patientNote, setPatientNote] = useState('');
  const [criticality, setCriticality] = useState('high');
  const [expiryMinutes, setExpiryMinutes] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [dispatchSuccess, setDispatchSuccess] = useState(null);

  const runNearbySearch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/hospitals/nearby?lat=${originLat}&lng=${originLng}&type=${resourceType}&radius=${radius}&min_available=${minAvailable}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      const data = await res.json();
      if (res.ok) {
        setResults(data.hospitals || []);
      }
    } catch (err) {
      console.error('Failed to run nearby search:', err);
    } finally {
      setLoading(false);
    }
  }, [originLat, originLng, resourceType, radius, minAvailable, token]);

  useEffect(() => {
    runNearbySearch();
  }, [runNearbySearch]);

  const openDispatchModal = (hospital) => {
    setTargetHospital(hospital);
    setDispatchModalOpen(true);
    setDispatchSuccess(null);
  };

  const handleSendReferral = async (e) => {
    e.preventDefault();
    if (!targetHospital) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/referrals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          target_hospital_id: targetHospital.id,
          resource_type: resourceType,
          patient_note: patientNote,
          criticality,
          origin_lat: originLat,
          origin_lng: originLng,
          expiry_minutes: parseInt(expiryMinutes, 10),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to dispatch referral');
      }

      setDispatchSuccess(data.referral);
      setTimeout(() => {
        setDispatchModalOpen(false);
        router.push('/referrals/mine');
      }, 1500);
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
          <Send className="w-7 h-7 text-amber-400" />
          Emergency Nearest-Facility Dispatcher
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Perform live Haversine distance-based queries to route critical patients to hospitals with confirmed capacity.
        </p>
      </div>

      {/* Query Parameters Box */}
      <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 shadow-xl space-y-6">
        {/* Resource Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2.5">
            1. Select Required Emergency Resource
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {RESOURCE_TYPES.map((type) => {
              const Icon = type.icon;
              const isSelected = resourceType === type.id;
              return (
                <button
                  key={type.id}
                  onClick={() => setResourceType(type.id)}
                  className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    isSelected
                      ? 'bg-amber-500/10 border-amber-500/50 text-amber-300 shadow-md shadow-amber-950/40'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className={`p-2 rounded-xl ${isSelected ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm">{type.label}</h4>
                    <span className="text-[11px] opacity-70">Real-time scan</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Origin Location Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-800">
          <div className="md:col-span-2 space-y-3">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              2. Incident Origin Location (Coordinates)
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {PRESET_ZONES.map((zone) => (
                <button
                  key={zone.name}
                  onClick={() => {
                    setOriginLat(zone.lat);
                    setOriginLng(zone.lng);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    originLat === zone.lat && originLng === zone.lng
                      ? 'bg-teal-500/20 border-teal-500/50 text-teal-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {zone.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-slate-400 block mb-1">Latitude:</span>
                <input
                  type="number"
                  step="0.0001"
                  value={originLat}
                  onChange={(e) => setOriginLat(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono"
                />
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block mb-1">Longitude:</span>
                <input
                  type="number"
                  step="0.0001"
                  value={originLng}
                  onChange={(e) => setOriginLng(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Search Radius & Min Availability */}
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                <span>Maximum Radius</span>
                <span className="text-teal-400 font-mono">{radius} km</span>
              </div>
              <input
                type="range"
                min="5"
                max="60"
                step="5"
                value={radius}
                onChange={(e) => setRadius(parseInt(e.target.value, 10))}
                className="w-full accent-teal-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1">
                <span>Minimum Available Units</span>
                <span className="text-teal-400 font-mono">&ge; {minAvailable}</span>
              </div>
              <input
                type="number"
                min="0"
                max="50"
                value={minAvailable}
                onChange={(e) => setMinAvailable(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-sm text-white font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Haversine Ranked Results */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-teal-400" />
            Ranked Available Facilities ({results.length} Found within {radius} km)
          </h2>
          {loading && <Loader2 className="w-5 h-5 animate-spin text-teal-400" />}
        </div>

        {results.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((hospital, idx) => (
              <div
                key={hospital.id}
                className="bg-slate-900/90 rounded-2xl border border-slate-800 p-6 flex flex-col justify-between hover:border-teal-500/40 transition-all shadow-xl"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 text-teal-300 text-xs font-bold flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <h3 className="font-bold text-base text-white">{hospital.name}</h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 font-mono text-xs font-bold">
                      {hospital.distance_km} km
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 flex items-start gap-1 mb-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                    <span>{hospital.address}</span>
                  </p>

                  {hospital.phone && (
                    <p className="text-xs text-slate-400 flex items-center gap-1 mb-4">
                      <Phone className="w-3.5 h-3.5 text-teal-400" />
                      <span>{hospital.phone}</span>
                    </p>
                  )}

                  {/* Resource Capacity Highlight */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 mb-4 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                        {resourceType.replace('_', ' ')} Available
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-2xl font-black text-emerald-400">{hospital.available_count}</span>
                        <span className="text-xs text-slate-400">/ {hospital.total_count} total</span>
                      </div>
                    </div>

                    <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      Confirmed
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => openDispatchModal(hospital)}
                  className="w-full py-2.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-950 transition-all active:scale-98"
                >
                  <Send className="w-3.5 h-3.5" />
                  Initiate Referral to This Facility
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center bg-slate-900/40 rounded-3xl border border-slate-800">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
            <p className="text-slate-300 font-semibold text-base">No Facilities With Available Resources Found</p>
            <p className="text-xs text-slate-500 mt-1">Try expanding the search radius or choosing an alternative resource type.</p>
          </div>
        )}
      </div>

      {/* Dispatch Modal */}
      {dispatchModalOpen && targetHospital && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="font-extrabold text-lg text-white">Confirm Referral Dispatch</h3>
                <p className="text-xs text-slate-400">Target Facility: <strong className="text-teal-300">{targetHospital.name}</strong></p>
              </div>
              <span className="text-xs font-mono text-teal-400 bg-teal-500/10 px-2.5 py-1 rounded-full border border-teal-500/30">
                {targetHospital.distance_km} km away
              </span>
            </div>

            {dispatchSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <h4 className="font-bold text-base">Referral Dispatched Live!</h4>
                <p className="text-xs">Sent directly to {targetHospital.name}&apos;s staff intake queue. Redirecting...</p>
              </div>
            ) : (
              <form onSubmit={handleSendReferral} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Criticality Level
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {['low', 'medium', 'high', 'critical'].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setCriticality(lvl)}
                        className={`py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                          criticality === lvl
                            ? lvl === 'critical'
                              ? 'bg-red-600 text-white shadow-lg shadow-red-950'
                              : 'bg-teal-500 text-slate-950'
                            : 'bg-slate-950 border border-slate-800 text-slate-400'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Auto-Escalation Response Timeout
                  </label>
                  <select
                    value={expiryMinutes}
                    onChange={(e) => setExpiryMinutes(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-400"
                  >
                    <option value="1">1 Minute (Rapid Demo Mode)</option>
                    <option value="2">2 Minutes (Standard Escalation)</option>
                    <option value="5">5 Minutes (Extended Review)</option>
                    <option value="10">10 Minutes (Standard Transfer)</option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    If target hospital does not accept within this window, the system automatically escalates to the next nearest facility.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Patient Clinical Transfer Notes
                  </label>
                  <textarea
                    rows="3"
                    required
                    placeholder="e.g., 58yo male with acute respiratory distress, SpO2 84% on mask, immediate ICU ventilator required."
                    value={patientNote}
                    onChange={(e) => setPatientNote(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setDispatchModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-teal-950 transition-all disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Broadcast Live Referral
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <ProtectedRoute allowedRoles={['dispatcher', 'admin', 'hospital_staff']}>
      <Suspense fallback={<div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin text-teal-400 mx-auto" /></div>}>
        <SearchContent />
      </Suspense>
    </ProtectedRoute>
  );
}
