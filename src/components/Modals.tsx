import React, { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap,
  KeyRound,
  LogIn,
  Presentation,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useClassPulse, type NavSection } from '../context/ClassPulseContext';

const DEMO_ACCOUNTS = [
  { label: 'Student · Aarav', email: 'aarav@classpulse.dev', Icon: GraduationCap },
  { label: 'Teacher · Ms. Rao', email: 'teacher@classpulse.dev', Icon: Presentation },
  { label: 'Parent · Neha', email: 'parent@classpulse.dev', Icon: Users },
  { label: 'Admin', email: 'admin@classpulse.dev', Icon: Shield },
];

export function LoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { loginWithCredentials } = useClassPulse();
  const [email, setEmail] = useState('teacher@classpulse.dev');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showHint, setShowHint] = useState(false);

  if (!open) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      await loginWithCredentials(email, password);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('demo1234');
    setSubmitting(true);
    setErr(null);
    try {
      await loginWithCredentials(demoEmail, 'demo1234');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sign in to ClassPulse"
        className="relative w-full max-w-md cp-card p-6 md:p-7 space-y-5 shadow-xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in"
          className="absolute right-4 top-4 p-2 rounded-lg text-cp-muted hover:text-cp-ink hover:bg-cp-surface"
        >
          <X size={18} />
        </button>

        <div>
          <p className="text-xs font-semibold text-cp-primary">Bosscoder School of Technology</p>
          <h2 className="text-xl font-extrabold text-cp-ink mt-1">Sign in to Campus Portal</h2>
          <p className="text-xs text-cp-muted mt-1">
            Students, teachers, parents and admins. Use your account or pick a demo role below.
          </p>
        </div>

        <form onSubmit={handleSignIn} className="space-y-3.5">
          <label className="block text-xs font-semibold text-cp-muted">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@school.edu"
              className="mt-1 w-full px-3.5 py-2.5 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
            />
          </label>
          <label className="block text-xs font-semibold text-cp-muted">
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full px-3.5 py-2.5 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
            />
          </label>

          {err && (
            <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
              {err}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-95 disabled:opacity-50"
          >
            <LogIn size={16} aria-hidden="true" />
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>

          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-cp-primary"
          >
            <KeyRound size={13} aria-hidden="true" />
            Forgot password?
          </button>

          {showHint && (
            <p className="text-xs text-cp-muted bg-cp-surface border border-cp-line rounded-xl p-3">
              Every demo account uses the password{' '}
              <strong className="text-cp-ink font-mono">demo1234</strong>.
            </p>
          )}
        </form>

        <div>
          <div className="flex items-center gap-3 text-xs text-cp-muted font-semibold mb-3">
            <span className="h-px flex-1 bg-cp-line" />
            <span>Demo accounts</span>
            <span className="h-px flex-1 bg-cp-line" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.Icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemo(acc.email)}
                  className="inline-flex items-center gap-2 px-3 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:border-cp-ink/30 text-cp-ink text-left"
                >
                  <Icon size={15} className="text-cp-primary shrink-0" aria-hidden="true" />
                  <span className="truncate">{acc.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CommandSearchModal({
  open,
  onClose,
  onOpen3DCampus,
  onOpenXRay,
}: {
  open: boolean;
  onClose: () => void;
  onOpen3DCampus?: () => void;
  onOpenXRay?: () => void;
}) {
  const { state, setActiveSection } = useClassPulse();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const results = useMemo(() => {
    if (!state) return [];
    const q = query.trim().toLowerCase();
    const items: Array<{ label: string; sub: string; section?: NavSection; action?: () => void }> = [
      { label: '3D College X-Ray Model (8 Levels)', sub: 'Ghosted, Dollhouse & Cutout views', action: onOpenXRay },
      { label: '3D Campus & School Corridor', sub: 'Interactive 3D walk-in campus', action: onOpen3DCampus },
      { label: 'Gemini AI Academic & Campus Chat', sub: 'Multi-turn tutor, co-pilot & 3D guide', section: 'assistant' },
      { label: 'Dashboard Overview', sub: 'Workspace home', section: 'dashboard' },
      { label: 'Live Pulse & Polls', sub: 'Real-time student understanding', section: 'pulse' },
      { label: 'Doubt Lab & FAQ', sub: 'Questions & confusion heatmap', section: 'doubts' },
      { label: 'Achievements & Milestones', sub: 'Badges, streak & 84-day grid', section: 'achievements' },
      { label: 'Notice Board & Circulars', sub: 'Official school & class notices', section: 'notices' },
      { label: 'Students Roster (Class 10A)', sub: '25 students · progress & flags', section: 'students' },
      { label: 'Attendance Roll Call', sub: 'Present, late & absent tracking', section: 'attendance' },
      { label: 'Assignments & Grading', sub: 'Worksheets & feedback', section: 'assignments' },
      { label: 'Library & Lecture Notes', sub: 'Concept guides', section: 'library' },
      { label: 'Learning Arcade', sub: 'Daily challenge & binary search', section: 'arcade' },
      { label: 'Meetings & Live Classes', sub: 'Schedule & PTM rooms', section: 'meetings' },
      { label: 'Campus Rooms Directory', sub: 'All 7 ClassPulse spaces', section: 'campus' },
    ];

    state.notices.forEach((n) => {
      items.push({ label: n.title, sub: `Notice · ${n.category}`, section: 'notices' });
    });

    state.doubts.forEach((d) => {
      items.push({ label: d.title, sub: `Doubt · ${d.subject} · ${d.topic}`, section: 'doubts' });
    });

    state.students.forEach((s) => {
      items.push({ label: s.name, sub: `Student · ${s.roll} · ${s.average}% avg`, section: 'students' });
    });

    if (!q) return items.slice(0, 12);
    return items
      .filter((i) => `${i.label} ${i.sub}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [state, query, onOpen3DCampus, onOpenXRay]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        className="relative w-full max-w-lg cp-card overflow-hidden shadow-xl"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-cp-line">
          <Search size={16} className="text-cp-muted shrink-0" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a room, notice, achievement, or student..."
            className="flex-1 bg-transparent text-sm text-cp-ink focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-mono text-cp-muted px-2 py-1 rounded border border-cp-line"
          >
            Esc
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-cp-line">
          {results.length === 0 ? (
            <p className="p-6 text-center text-xs text-cp-muted">No matching results.</p>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() => {
                  if (item.action) item.action();
                  else if (item.section) setActiveSection(item.section);
                  onClose();
                }}
                className="w-full px-4 py-3 text-left hover:bg-cp-surface transition-colors flex items-center justify-between gap-3"
              >
                <span className="text-sm font-medium text-cp-ink truncate">{item.label}</span>
                <span className="text-xs text-cp-muted shrink-0">{item.sub}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
