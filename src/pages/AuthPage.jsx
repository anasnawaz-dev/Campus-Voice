import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Megaphone, Mail, Lock, User, ArrowRight, ShieldCheck, CheckCircle2, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { isCollegeEmail } from '../constants/issues';

export default function AuthPage() {
  const { user, profile, loading, isDemoMode, signIn, signUp, signInDemoAs } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationSent, setConfirmationSent] = useState(false);

  if (!loading && user && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setConfirmationSent(false);

    const trimmedEmail = email.trim().toLowerCase();

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (!isCollegeEmail(trimmedEmail)) {
        setErrorMsg(
          'Please use your official college email address (e.g., name@university.edu or name@college.ac.in).'
        );
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn({ email: trimmedEmail, password });
        showToast('Welcome back to CampusVoice!', 'success');
      } else {
        const res = await signUp({
          email: trimmedEmail,
          password,
          fullName: fullName.trim(),
        });
        if (res.needsEmailConfirmation) {
          setConfirmationSent(true);
          showToast('Verification email sent! Check your college inbox.', 'success');
        } else {
          showToast('Account created! Welcome to CampusVoice.', 'success');
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-brand-50/40 to-slate-100 flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Value Prop */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2 shadow-sm border border-slate-200/80">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Megaphone className="h-4 w-4" />
            </div>
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              Campus<span className="text-brand-600">Voice</span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Speak up for a better campus,{' '}
            <span className="text-brand-600">track every resolution.</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto lg:mx-0 leading-relaxed">
            Report hostel, WiFi, mess, library, or academic issues in seconds. Upvote problems
            affecting you, discuss solutions, and follow transparent admin progress from submission
            to resolution.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left pt-2">
            {[
              { title: 'Anonymous Option', desc: 'Raise sensitive concerns safely' },
              { title: 'Me Too Upvotes', desc: 'Prioritize urgent campus needs' },
              { title: 'Live Statuses', desc: 'Submitted to Resolved tracking' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5 shadow-sm"
              >
                <p className="text-xs font-bold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/60">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setConfirmationSent(false);
                }}
                className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                  setConfirmationSent(false);
                }}
                className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Student Sign Up
              </button>
            </div>

            {confirmationSent ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                <CheckCircle2 className="h-9 w-9 text-emerald-600 mx-auto" />
                <h2 className="text-base font-bold text-emerald-950">Check your college email</h2>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  We sent a confirmation link to <strong>{email}</strong>. Click the link to
                  activate your CampusVoice account, then sign in.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setConfirmationSent(false);
                  }}
                  className="mt-2 inline-flex items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="fullName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="fullName"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g., Priya Nair"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    College Email
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  {mode === 'signup' && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Use your institutional email (.edu, .ac.*, etc.)
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 hover:bg-brand-700 transition-all disabled:opacity-60"
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'login'
                    ? 'Sign In to CampusVoice'
                    : 'Create Student Account'}
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            )}

            {isDemoMode && (
              <div className="mt-6 pt-5 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  <span>Quick Demo Access (No Supabase keys configured yet)</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => signInDemoAs('student')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <User className="h-3.5 w-3.5 text-brand-600" />
                    Demo Student
                  </button>
                  <button
                    type="button"
                    onClick={() => signInDemoAs('admin')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                    Demo Admin
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
