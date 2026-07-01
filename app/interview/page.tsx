'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';

type VoiceStatus = 'idle' | 'ai-speaking' | 'listening' | 'processing' | 'complete' | 'error';

interface Turn {
  role: 'ai' | 'user';
  content: string;
  ts: string;
}

interface ActiveSession {
  sessionId: string;
  openingMessage: string;
}

function getStoredSession(): ActiveSession | null {
  if (typeof window === 'undefined') return null;

  const sessionData = localStorage.getItem('activeSession');
  if (!sessionData) return null;

  try {
    const parsed = JSON.parse(sessionData) as Partial<ActiveSession>;
    if (typeof parsed.sessionId === 'string' && typeof parsed.openingMessage === 'string') {
      return { sessionId: parsed.sessionId, openingMessage: parsed.openingMessage };
    }
  } catch {
    return null;
  }

  return null;
}

export default function InterviewPage() {
  const router = useRouter();
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [sessionData] = useState<ActiveSession | null>(() => getStoredSession());
  const [turns, setTurns] = useState<Turn[]>(() => (
    sessionData ? [{ role: 'ai', content: sessionData.openingMessage, ts: new Date().toISOString() }] : []
  ));
  const [liveText, setLiveText] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [completedSessionId, setCompletedSessionId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Use refs for mutable values accessed in callbacks
  const sessionIdRef = useRef<string | null>(null);
  const tokenRef = useRef<string>('');
  const processingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const startListeningRef = useRef<() => void>(() => {});
  const stopListeningRef = useRef<() => void>(() => {});

  const { speak, stop: stopSpeaking, isSpeaking } = useSpeechSynthesis();

  const processUserMessage = useCallback(async (userMessage: string) => {
    if (processingRef.current || !sessionIdRef.current) return;
    processingRef.current = true;
    setStatus('processing');
    setLiveText('');

    setTurns(prev => [...prev, { role: 'user', content: userMessage, ts: new Date().toISOString() }]);

    try {
      const res = await fetch(`/api/sessions/${sessionIdRef.current}/turn`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenRef.current}`,
        },
        body: JSON.stringify({ userMessage }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Server error: ${res.status}`);
      }

      const data = await res.json();
      const { aiResponse, isComplete: done } = data;

      setTurns(prev => [...prev, { role: 'ai', content: aiResponse, ts: new Date().toISOString() }]);

      if (done) {
        setIsComplete(true);
        setCompletedSessionId(sessionIdRef.current);
        setStatus('complete');
        if (timerRef.current) clearInterval(timerRef.current);
        speak(aiResponse);
        processingRef.current = false;
      } else {
        setStatus('ai-speaking');
        speak(aiResponse, () => {
          processingRef.current = false;
          setStatus('listening');
          startListeningRef.current();
        });
      }
    } catch (err) {
      console.error('Turn error:', err);
      const errMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errMsg.includes('quota') ? '⏳ AI is busy — tap retry in a moment' : `Error: ${errMsg}`);
      setStatus('error');
      processingRef.current = false;
    }
  }, [speak]);

  const onSpeechResult = useCallback((finalText: string) => {
    setLiveText(finalText);
    processUserMessage(finalText);
  }, [processUserMessage]);

  const { transcript, startListening, stopListening, supported } = useSpeechRecognition(onSpeechResult);

  useEffect(() => {
    startListeningRef.current = startListening;
    stopListeningRef.current = stopListening;
  }, [startListening, stopListening]);

  const displayedLiveText = status === 'listening' && transcript ? transcript : liveText;

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, displayedLiveText]);

  // Initialize session from localStorage
  useEffect(() => {
    const storedToken = localStorage.getItem('token');

    if (!storedToken || !sessionData) {
      router.push('/setup');
      return;
    }

    tokenRef.current = storedToken;
    sessionIdRef.current = sessionData.sessionId;

    // Start timer
    timerRef.current = setInterval(() => setElapsedSeconds(s => s + 1), 1000);

    // Small delay for browser to initialize speech APIs
    const timer = setTimeout(() => {
      setStatus('ai-speaking');
      speak(sessionData.openingMessage, () => {
        setStatus('listening');
        startListeningRef.current();
      });
    }, 800);

    return () => {
      clearTimeout(timer);
      if (timerRef.current) clearInterval(timerRef.current);
      stopSpeaking();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEndInterview = useCallback(async () => {
    if (processingRef.current) return;
    stopListening();
    stopSpeaking();
    processingRef.current = true;
    setStatus('processing');
    if (timerRef.current) clearInterval(timerRef.current);

    try {
      const res = await fetch(`/api/sessions/${sessionIdRef.current}/end`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenRef.current}` },
      });
      const data = await res.json().catch(() => ({}));

      if (data.closingMessage) {
        setTurns(prev => [...prev, { role: 'ai', content: data.closingMessage, ts: new Date().toISOString() }]);
        speak(data.closingMessage);
      }
    } catch (err) {
      console.error('End interview error:', err);
    } finally {
      setIsComplete(true);
      setCompletedSessionId(sessionIdRef.current);
      setStatus('complete');
    }
  }, [stopListening, stopSpeaking, speak]);

  const handleRetry = useCallback(() => {
    setError('');
    setStatus('listening');
    processingRef.current = false;
    startListeningRef.current();
  }, []);

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const statusConfig: Record<VoiceStatus, { label: string; color: string; icon: string }> = {
    idle: { label: 'Starting...', color: 'text-white/50', icon: '⏳' },
    'ai-speaking': { label: 'AI is speaking...', color: 'text-indigo-300', icon: '🔊' },
    listening: { label: 'Listening — speak now', color: 'text-emerald-400', icon: '🎙️' },
    processing: { label: 'Thinking...', color: 'text-amber-300', icon: '🧠' },
    complete: { label: 'Interview complete', color: 'text-emerald-400', icon: '✅' },
    error: { label: 'Issue detected', color: 'text-red-400', icon: '❌' },
  };

  const sc = statusConfig[status];

  // Browser not supported check
  if (!supported && status !== 'idle') {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="card max-w-md text-center glow-border">
          <div className="text-5xl mb-4">⚠️</div>
          <h2 className="text-2xl font-bold mb-3">Browser Not Supported</h2>
          <p className="text-white/60 mb-6">
            Voice interviews require <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.
            Firefox does not support the Web Speech API.
          </p>
          <Link href="/setup" className="btn-primary px-6 py-3 rounded-xl inline-block">Go Back</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col max-h-screen overflow-hidden bg-[#0a0a0f]">
      {/* Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)' }} />
        <div className="absolute bottom-[-10%] right-[-5%] w-[400px] h-[400px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.06) 0%, transparent 70%)' }} />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center text-xs font-bold">AI</div>
          <div>
            <div className="text-sm font-semibold">Live Interview</div>
            <div className={`text-xs flex items-center gap-1.5 ${sc.color}`}>
              <span>{sc.icon}</span> {sc.label}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="glass px-3 py-1.5 rounded-lg text-sm font-mono text-white/60">
            ⏱ {formatTime(elapsedSeconds)}
          </div>
          {!isComplete && (
            <button
              id="end-interview-btn"
              onClick={handleEndInterview}
              className="btn-ghost text-sm px-4 py-2 border-red-500/30 text-red-300 hover:bg-red-500/10"
            >
              End Interview
            </button>
          )}
        </div>
      </header>

      {/* Main area */}
      <div className="relative z-10 flex-1 flex gap-0 overflow-hidden">
        {/* Voice visualization panel */}
        <div className="w-72 border-r border-white/5 flex flex-col items-center justify-center p-6 gap-6">
          {/* AI avatar with ripple */}
          <div className="relative flex items-center justify-center">
            {(status === 'ai-speaking' || isSpeaking) && (
              <>
                <div className="ripple-ring w-32 h-32" />
                <div className="ripple-ring w-32 h-32" style={{ animationDelay: '0.5s' }} />
                <div className="ripple-ring w-32 h-32" style={{ animationDelay: '1s' }} />
              </>
            )}
            <div className={`w-24 h-24 rounded-full gradient-bg flex items-center justify-center text-3xl font-bold relative z-10 transition-all ${status === 'ai-speaking' ? 'animate-pulse-glow' : ''}`}>
              AI
            </div>
          </div>

          {/* Waveform (AI speaking) */}
          {(status === 'ai-speaking' || isSpeaking) && (
            <div className="flex items-end gap-1.5 h-12 animate-fade-in">
              {Array.from({ length: 11 }, (_, i) => (
                <div key={i} className="wave-bar" style={{ height: `${35 + (i % 3) * 25}%` }} />
              ))}
            </div>
          )}

          {/* Mic indicator (listening) */}
          {status === 'listening' && (
            <div className="animate-fade-in flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-2xl animate-pulse">
                🎙️
              </div>
              <div className="text-emerald-400 text-xs font-medium">Speak now</div>
              {displayedLiveText && (
                <div className="text-white/40 text-xs text-center max-w-[180px] italic line-clamp-2">
                  &ldquo;{displayedLiveText}&rdquo;
                </div>
              )}
            </div>
          )}

          {/* Processing */}
          {status === 'processing' && (
            <div className="animate-fade-in flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-indigo-400/30 border-t-indigo-400 rounded-full animate-spin" />
              <div className="text-indigo-300 text-xs">Processing...</div>
            </div>
          )}

          {/* Error state */}
          {status === 'error' && (
            <div className="animate-fade-in flex flex-col items-center gap-2">
              <div className="text-3xl">⚠️</div>
              <button onClick={handleRetry} className="text-xs text-indigo-300 underline">
                Retry
              </button>
            </div>
          )}

          <div className="text-center">
            <div className={`text-xs font-medium ${sc.color}`}>{sc.icon} {sc.label}</div>
          </div>
        </div>

        {/* Transcript panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
            {turns.map((turn, i) => (
              <div key={i} className={`animate-fade-in flex gap-3 ${turn.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${turn.role === 'ai'
                    ? 'gradient-bg'
                    : 'bg-emerald-500/30 border border-emerald-500/50'
                  }`}>
                  {turn.role === 'ai' ? 'AI' : 'You'}
                </div>
                <div className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${turn.role === 'ai'
                    ? 'bg-[#1c1c28] border border-white/5 text-white/90 rounded-tl-none'
                    : 'bg-indigo-600/25 border border-indigo-500/30 text-white/90 rounded-tr-none'
                  }`}>
                  {turn.content}
                </div>
              </div>
            ))}

            {/* Live transcript indicator */}
            {displayedLiveText && status === 'listening' && (
              <div className="flex gap-3 flex-row-reverse animate-fade-in">
                <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold bg-emerald-500/30 border border-emerald-500/50">
                  You
                </div>
                <div className="max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed bg-indigo-600/10 border border-indigo-500/15 text-white/50 italic rounded-tr-none">
                  {displayedLiveText}...
                </div>
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Bottom bar */}
          <div className="border-t border-white/5 px-6 py-3 flex items-center justify-between">
            <div className="text-xs text-white/30">
              {turns.filter(t => t.role === 'user').length} responses · {formatTime(elapsedSeconds)} elapsed
            </div>
            {status === 'listening' && (
              <div className="text-xs text-emerald-400 animate-pulse flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-red-500 rounded-full inline-block animate-ping" />
                Recording
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Complete overlay */}
      {isComplete && completedSessionId && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="card max-w-md w-full text-center glow-border">
            <div className="text-5xl mb-4 animate-float">🎉</div>
            <h2 className="text-2xl font-bold mb-2">Interview Complete!</h2>
            <p className="text-white/60 mb-2">Great job finishing the interview.</p>
            <p className="text-white/40 text-sm mb-6">Your personalized feedback report is ready.</p>
            <div className="flex gap-3">
              <Link href="/dashboard" className="btn-ghost flex-1 py-3 rounded-xl text-sm">
                Dashboard
              </Link>
              <Link href={`/report/${completedSessionId}`} className="btn-primary flex-1 py-3 rounded-xl text-sm">
                View Report →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Error toast */}
      {error && (
        <div className="fixed bottom-6 right-6 bg-red-500/15 border border-red-500/30 rounded-xl p-4 text-red-300 text-sm animate-fade-in max-w-xs z-40">
          <div className="font-medium mb-1">⚠️ Issue</div>
          <div className="text-red-300/70 text-xs mb-2">{error}</div>
          <button onClick={handleRetry} className="text-xs text-indigo-300 underline">
            Retry listening
          </button>
        </div>
      )}
    </div>
  );
}
