'use client';

import React from 'react';
import { useSocket } from '@/context/SocketContext';
import { AlertTriangle, CheckCircle, Info, XCircle, X } from 'lucide-react';

export default function NotificationToast() {
  const { notifications, dismissNotification } = useSocket();

  if (!notifications || notifications.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none">
      {notifications.map((notif) => {
        const isUrgent = notif.type === 'urgent';
        const isSuccess = notif.type === 'success';
        const isWarning = notif.type === 'warning';

        return (
          <div
            key={notif.id}
            className={`pointer-events-auto p-4 rounded-xl shadow-xl border backdrop-blur-md transition-all duration-300 transform translate-y-0 flex items-start gap-3 ${
              isUrgent
                ? 'bg-red-950/90 border-red-500/50 text-red-100 animate-pulse'
                : isSuccess
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-100'
                : isWarning
                ? 'bg-amber-950/90 border-amber-500/50 text-amber-100'
                : 'bg-slate-900/90 border-slate-700 text-slate-100'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {isUrgent && <AlertTriangle className="w-5 h-5 text-red-400" />}
              {isSuccess && <CheckCircle className="w-5 h-5 text-emerald-400" />}
              {isWarning && <AlertTriangle className="w-5 h-5 text-amber-400" />}
              {!isUrgent && !isSuccess && !isWarning && <Info className="w-5 h-5 text-blue-400" />}
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-sm leading-tight">{notif.title}</h4>
              <p className="text-xs mt-1 opacity-90 leading-relaxed break-words">{notif.message}</p>
            </div>

            <button
              onClick={() => dismissNotification(notif.id)}
              className="text-slate-400 hover:text-white transition-colors p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
