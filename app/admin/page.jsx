'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { 
  ShieldCheck, 
  Activity, 
  Building2, 
  UserPlus, 
  History, 
  Bed, 
  HeartPulse, 
  Ambulance, 
  AlertTriangle, 
  CheckCircle2, 
  Loader2, 
  RefreshCw 
} from 'lucide-react';

const RESOURCE_ICONS = {
  general_bed: Bed,
  icu_bed: HeartPulse,
  ventilator: Activity,
  ambulance: Ambulance,
};

export default function AdminPage() {
  const { token } = useAuth();
  const [overview, setOverview] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);

  // New User Form State
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('hospital_staff');
  const [newUserHospitalId, setNewUserHospitalId] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);
  const [userCreatedMsg, setUserCreatedMsg] = useState('');

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    try {
      const [resOverview, resHospitals] = await Promise.all([
        fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/hospitals', { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const [dataOverview, dataHospitals] = await Promise.all([
        resOverview.json(),
        resHospitals.json(),
      ]);

      if (resOverview.ok) {
        setOverview(dataOverview.data);
      }
      if (resHospitals.ok) {
        setHospitals(dataHospitals.hospitals || []);
        if (dataHospitals.hospitals?.length > 0 && !newUserHospitalId) {
          setNewUserHospitalId(dataHospitals.hospitals[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      setLoading(false);
    }
  }, [token, newUserHospitalId]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    setUserCreatedMsg('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          role: newUserRole,
          hospital_id: newUserRole === 'hospital_staff' ? newUserHospitalId : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create user account');
      }

      setUserCreatedMsg(`Account created for ${data.user.name} (${data.user.role})!`);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      fetchOverview();
    } catch (err) {
      alert(err.message);
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
              <ShieldCheck className="w-7 h-7 text-purple-400" />
              City-Wide System Administration & Capacity Oversight
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Municipal healthcare capacity aggregation, account provisioning, and live audit telemetry.
            </p>
          </div>

          <button
            onClick={fetchOverview}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all self-start md:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Analytics
          </button>
        </div>

        {loading ? (
          <div className="min-h-[300px] flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
          </div>
        ) : overview ? (
          <>
            {/* Aggregate Resource Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {overview.resources?.map((res) => {
                const Icon = RESOURCE_ICONS[res.resource_type] || Activity;
                const total = parseInt(res.total_capacity, 10) || 0;
                const avail = parseInt(res.total_available, 10) || 0;
                const occRate = total > 0 ? Math.round(((total - avail) / total) * 100) : 0;

                return (
                  <div
                    key={res.resource_type}
                    className="bg-slate-900/90 rounded-2xl border border-slate-800 p-5 shadow-xl hover:border-purple-500/30 transition-all"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {occRate}% Occupied
                      </span>
                    </div>

                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 capitalize">
                      Total City {res.resource_type?.replace('_', ' ')}s
                    </h4>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl font-black text-white">{avail}</span>
                      <span className="text-xs text-slate-400">available / {total} total</span>
                    </div>

                    <div className="w-full bg-slate-800 rounded-full h-1.5 mt-4 overflow-hidden">
                      <div
                        className="bg-purple-500 h-full rounded-full"
                        style={{ width: `${occRate}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Split Row: Hospital Occupancy Ranking & Account Provisioning */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Occupancy Ranking */}
              <div className="lg:col-span-2 bg-slate-900/90 rounded-3xl border border-slate-800 p-6 shadow-xl">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-teal-400" />
                    Facility Occupancy Index ({overview.total_hospitals} Hospitals)
                  </h3>
                  <span className="text-xs text-slate-400">Ranked by load</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-800 uppercase tracking-wider">
                        <th className="pb-3 font-semibold">Hospital Name</th>
                        <th className="pb-3 font-semibold">Available Units</th>
                        <th className="pb-3 font-semibold">Total Capacity</th>
                        <th className="pb-3 font-semibold">Occupancy Rate</th>
                        <th className="pb-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {overview.hospitalOccupancy?.map((h) => {
                        const occ = parseFloat(h.occupancy_percentage) || 0;
                        return (
                          <tr key={h.id} className="hover:bg-slate-800/40">
                            <td className="py-3 font-bold text-slate-100">{h.name}</td>
                            <td className="py-3 font-mono text-emerald-400 font-bold">{h.total_available}</td>
                            <td className="py-3 font-mono text-slate-400">{h.total_capacity}</td>
                            <td className="py-3 font-mono font-semibold">{occ}%</td>
                            <td className="py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                occ > 85
                                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                                  : occ > 70
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              }`}>
                                {occ > 85 ? 'Critical Load' : occ > 70 ? 'High Load' : 'Normal'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Account Provisioning Card */}
              <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 shadow-xl space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                  <UserPlus className="w-5 h-5 text-purple-400" />
                  <h3 className="font-bold text-base text-white">Provision User Account</h3>
                </div>

                {userCreatedMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{userCreatedMsg}</span>
                  </div>
                )}

                <form onSubmit={handleCreateUser} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Dr. Rajesh Sharma"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="rajesh@hospital.org"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">System Role</label>
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                    >
                      <option value="hospital_staff">Hospital Staff</option>
                      <option value="dispatcher">Emergency Dispatcher</option>
                      <option value="admin">System Administrator</option>
                    </select>
                  </div>

                  {newUserRole === 'hospital_staff' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Assigned Facility</label>
                      <select
                        value={newUserHospitalId}
                        onChange={(e) => setNewUserHospitalId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                      >
                        {hospitals.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="w-full mt-2 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-purple-950 transition-all disabled:opacity-50"
                  >
                    {creatingUser ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                    Create Account
                  </button>
                </form>
              </div>
            </div>

            {/* City-Wide Audit Log */}
            <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-purple-400" />
                  <h3 className="font-bold text-base text-white">Live System-Wide Audit Log Stream</h3>
                </div>
                <span className="text-xs text-slate-400">All facilities update records</span>
              </div>

              {overview.recentLogs && overview.recentLogs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-800 uppercase tracking-wider">
                        <th className="pb-3 font-semibold">Time</th>
                        <th className="pb-3 font-semibold">Hospital Facility</th>
                        <th className="pb-3 font-semibold">Resource</th>
                        <th className="pb-3 font-semibold">Changed By</th>
                        <th className="pb-3 font-semibold">Previous &rarr; New</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {overview.recentLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/40">
                          <td className="py-2.5 font-mono text-slate-400">
                            {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </td>
                          <td className="py-2.5 font-semibold text-slate-200">{log.hospital_name}</td>
                          <td className="py-2.5 capitalize text-teal-300">{log.resource_type?.replace('_', ' ')}</td>
                          <td className="py-2.5 text-slate-300">{log.changed_by_name} ({log.changed_by_email})</td>
                          <td className="py-2.5 font-mono">
                            <span className="text-slate-400">{log.previous_available}</span>
                            <span className="text-slate-600 mx-1.5">&rarr;</span>
                            <span className="font-bold text-white">{log.new_available}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-4 text-center">No logs found.</p>
              )}
            </div>
          </>
        ) : null}
      </div>
    </ProtectedRoute>
  );
}
