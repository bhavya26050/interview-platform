'use client';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Session {
  _id: string;
  interviewType: string;
  jobRole: string;
  experienceLevel: string;
  status: string;
  startedAt: string;
  durationSeconds?: number;
  overallScore?: number;
}

const TYPE_META: Record<string, { icon: string; label: string; color: string }> = {
  behavioral: { icon: '💬', label: 'Behavioral', color: 'text-violet-400' },
  technical: { icon: '⚙️', label: 'Technical', color: 'text-blue-400' },
  system_design: { icon: '🏗️', label: 'System Design', color: 'text-cyan-400' },
  hr: { icon: '🤝', label: 'HR / Culture', color: 'text-emerald-400' },
};

function getStoredUser() {
  if (typeof window === 'undefined') return null;

  return localStorage.getItem('user');
}

function subscribeToStorage(onStoreChange: () => void) {
  window.addEventListener('storage', onStoreChange);
  return () => window.removeEventListener('storage', onStoreChange);
}

export default function DashboardPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const userData = useSyncExternalStore(subscribeToStorage, getStoredUser, () => null);
  const user = useMemo(() => {
    if (!userData) return null;

    try {
      return JSON.parse(userData) as { name: string; jobRole: string };
    } catch {
      return null;
    }
  }, [userData]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/auth/login'); return; }

    fetch('/api/sessions', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { setSessions(data.sessions || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('activeSession');
    router.push('/');
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const formatDuration = (s?: number) => s ? `${Math.floor(s / 60)}m ${s % 60}s` : '—';
  const scoreColor = (s?: number) => !s ? 'text-white/30' : s >= 75 ? 'text-emerald-400' : s >= 50 ? 'text-indigo-400' : 'text-amber-400';

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-15%] right-[-5%] w-[400px] h-[400px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)' }} />
      </div>

      <div className="relative max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl gradient-bg flex items-center justify-center text-sm font-bold">AI</div>
            <div>
              <div className="font-semibold">InterviewAI</div>
              <div className="text-xs text-white/40">Dashboard</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user && <span className="text-sm text-white/50">👋 {user.name}</span>}
            <button onClick={handleLogout} className="btn-ghost text-sm px-4 py-2">Sign Out</button>
          </div>
        </div>

        {/* Welcome */}
        <div className="card glow-border mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-1">
                Welcome back{user ? `, ${user.name.split(' ')[0]}` : ''}! 👋
              </h1>
              <p className="text-white/50">
                {sessions.filter(s => s.status === 'completed').length} completed sessions ·
                Ready to practice more?
              </p>
            </div>
            <Link href="/setup" id="new-interview-btn"
              className="btn-primary px-6 py-3 rounded-xl flex items-center gap-2 whitespace-nowrap">
              <span>🎙️</span> New Interview
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Sessions', value: sessions.length, icon: '📋' },
            { label: 'Completed', value: sessions.filter(s => s.status === 'completed').length, icon: '✅' },
            {
              label: 'Avg Score', icon: '📊',
              value: (() => {
                const scored = sessions.filter(s => s.overallScore);
                return scored.length ? `${Math.round(scored.reduce((a, s) => a + (s.overallScore || 0), 0) / scored.length)}` : '—';
              })()
            },
            {
              label: 'Total Practice', icon: '⏱',
              value: (() => {
                const total = sessions.reduce((a, s) => a + (s.durationSeconds || 0), 0);
                return total ? `${Math.floor(total / 60)}m` : '0m';
              })()
            },
          ].map((stat, i) => (
            <div key={i} className="card text-center">
              <div className="text-2xl mb-1">{stat.icon}</div>
              <div className="text-2xl font-bold">{stat.value}</div>
              <div className="text-xs text-white/40 mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Sessions */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Past Sessions</h2>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-400 rounded-full animate-spin" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="card text-center py-16">
              <div className="text-5xl mb-4">🎙️</div>
              <h3 className="text-xl font-semibold mb-2">No interviews yet</h3>
              <p className="text-white/40 mb-6">Start your first mock interview to see your progress here.</p>
              <Link href="/setup" className="btn-primary px-6 py-3 rounded-xl inline-block">Start Your First Interview</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((session, i) => {
                const meta = TYPE_META[session.interviewType] || { icon: '📋', label: session.interviewType, color: 'text-white' };
                return (
                  <div key={session._id} className="card glass-hover flex items-center gap-4 animate-fade-in"
                    style={{ animationDelay: `${i * 0.05}s` }}>
                    <div className="text-2xl w-10 text-center">{meta.icon}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`font-medium ${meta.color}`}>{meta.label}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${session.status === 'completed'
                          ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                          : 'border-amber-500/30 text-amber-400 bg-amber-500/10'}`}>
                          {session.status}
                        </span>
                      </div>
                      <div className="text-sm text-white/50">
                        {session.jobRole} · {session.experienceLevel} · {formatDate(session.startedAt)}
                        {session.durationSeconds ? ` · ${formatDuration(session.durationSeconds)}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      {session.overallScore !== undefined && (
                        <div className={`text-xl font-bold ${scoreColor(session.overallScore)}`}>
                          {session.overallScore}
                          <span className="text-sm text-white/30">/100</span>
                        </div>
                      )}
                    </div>
                    {session.status === 'completed' && (
                      <Link href={`/report/${session._id}`}
                        className="btn-ghost text-sm px-4 py-2 whitespace-nowrap">
                        View Report →
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
