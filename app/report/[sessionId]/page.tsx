'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface Report {
  overallScore: number;
  categoryScores: { communication: number; depth: number; structure: number; selfAwareness: number };
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  highlightMoments: { type: 'strong' | 'weak'; quote: string; note: string }[];
  summary: string;
  interviewType: string;
}

interface Session {
  interviewType: string;
  jobRole: string;
  experienceLevel: string;
  durationSeconds: number;
  startedAt: string;
}

interface Transcript {
  turns: { role: 'ai' | 'candidate'; content: string }[];
}

function ScoreRing({ score, size = 120 }: { score: number; size?: number }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDash = (score / 100) * circumference;
  const color = score >= 75 ? '#10b981' : score >= 50 ? '#6366f1' : '#f59e0b';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={`${strokeDash} ${circumference}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 1.5s cubic-bezier(0.4, 0, 0.2, 1)' }} />
      </svg>
      <div className="absolute text-center score-ring">
        <div className="text-2xl font-bold">{score}</div>
        <div className="text-xs text-white/40">/100</div>
      </div>
    </div>
  );
}

function CategoryBar({ label, score }: { label: string; score: number }) {
  const color = score >= 75 ? 'bg-emerald-500' : score >= 50 ? 'bg-indigo-500' : 'bg-amber-500';
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm text-white/70">{label}</span>
        <span className="text-sm font-semibold">{score}</span>
      </div>
      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-1000`}
          style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

export default function ReportPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  const router = useRouter();
  const [report, setReport] = useState<Report | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { router.push('/auth/login'); return; }

    fetch(`/api/reports/${sessionId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        setReport(data.report);
        setSession(data.session);
        setTranscript(data.transcript);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [sessionId, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-indigo-500/30 border-t-indigo-400 rounded-full animate-spin mx-auto mb-4" />
          <div className="text-white/50">Generating your feedback report...</div>
        </div>
      </div>
    );
  }

  if (!report || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="card text-center max-w-md">
          <div className="text-4xl mb-4">📋</div>
          <h2 className="text-xl font-bold mb-2">Report not ready yet</h2>
          <p className="text-white/50 mb-4">Your feedback is still being generated. Try again in a moment.</p>
          <button onClick={() => window.location.reload()} className="btn-primary px-6 py-2 rounded-xl">Refresh</button>
        </div>
      </div>
    );
  }

  const formatTime = (s: number) => `${Math.floor(s / 60)}m ${s % 60}s`;
  const typeLabel = { behavioral: 'Behavioral', technical: 'Technical', system_design: 'System Design', hr: 'HR / Culture Fit' }[session.interviewType] || session.interviewType;

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-[400px] h-[400px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)' }} />
      </div>

      <div className="relative max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <Link href="/dashboard" className="flex items-center gap-2 text-white/60 hover:text-white transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dashboard
          </Link>
          <Link href="/setup" className="btn-primary px-5 py-2 rounded-xl text-sm">New Interview</Link>
        </div>

        {/* Title */}
        <div className="card mb-6 animate-fade-in">
          <div className="flex items-center gap-4 mb-4">
            <div className="text-3xl">📊</div>
            <div>
              <h1 className="text-2xl font-bold">Interview Feedback Report</h1>
              <div className="text-white/50 text-sm mt-0.5">
                {typeLabel} · {session.jobRole} · {session.experienceLevel} level ·
                {session.durationSeconds ? ` ${formatTime(session.durationSeconds)}` : ''}
              </div>
            </div>
          </div>
          <p className="text-white/70 leading-relaxed">{report.summary}</p>
        </div>

        {/* Score overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          <div className="card animate-fade-in flex flex-col items-center justify-center py-8">
            <div className="text-sm text-white/50 mb-4 font-medium uppercase tracking-wider">Overall Score</div>
            <ScoreRing score={report.overallScore} size={140} />
          </div>

          <div className="card animate-fade-in" style={{ animationDelay: '0.1s' }}>
            <div className="text-sm text-white/50 mb-4 font-medium uppercase tracking-wider">Category Breakdown</div>
            <div className="space-y-3">
              <CategoryBar label="Communication" score={report.categoryScores.communication} />
              <CategoryBar label="Depth of Knowledge" score={report.categoryScores.depth} />
              <CategoryBar label="Structure & Clarity" score={report.categoryScores.structure} />
              <CategoryBar label="Self-Awareness" score={report.categoryScores.selfAwareness} />
            </div>
          </div>
        </div>

        {/* Strengths & Weaknesses */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          <div className="card animate-fade-in" style={{ animationDelay: '0.2s' }}>
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <span className="text-emerald-400">✓</span> Strengths
            </h3>
            <ul className="space-y-2">
              {report.strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-white/70">
                  <span className="text-emerald-400 mt-0.5 flex-shrink-0">◆</span>
                  {s}
                </li>
              ))}
            </ul>
          </div>

          <div className="card animate-fade-in" style={{ animationDelay: '0.25s' }}>
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <span className="text-amber-400">△</span> Areas for Improvement
            </h3>
            <ul className="space-y-2">
              {report.weaknesses.map((w, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-white/70">
                  <span className="text-amber-400 mt-0.5 flex-shrink-0">◆</span>
                  {w}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Recommendations */}
        <div className="card mb-6 animate-fade-in" style={{ animationDelay: '0.3s' }}>
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <span className="text-indigo-400">🎯</span> Actionable Recommendations
          </h3>
          <div className="space-y-3">
            {report.recommendations.map((r, i) => (
              <div key={i} className="flex items-start gap-3 bg-indigo-500/5 border border-indigo-500/15 rounded-xl p-3">
                <span className="w-6 h-6 rounded-full gradient-bg flex-shrink-0 flex items-center justify-center text-xs font-bold">{i + 1}</span>
                <span className="text-sm text-white/80">{r}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Highlight moments */}
        {report.highlightMoments?.length > 0 && (
          <div className="card mb-6 animate-fade-in" style={{ animationDelay: '0.35s' }}>
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <span>💡</span> Key Moments
            </h3>
            <div className="space-y-3">
              {report.highlightMoments.map((m, i) => (
                <div key={i} className={`rounded-xl p-4 border ${m.type === 'strong'
                  ? 'bg-emerald-500/5 border-emerald-500/20'
                  : 'bg-amber-500/5 border-amber-500/20'
                  }`}>
                  <div className={`text-xs font-medium mb-2 ${m.type === 'strong' ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {m.type === 'strong' ? '✓ Strong Moment' : '△ Could Be Stronger'}
                  </div>
                  <blockquote className="text-sm text-white/60 italic mb-2">&ldquo;{m.quote}&rdquo;</blockquote>
                  <p className="text-xs text-white/50">{m.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Transcript */}
        {transcript && (
          <div className="card animate-fade-in" style={{ animationDelay: '0.4s' }}>
            <button onClick={() => setShowTranscript(s => !s)}
              className="flex items-center justify-between w-full">
              <h3 className="font-semibold flex items-center gap-2">
                <span>📝</span> Full Transcript
              </h3>
              <span className="text-white/40 text-sm">{showTranscript ? '▲ Hide' : '▼ Show'}</span>
            </button>
            {showTranscript && (
              <div className="mt-4 space-y-3 max-h-96 overflow-y-auto">
                {transcript.turns.map((t, i) => (
                  <div key={i} className={`flex gap-3 ${t.role === 'candidate' ? 'flex-row-reverse' : ''}`}>
                    <div className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${t.role === 'ai' ? 'gradient-bg' : 'bg-emerald-500/30'}`}>
                      {t.role === 'ai' ? 'AI' : 'Y'}
                    </div>
                    <div className={`max-w-[80%] text-xs px-3 py-2 rounded-xl ${t.role === 'ai' ? 'bg-white/5 text-white/70' : 'bg-indigo-500/15 text-white/70'}`}>
                      {t.content}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CTA */}
        <div className="flex justify-center gap-4 mt-8">
          <Link href="/dashboard" className="btn-ghost px-6 py-3 rounded-xl">View Dashboard</Link>
          <Link href="/setup" className="btn-primary px-6 py-3 rounded-xl">Practice Again →</Link>
        </div>
      </div>
    </div>
  );
}
