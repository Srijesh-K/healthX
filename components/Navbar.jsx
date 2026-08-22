'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { 
  Activity, 
  MapPin, 
  LayoutDashboard, 
  Radio, 
  Send, 
  Inbox, 
  ShieldCheck, 
  LogOut, 
  LogIn, 
  Building2,
  Wifi,
  WifiOff
} from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isConnected } = useSocket();

  const getRoleBadge = (role) => {
    switch (role) {
      case 'hospital_staff':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">Hospital Staff</span>;
      case 'dispatcher':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">Dispatcher</span>;
      case 'admin':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">Admin</span>;
      default:
        return null;
    }
  };

  const navLinks = [
    { href: '/map', label: 'Live Map', icon: MapPin, show: true },
    { href: '/dashboard', label: 'Staff Dashboard', icon: LayoutDashboard, show: user?.role === 'hospital_staff' || user?.role === 'admin' },
    { href: '/referrals/incoming', label: 'Incoming Queue', icon: Inbox, show: user?.role === 'hospital_staff' || user?.role === 'admin' },
    { href: '/search', label: 'Find & Dispatch', icon: Send, show: user?.role === 'dispatcher' || user?.role === 'admin' },
    { href: '/referrals/mine', label: 'My Referrals', icon: Radio, show: user?.role === 'dispatcher' || user?.role === 'admin' },
    { href: '/admin', label: 'Overview', icon: ShieldCheck, show: user?.role === 'admin' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight group">
              <div className="w-9 h-9 rounded-lg bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-400 group-hover:bg-teal-500 group-hover:text-slate-950 transition-all duration-300 shadow-lg shadow-teal-950">
                <Activity className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-white font-extrabold text-lg leading-none tracking-tight">
                  Health<span className="text-teal-400">X</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase mt-0.5">
                  Live Bed & ICU Network
                </span>
              </div>
            </Link>

            {/* Live Socket indicator */}
            <div className="hidden sm:flex items-center gap-1.5 ml-4 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-xs">
              {isConnected ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span className="w-2 h-2 rounded-full bg-emerald-500 -ml-3" />
                  <span className="text-emerald-400 font-medium text-[11px]">Live Sync</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span className="text-amber-400 font-medium text-[11px]">Connecting</span>
                </>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks
              .filter((item) => item.show)
              .map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
          </nav>

          {/* User Account / Auth Actions */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden lg:flex flex-col items-end text-right">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-200">{user.name}</span>
                    {getRoleBadge(user.role)}
                  </div>
                  {user.hospital_name && (
                    <div className="flex items-center gap-1 text-xs text-teal-400">
                      <Building2 className="w-3 h-3" />
                      <span className="truncate max-w-[160px]">{user.hospital_name}</span>
                    </div>
                  )}
                </div>

                <button
                  onClick={logout}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-500/20 hover:text-red-300 border border-slate-700 hover:border-red-500/30 text-slate-300 text-xs font-medium transition-all"
                  title="Log out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm transition-all shadow-md shadow-teal-950"
              >
                <LogIn className="w-4 h-4" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
