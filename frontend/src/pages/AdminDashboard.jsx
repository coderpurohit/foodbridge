import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { userApi, reportApi, donationApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes, reportsRes, donRes] = await Promise.all([
        userApi.stats(),
        userApi.list(),
        reportApi.list(),
        donationApi.list({ limit: 20 }),
      ]);
      setStats(statsRes.stats);
      setUsers(usersRes.users || []);
      setReports(reportsRes.reports || []);
      setDonations(donRes.donations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyUser = async (id, status) => {
    try {
      await userApi.verify(id, status);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResolveReport = async (id, status) => {
    try {
      await reportApi.resolve(id, { status, resolutionNotes: `Marked as ${status} by admin` });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading admin console...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Moderation &amp; Verification</h1>
        <p className="text-sm text-slate-600 mt-1">Verify NGOs, monitor donations, and resolve safety reports</p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
      )}

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Users', value: stats.totalUsers },
            { label: 'Pending NGOs', value: stats.pendingNgos },
            { label: 'Total Donations', value: stats.totalDonations },
            { label: 'Pending Reports', value: stats.pendingReports },
          ].map((c) => (
            <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">{c.label}</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{c.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">User &amp; NGO Verification Queue</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Organization</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50">
                  <td className="px-6 py-3">
                    <div className="font-medium text-slate-900">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-6 py-3 capitalize">{u.role}</td>
                  <td className="px-6 py-3 text-slate-600">{u.organization?.name || '—'}</td>
                  <td className="px-6 py-3"><StatusBadge status={u.verificationStatus} /></td>
                  <td className="px-6 py-3 text-right space-x-2">
                    {u.role !== 'admin' && u.verificationStatus !== 'verified' && (
                      <button
                        onClick={() => handleVerifyUser(u._id, 'verified')}
                        className="px-2.5 py-1 text-xs font-medium rounded bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        Verify
                      </button>
                    )}
                    {u.role !== 'admin' && u.verificationStatus !== 'rejected' && (
                      <button
                        onClick={() => handleVerifyUser(u._id, 'rejected')}
                        className="px-2.5 py-1 text-xs font-medium rounded border border-rose-200 text-rose-700 hover:bg-rose-50"
                      >
                        Reject
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Safety &amp; Moderation Reports</h2>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">No reports filed.</p>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => (
                <div key={r._id} className="p-4 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <StatusBadge status={r.status} />
                    <span className="text-xs text-slate-500 capitalize">{r.reportedType} • {r.reason}</span>
                  </div>
                  <p className="text-sm text-slate-700">{r.description || 'No description provided.'}</p>
                  <div className="text-xs text-slate-500">Reported by {r.reporter?.name || 'User'}</div>
                  {r.status === 'PENDING' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleResolveReport(r._id, 'RESOLVED')}
                        className="px-3 py-1 text-xs font-medium rounded bg-primary text-white hover:bg-secondary"
                      >
                        Resolve
                      </button>
                      <button
                        onClick={() => handleResolveReport(r._id, 'DISMISSED')}
                        className="px-3 py-1 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Donations</h2>
          <div className="space-y-3">
            {donations.slice(0, 6).map((d) => (
              <div key={d._id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                <div>
                  <Link to={`/donation/${d._id}`} className="text-sm font-medium text-slate-900 hover:text-primary">
                    {d.title}
                  </Link>
                  <div className="text-xs text-slate-500">{d.quantity} {d.unit} • {d.donor?.name}</div>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
