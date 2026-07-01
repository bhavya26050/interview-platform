'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function LandingPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const features = [
    { icon: '🎙️', title: 'Real Voice Conversations', desc: 'Speak naturally. The AI listens, understands, and responds to exactly what you said.' },
    { icon: '🧠', title: 'Adaptive Intelligence', desc: 'Weak answer? Expect a follow-up. Strong answer? The difficulty increases. Never scripted.' },
    { icon: '📊', title: 'Detailed Feedback Reports', desc: 'Get scored on communication, depth, structure, and self-awareness with specific examples.' },
    { icon: '🎯', title: '4 Interview Types', desc: 'Behavioral, Technical, System Design, and HR — each with a distinct AI interviewer persona.' },
  ];

  const interviewTypes = [
    { type: 'Behavioral', icon: '💬', color: 'from-violet-500 to-purple-600', desc: 'STAR structure & self-awareness' },
    { type: 'Technical', icon: '⚙️', color: 'from-blue-500 to-indigo-600', desc: 'Depth of knowledge & problem-solving' },
    { type: 'System Design', icon: '🏗️', color: 'from-cyan-500 to-blue-600', desc: 'Architecture & tradeoff thinking' },
    { type: 'HR / Culture Fit', icon: '🤝', color: 'from-emerald-500 to-teal-600', desc: 'Values, motivation & judgment' },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Hero */}
      <div className="relative min-h-screen flex flex-col">
        {/* Background gradient */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)' }} />
          <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)' }} />
          <div className="absolute top-[30%] right-[15%] w-[300px] h-[300px] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 70%)' }} />
        </div>

        {/* Navbar */}
        <nav className="relative z-10 flex items-center justify-between px-6 py-5 max-w-7xl mx-auto w-full">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center text-sm font-bold">AI</div>
            <span className="font-semibold text-lg">InterviewAI</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login" className="btn-ghost text-sm px-4 py-2">Sign In</Link>
            <Link href="/auth/signup" className="btn-primary text-sm px-5 py-2">Get Started Free</Link>
          </div>
        </nav>

        {/* Hero content */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 py-20">
          <div className={`transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-sm text-indigo-300 mb-8 glow-border">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              100% Free · No Credit Card Required
            </div>

            <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
              Practice Interviews<br />
              <span className="gradient-text">With Real AI Depth</span>
            </h1>

            <p className="text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
              Not a quiz. Not a chatbot. A genuine voice conversation with an AI interviewer
              that listens, follows up, challenges you, and adapts in real time.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link href="/auth/signup"
                className="btn-primary text-lg px-8 py-4 rounded-xl flex items-center gap-2">
                Start Your First Interview
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </Link>
              <Link href="/auth/login" className="btn-ghost text-lg px-8 py-4 rounded-xl">
                Sign In
              </Link>
            </div>
          </div>

          {/* Voice visualization preview */}
          <div className={`mt-16 transition-all duration-700 delay-200 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <div className="glass glow-border rounded-3xl p-8 max-w-md mx-auto">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full gradient-bg flex items-center justify-center text-sm font-bold">AI</div>
                <div>
                  <div className="text-sm font-medium">Alex · AI Interviewer</div>
                  <div className="text-xs text-indigo-300 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                    Speaking...
                  </div>
                </div>
              </div>
              <div className="flex items-end gap-1.5 h-12 justify-center mb-4">
                {[40,65,80,55,90,70,50,85,60,40,75,55].map((h, i) => (
                  <div key={i} className="wave-bar" style={{ height: `${h}%`, animationDelay: `${i * 0.08}s` }} />
                ))}
              </div>
              <p className="text-sm text-white/70 italic text-center">
                &ldquo;Tell me about a time you had to make a difficult decision under pressure. Walk me through the situation.&rdquo;
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-7xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">Not your typical mock interview</h2>
          <p className="text-white/50 text-lg">Built for candidates who want to actually improve</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f, i) => (
            <div key={i} className="card glass-hover animate-fade-in" style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="text-3xl mb-4">{f.icon}</div>
              <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Interview Types */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4">Choose your challenge</h2>
          <p className="text-white/50">Each type has a distinct AI persona and question strategy</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {interviewTypes.map((t, i) => (
            <Link key={i} href="/auth/signup"
              className="card glass-hover group cursor-pointer text-center">
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${t.color} flex items-center justify-center text-2xl mx-auto mb-4 transition-transform group-hover:scale-110`}>
                {t.icon}
              </div>
              <h3 className="font-semibold mb-1">{t.type}</h3>
              <p className="text-sm text-white/40">{t.desc}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="max-w-4xl mx-auto px-6 py-24 text-center">
        <div className="glass glow-border rounded-3xl p-12">
          <h2 className="text-4xl font-bold mb-4">Ready to practice?</h2>
          <p className="text-white/50 text-lg mb-8">
            Free forever. No credit card. Just you and an AI interviewer.
          </p>
          <Link href="/auth/signup" className="btn-primary text-lg px-10 py-4 rounded-xl inline-flex items-center gap-2">
            Start Practicing Now
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 text-center text-white/30 text-sm">
        <p>InterviewAI · Built with Gemini AI · 100% Free</p>
      </footer>
    </div>
  );
}
