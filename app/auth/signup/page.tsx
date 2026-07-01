'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '', email: '', password: '', jobRole: '', experienceLevel: 'mid',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      router.push('/setup');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const experienceLevels = [
    { value: 'junior', label: '🌱 Junior', desc: '0-2 years' },
    { value: 'mid', label: '🚀 Mid-Level', desc: '2-5 years' },
    { value: 'senior', label: '⭐ Senior', desc: '5+ years' },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)' }} />
        <div className="absolute bottom-[-10%] left-[-5%] w-[400px] h-[400px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.1) 0%, transparent 70%)' }} />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center text-sm font-bold">AI</div>
            <span className="font-semibold text-xl">InterviewAI</span>
          </Link>
          <h1 className="text-3xl font-bold mb-2">Create your account</h1>
          <p className="text-white/50">Start practicing in under 2 minutes</p>
        </div>

        <div className="card glow-border">
          {/* Progress */}
          <div className="flex gap-2 mb-6">
            {[1, 2].map(s => (
              <div key={s} className={`h-1 flex-1 rounded-full transition-all duration-300 ${step >= s ? 'gradient-bg' : 'bg-white/10'}`} />
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {step === 1 && (
              <div className="space-y-4 animate-fade-in">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Full Name</label>
                  <input id="name" className="input-field" placeholder="Sarah Johnson" value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Email Address</label>
                  <input id="email" type="email" className="input-field" placeholder="sarah@example.com" value={form.email}
                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Password</label>
                  <input id="password" type="password" className="input-field" placeholder="Min. 6 characters" value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))} minLength={6} required />
                </div>
                <button type="button" onClick={() => {
                  if (!form.name || !form.email || !form.password) return;
                  setStep(2);
                }} className="btn-primary w-full py-3 rounded-xl">
                  Continue →
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5 animate-fade-in">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Job Role</label>
                  <input id="jobRole" className="input-field" placeholder="Software Engineer, Product Manager..." value={form.jobRole}
                    onChange={e => setForm(f => ({ ...f, jobRole: e.target.value }))} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-3">Experience Level</label>
                  <div className="grid grid-cols-3 gap-2">
                    {experienceLevels.map(l => (
                      <button key={l.value} type="button"
                        onClick={() => setForm(f => ({ ...f, experienceLevel: l.value }))}
                        className={`p-3 rounded-xl border text-center transition-all ${form.experienceLevel === l.value
                          ? 'border-indigo-500 bg-indigo-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-white/50 hover:border-white/20'
                          }`}>
                        <div className="text-lg mb-0.5">{l.label.split(' ')[0]}</div>
                        <div className="text-xs font-medium">{l.label.split(' ').slice(1).join(' ')}</div>
                        <div className="text-xs text-white/40">{l.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-300 text-sm">
                    {error}
                  </div>
                )}

                <div className="flex gap-3">
                  <button type="button" onClick={() => setStep(1)} className="btn-ghost flex-1 py-3 rounded-xl">
                    ← Back
                  </button>
                  <button type="submit" disabled={loading || !form.jobRole}
                    className="btn-primary flex-1 py-3 rounded-xl flex items-center justify-center gap-2">
                    {loading ? (
                      <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating...</>
                    ) : 'Create Account'}
                  </button>
                </div>
              </div>
            )}
          </form>

          <p className="text-center text-sm text-white/40 mt-5">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-indigo-400 hover:text-indigo-300 font-medium">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
