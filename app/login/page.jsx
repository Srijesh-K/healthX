'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Activity, Lock, Mail, Loader2, ArrowRight, ShieldCheck, HeartPulse, Send } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
    setLoading(true);
    login(demoEmail, demoPass).catch((err) => {
      setError(err.message);
      setLoading(false);
    });
  };

  return (
    <div className="min-h-[75vh] flex flex-col justify-center items-center py-8">
      <div className="w-full max-w-md bg-slate-900/90 rounded-3xl border border-slate-800 p-8 shadow-2xl backdrop-blur-xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 mx-auto mb-3 shadow-lg shadow-teal-950">
            <Activity className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">HealthX Access Portal</h2>
          <p className="text-sm text-slate-400 mt-1">Authenticate to manage hospital capacity & referrals</p>
        </div>

        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@hospital.org"
                className="w-full bg-slate-950/80 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950/80 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-950 transition-all disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            Sign In
          </button>
        </form>

        {/* Quick Demo Logins */}
        <div className="mt-8 pt-6 border-t border-slate-800">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider text-center mb-3">
            Quick 1-Click Demo Login
          </p>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => handleQuickLogin('staff1@healthx.org', 'password123')}
              className="w-full text-left p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-teal-400" />
                <span>Hospital Staff (Metro General)</span>
              </div>
              <span className="text-[10px] text-teal-400 font-mono">staff1</span>
            </button>

            <button
              onClick={() => handleQuickLogin('dispatcher@healthx.org', 'dispatch123')}
              className="w-full text-left p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-amber-400" />
                <span>Emergency Dispatcher</span>
              </div>
              <span className="text-[10px] text-amber-400 font-mono">dispatcher</span>
            </button>

            <button
              onClick={() => handleQuickLogin('admin@healthx.org', 'admin123')}
              className="w-full text-left p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-400" />
                <span>System Administrator</span>
              </div>
              <span className="text-[10px] text-purple-400 font-mono">admin</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
