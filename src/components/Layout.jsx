import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Megaphone,
  Home,
  PlusCircle,
  ClipboardList,
  ShieldCheck,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getInitials } from '../utils/formatters';

export default function Layout() {
  const { profile, isAdmin, isDemoMode, signOut, signInDemoAs } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/auth');
    } catch (err) {
      showToast(err.message || 'Failed to sign out.', 'error');
    }
  };

  const navItems = [
    { to: '/', label: 'Campus Feed', shortLabel: 'Feed', icon: Home, end: true },
    { to: '/submit', label: 'Raise Issue', shortLabel: 'Submit', icon: PlusCircle },
    { to: '/my-issues', label: 'My Issues', shortLabel: 'My Issues', icon: ClipboardList },
    ...(isAdmin
      ? [{ to: '/admin', label: 'Admin Dashboard', shortLabel: 'Admin', icon: ShieldCheck }]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-20 md:pb-8">
      {isDemoMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900">
          <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                <strong>Demo Mode (Local Storage):</strong> Add{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">VITE_SUPABASE_URL</code>{' '}
                and{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">VITE_SUPABASE_ANON_KEY</code>{' '}
                in <code className="font-mono">.env</code> to connect your live Supabase backend.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-amber-700 font-medium">Switch role:</span>
              <button
                type="button"
                onClick={() => signInDemoAs('student')}
                className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                  !isAdmin
                    ? 'bg-amber-900 text-white'
                    : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                }`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => {
                  signInDemoAs('admin');
                  navigate('/admin');
                }}
                className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                  isAdmin
                    ? 'bg-amber-900 text-white'
                    : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                }`}
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/20">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Campus<span className="text-brand-600">Voice</span>
              </span>
              <span className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-slate-400 -mt-1">
                Student Grievance &amp; Feedback
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* User Info & Sign Out */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl bg-slate-100/80 px-2.5 py-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
                {getInitials(profile?.full_name)}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-slate-800 max-w-[130px] truncate">
                  {profile?.full_name}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-600">
                  {profile?.role}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-rose-600 transition-colors"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
        <Outlet />
      </main>

      {/* Mobile-First Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      >
        <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} h-16`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                    isActive ? 'text-brand-600' : 'text-slate-500 hover:text-slate-800'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
