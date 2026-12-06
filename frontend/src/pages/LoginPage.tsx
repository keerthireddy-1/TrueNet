import React, { useEffect, useState } from 'react';
import { ArrowRight, Lock, Mail, MessageSquare, Network, ShieldCheck, X } from 'lucide-react';

type Role = 'User' | 'Investigator';

const USERS = [
  { email: 'user@truenet.com', password: 'User@123', role: 'User' as Role },
  { email: 'investigator@truenet.com', password: 'Invest@123', role: 'Investigator' as Role },
];

const ROLE_INFO = {
  User: {
    title: 'User',
    heading: 'Misinformation Checker',
    description: 'Paste an article, message or link and check if it looks misleading.',
    icon: MessageSquare,
    tint: 'bg-emerald-50 border-emerald-200 text-emerald-600',
  },
  Investigator: {
    title: 'Investigator',
    heading: 'CrimeGraph AI',
    description: 'Open the investigation dashboard: cases, leads, networks and evidence.',
    icon: Network,
    tint: 'bg-brand-50 border-brand-200 text-brand-600',
  },
};

interface LoginPageProps {
  onLogin: (role: string, email: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const openDialog = (role: Role) => {
    setEmail('');
    setPassword('');
    setError('');
    setSelectedRole(role);
  };

  const closeDialog = () => setSelectedRole(null);

  // Close the dialog with the Escape key
  useEffect(() => {
    if (!selectedRole) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRole(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedRole]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;

    const account = USERS.find(
      (u) => u.email === email.trim().toLowerCase() && u.password === password
    );

    if (!account) {
      setError('Incorrect email or password');
      return;
    }
    if (account.role !== selectedRole) {
      const other = account.role === 'User' ? 'User' : 'Investigator';
      setError(`This account belongs to the ${other} login. Please close this box and use the ${other} card.`);
      return;
    }

    setError('');
    onLogin(account.role, account.email);
  };

  const info = selectedRole ? ROLE_INFO[selectedRole] : null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F0F4F8] p-6 font-sans text-slate-800">
      <div className="flex items-center space-x-2.5 mb-3">
        <div className="w-11 h-11 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-600">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <span className="text-2xl font-bold text-slate-900 tracking-tight">TrueNet</span>
      </div>
      <p className="text-sm text-slate-500 mb-8">Choose how you want to sign in</p>

      <div className="grid gap-5 sm:grid-cols-2 w-full max-w-2xl">
        {(Object.keys(ROLE_INFO) as Role[]).map((role) => {
          const r = ROLE_INFO[role];
          const Icon = r.icon;
          return (
            <button
              key={role}
              onClick={() => openDialog(role)}
              className="group text-left bg-white rounded-2xl border border-slate-200 shadow-card p-6 hover:border-brand-400 hover:shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            >
              <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${r.tint}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {r.title}
              </div>
              <div className="text-lg font-bold text-slate-900">{r.heading}</div>
              <p className="text-sm text-slate-500 mt-1 leading-relaxed">{r.description}</p>
              <div className="mt-4 inline-flex items-center space-x-1 text-sm font-semibold text-brand-600">
                <span>Sign in</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Sign-in dialog */}
      {selectedRole && info && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={closeDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${info.title} sign in`}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-8"
          >
            <button
              onClick={closeDialog}
              aria-label="Close"
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>

            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${info.tint}`}>
              <info.icon className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-4">{info.title} sign in</h2>
            <p className="text-sm text-slate-500 mt-0.5">Continue to {info.heading}.</p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="email"
                    type="email"
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold py-2.5 transition-colors"
              >
                Sign in
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;