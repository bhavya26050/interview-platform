'use client';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const INTERVIEW_TYPES = [
  {
    id: 'behavioral',
    title: 'Behavioral',
    icon: '💬',
    persona: 'Alex',
    gradient: 'from-violet-500/20 to-purple-600/20',
    border: 'border-violet-500/30',
    activeBorder: 'border-violet-400',
    desc: 'STAR method, leadership, conflict resolution, teamwork',
    examples: ['Tell me about a time you failed', 'Describe your proudest achievement', 'How do you handle conflict?'],
  },
  {
    id: 'technical',
    title: 'Technical',
    icon: '⚙️',
    persona: 'Sam',
    gradient: 'from-blue-500/20 to-indigo-600/20',
    border: 'border-blue-500/30',
    activeBorder: 'border-blue-400',
    desc: 'Deep technical knowledge, problem-solving, code tradeoffs',
    examples: ['Explain your approach to debugging', 'How would you optimize this?', 'Walk me through your stack'],
  },
  {
    id: 'system_design',
    title: 'System Design',
    icon: '🏗️',
    persona: 'Jordan',
    gradient: 'from-cyan-500/20 to-blue-600/20',
    border: 'border-cyan-500/30',
    activeBorder: 'border-cyan-400',
    desc: 'Architecture, scalability, database design, tradeoffs',
    examples: ['Design a URL shortener', 'Build a real-time chat system', 'How would you scale this?'],
  },
  {
    id: 'hr',
    title: 'HR / Culture Fit',
    icon: '🤝',
    persona: 'Riley',
    gradient: 'from-emerald-500/20 to-teal-600/20',
    border: 'border-emerald-500/30',
    activeBorder: 'border-emerald-400',
    desc: 'Values, motivation, work style, situational judgment',
    examples: ['Why do you want this role?', 'What motivates you?', 'Where do you see yourself in 5 years?'],
  },
];

function subscribeToStorage(onStoreChange: () => void) {
  window.addEventListener('storage', onStoreChange);
  return () => window.removeEventListener('storage', onStoreChange);
}

function getStoredUserSnapshot() {
  if (typeof window === 'undefined') return null;

  return localStorage.getItem('user');
}

export default function SetupPage() {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState('');
  const userData = useSyncExternalStore(subscribeToStorage, getStoredUserSnapshot, () => null);
  const user = useMemo(() => {
    if (!userData) return null;

    try {
      return JSON.parse(userData) as { name: string; jobRole: string; experienceLevel: string };
    } catch {
      return null;
    }
  }, [userData]);
  const [loading, setLoading] = useState(false);
  const [startError, setStartError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !user) { router.push('/auth/login'); }
  }, [router, user]);

  const handleStart = async () => {
    if (!selectedType) return;
    const token = localStorage.getItem('token');

    setLoading(true);
    try {
      const res = await fetch('/api/sessions/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          interviewType: selectedType,
          jobRole: user?.jobRole || 'Software Engineer',
          experienceLevel: user?.experienceLevel || 'mid',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Store session data for interview page
      localStorage.setItem('activeSession', JSON.stringify({
        sessionId: data.sessionId,
        openingMessage: data.openingMessage,
        interviewType: selectedType,
      }));

      router.push('/interview');
    } catch (err) {
      console.error(err);
      setStartError(err instanceof Error ? err.message : 'Failed to start interview. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-[400px] h-[400px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)' }} />
      </div>

      <div className="relative max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center text-xs font-bold">AI</div>
            <span className="font-semibold">InterviewAI</span>
          </Link>
          <div className="glass px-4 py-2 rounded-xl text-sm text-white/60">
            {user ? (
              <>Logged in as <span className="text-white font-medium">{user.name}</span></>
            ) : (
              'Loading profile...'
            )}
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold mb-3">Choose your interview type</h1>
          <p className="text-white/50 text-lg">
            {user ? 'Each type has a unique AI persona and question strategy' : 'Loading your profile...'}
          </p>
        </div>

        {/* Interview type cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-10">
          {INTERVIEW_TYPES.map((type) => (
            <button
              key={type.id}
              onClick={() => setSelectedType(type.id)}
              className={`p-6 rounded-2xl border text-left transition-all duration-200 bg-gradient-to-br ${type.gradient} ${selectedType === type.id
                ? `${type.activeBorder} scale-[1.02] shadow-lg shadow-indigo-500/10`
                : `${type.border} hover:scale-[1.01]`
                }`}
            >
              <div className="flex items-start gap-4">
                <div className="text-4xl">{type.icon}</div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-xl">{type.title}</h3>
                    <span className="text-xs text-white/40 glass px-2 py-0.5 rounded-full">
                      AI: {type.persona}
                    </span>
                    {selectedType === type.id && (
                      <span className="text-xs text-emerald-400 ml-auto">✓ Selected</span>
                    )}
                  </div>
                  <p className="text-white/60 text-sm mb-3">{type.desc}</p>
                  <div className="space-y-1">
                    {type.examples.map((ex, i) => (
                      <div key={i} className="text-xs text-white/35 flex items-center gap-1.5">
                        <span className="w-1 h-1 bg-white/20 rounded-full" />
                        &ldquo;{ex}&rdquo;
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Session info */}
        {user && selectedType && (
          <div className="glass rounded-2xl p-4 mb-6 flex items-center gap-4 animate-fade-in">
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center text-lg">
              {INTERVIEW_TYPES.find(t => t.id === selectedType)?.icon}
            </div>
            <div className="flex-1">
              <div className="font-medium">Ready for your {INTERVIEW_TYPES.find(t => t.id === selectedType)?.title} Interview</div>
              <div className="text-sm text-white/50">
                AI Interviewer: {INTERVIEW_TYPES.find(t => t.id === selectedType)?.persona} ·
                Role: {user.jobRole} ·
                Level: {user.experienceLevel}
              </div>
            </div>
            <div className="text-sm text-white/40">~20-30 min</div>
          </div>
        )}

        {/* Chrome notice */}
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-6 flex items-start gap-3">
          <span className="text-amber-400 text-lg">⚠️</span>
          <div>
            <div className="text-amber-300 font-medium text-sm">Chrome or Edge Required</div>
            <div className="text-amber-200/60 text-xs mt-0.5">
              Voice interviews use your browser&apos;s built-in Speech API. Please use Google Chrome or Microsoft Edge for the best experience.
            </div>
          </div>
        </div>

        {/* Error */}
        {startError && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 mb-4 text-red-300 text-sm">
            ⚠️ {startError}
          </div>
        )}

        {/* Start button */}
        <button
          id="start-interview-btn"
          onClick={handleStart}
          disabled={!user || !selectedType || loading}
          className="btn-primary w-full py-4 text-lg rounded-2xl flex items-center justify-center gap-3"
        >
          {loading ? (
            <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Preparing your interviewer...</>
          ) : (
            <><span>🎙️</span>Start Voice Interview</>
          )}
        </button>
      </div>
    </div>
  );
}
