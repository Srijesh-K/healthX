'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { 
  Activity, 
  MapPin, 
  Send, 
  ShieldCheck, 
  LayoutDashboard, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Zap, 
  HeartHandshake 
} from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-12 py-6">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-teal-950/40 via-slate-900/60 to-slate-950 border border-teal-500/20 p-8 sm:p-12 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold uppercase tracking-wider mb-6">
          <Zap className="w-3.5 h-3.5 text-teal-400" />
          Zero-Polling Real-Time Hospital Capacity Grid
        </div>

        <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight max-w-4xl mx-auto leading-tight">
          Next-Generation Emergency Bed & <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">ICU Availability</span>
        </h1>

        <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
          Real-time visibility across city hospital beds, ventilators, and critical care units with automated patient referral escalation and instant WebSocket synchronization.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/map"
            className="px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-base flex items-center gap-2 shadow-xl shadow-teal-950 transition-all hover:scale-105"
          >
            <MapPin className="w-5 h-5" />
            Explore Live City Map
          </Link>

          {!user ? (
            <Link
              href="/login"
              className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-base flex items-center gap-2 transition-all"
            >
              Sign In to Portal
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <Link
              href={
                user.role === 'hospital_staff'
                  ? '/dashboard'
                  : user.role === 'dispatcher'
                  ? '/search'
                  : '/admin'
              }
              className="px-6 py-3 rounded-xl bg-teal-600/30 border border-teal-500/40 text-teal-200 font-semibold text-base flex items-center gap-2 transition-all hover:bg-teal-600/40"
            >
              <LayoutDashboard className="w-5 h-5" />
              Go to My Workspace ({user.role})
            </Link>
          )}
        </div>
      </div>

      {/* Feature Highlights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-teal-500/30 transition-all">
          <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center mb-4">
            <Activity className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Live WebSocket Sync</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Every resource count is backed by live MySQL rows and broadcast instantly across active tabs without page refreshes.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-teal-500/30 transition-all">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-4">
            <Send className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Haversine Smart Dispatch</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Emergency dispatchers instantly locate the closest hospitals with available ICU beds or ventilators within a configurable radius.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-teal-500/30 transition-all">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mb-4">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Auto-Escalation Engine</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Pending referrals automatically time out and re-target the next nearest facility with complete audit trail persistence.
          </p>
        </div>
      </div>

      {/* Demo Credentials Quick Switcher */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800">
        <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2">
          <HeartHandshake className="w-5 h-5 text-teal-400" />
          Demo Test Accounts (Pre-seeded)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-teal-400 block mb-1">Hospital Staff (Hospital 1)</span>
            <p className="text-slate-300">Email: <code className="text-white">staff1@healthx.org</code></p>
            <p className="text-slate-300">Password: <code className="text-white">password123</code></p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-amber-400 block mb-1">Emergency Dispatcher</span>
            <p className="text-slate-300">Email: <code className="text-white">dispatcher@healthx.org</code></p>
            <p className="text-slate-300">Password: <code className="text-white">dispatch123</code></p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-purple-400 block mb-1">System Administrator</span>
            <p className="text-slate-300">Email: <code className="text-white">admin@healthx.org</code></p>
            <p className="text-slate-300">Password: <code className="text-white">admin123</code></p>
          </div>
        </div>
      </div>
    </div>
  );
}
