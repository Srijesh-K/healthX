'use client';

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext({
  socket: null,
  isConnected: false,
  latestResourceUpdate: null,
  latestReferral: null,
  notifications: [],
  dismissNotification: () => {},
});

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [latestResourceUpdate, setLatestResourceUpdate] = useState(null);
  const [latestReferral, setLatestReferral] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const socketRef = useRef(null);

  const addNotification = (notif) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 5);
    const item = { ...notif, id, timestamp: new Date() };
    setNotifications((prev) => [item, ...prev.slice(0, 7)]); // Keep up to 8 active

    // Auto dismiss after 8 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 8000);
  };

  const dismissNotification = (id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  useEffect(() => {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || '';
    const socketInstance = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socketInstance;
    setSocket(socketInstance);

    socketInstance.on('connect', () => {
      console.log('[Socket] Connected to server, ID:', socketInstance.id);
      setIsConnected(true);
      socketInstance.emit('join:city_feed');
    });

    socketInstance.on('disconnect', () => {
      console.log('[Socket] Disconnected from server');
      setIsConnected(false);
    });

    // Global resource update broadcast
    socketInstance.on('resource:update', (payload) => {
      setLatestResourceUpdate(payload);
    });

    // Incoming referral for staff
    socketInstance.on('referral:new', (payload) => {
      setLatestReferral({ type: 'new', ...payload });
      addNotification({
        type: 'urgent',
        title: '🚨 New Patient Referral Request',
        message: `${payload.resource_type.toUpperCase().replace('_', ' ')} required (${payload.criticality.toUpperCase()} criticality) - ${payload.patient_note}`,
        hospitalId: payload.target_hospital_id,
        referralId: payload.id
      });
    });

    // Referral status updates (for dispatchers & staff)
    socketInstance.on('referral:status', (payload) => {
      setLatestReferral({ type: 'status', ...payload });
      let message = `Referral #${payload.id} status changed to ${payload.status.toUpperCase()}`;
      if (payload.status === 'escalated') {
        message = `⚠️ Referral #${payload.id} timed out and auto-escalated to ${payload.next_hospital_name || 'next facility'}!`;
      } else if (payload.status === 'accepted') {
        message = `✅ Referral #${payload.id} accepted by ${payload.hospital_name || 'target hospital'}!`;
      } else if (payload.status === 'rejected') {
        message = `❌ Referral #${payload.id} rejected by ${payload.hospital_name || 'target hospital'}`;
      }

      addNotification({
        type: payload.status === 'accepted' ? 'success' : payload.status === 'escalated' ? 'warning' : 'info',
        title: 'Referral Status Update',
        message,
        referralId: payload.id
      });
    });

    socketInstance.on('referral:escalated', (payload) => {
      setLatestReferral({ type: 'escalated', ...payload });
      addNotification({
        type: 'warning',
        title: '⚡ System Auto-Escalation',
        message: `Patient referral #${payload.id} auto-escalated to ${payload.hospital_name} (Level ${payload.escalation_level})`,
      });
    });

    return () => {
      socketInstance.disconnect();
    };
  }, []);

  // Handle room joining when user / auth state changes
  useEffect(() => {
    if (!socket || !isConnected) return;

    if (user?.hospital_id) {
      socket.emit('join:hospital', user.hospital_id);
      console.log(`[Socket] Joined room: hospital_${user.hospital_id}`);
    }

    if (user?.id && user?.role === 'dispatcher') {
      socket.emit('join:dispatcher', user.id);
      console.log(`[Socket] Joined room: dispatcher_${user.id}`);
    }
  }, [socket, isConnected, user]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        latestResourceUpdate,
        latestReferral,
        notifications,
        dismissNotification,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
