import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  ClipboardCheck,
  Compass,
  DoorOpen,
  FileCheck2,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Keyboard,
  LayoutDashboard,
  Loader2,
  LogIn,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Scan,
  Search,
  Sparkles,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { assignmentStatus } from './lib/learning';
import { ClassPulseProvider, useClassPulse, readSectionFromHash, type NavSection } from './context/ClassPulseContext';
import { DashboardView } from './components/DashboardView';
import { LivePulsePanel } from './components/LivePulsePanel';
import { DoubtLabView } from './components/DoubtLabView';
import { StudentsAttendanceView } from './components/StudentsAttendanceView';
import { AssignmentsView } from './components/AssignmentsView';
import { LibraryArcadeView } from './components/LibraryArcadeView';
import { MeetingsCampusView } from './components/MeetingsCampusView';
import { AchievementsView, NoticesView } from './components/AchievementsNoticesView';
import { GeminiChatView } from './components/GeminiChatView';
import { QuickDoubtWidget } from './components/QuickDoubtWidget';
import { CommandSearchModal, ShortcutsModal } from './components/Modals';
import { ErrorBoundary, Toaster, useFocusTrap, useScrollLock } from './components/ui';
import type { UserRole } from './types';

// The sign-in page carries its own 3D scene; load it only when someone opens it.
const LoginPage = lazy(() => import('./components/login/LoginPage').then((m) => ({ default: m.LoginPage })));
// three.js and the 3D campus are ~800 kB; load them only when the 3D view opens.
const Campus3DEntrance = lazy(() =>
  import('./components/Campus3DEntrance').then((m) => ({ default: m.Campus3DEntrance }))
);

function Campus3DLoading() {
  return (
    <div className="fixed inset-0 grid place-items-center bg-cp-bg" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-center animate-cp-fade">
        <span className="h-12 w-12 rounded-2xl cp-accent-bar grid place-items-center shadow-cp">
          <Loader2 size={22} className="animate-spin" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-cp-ink">Loading the 3D campus…</p>
        <p className="text-xs text-cp-muted">Building classrooms, corridors and grounds</p>
      </div>
    </div>
  );
}

interface NavItem {
  id: NavSection;
  label: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  teacher: [
    { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'pulse', label: 'Live Pulse', Icon: Activity },
    { id: 'assistant', label: 'AI Assistant', Icon: Bot },
    { id: 'doubts', label: 'Doubt Lab', Icon: HelpCircle },
    { id: 'students', label: 'Students', Icon: Users },
    { id: 'attendance', label: 'Attendance', Icon: ClipboardCheck },
    { id: 'assignments', label: 'Assignments', Icon: FileCheck2 },
    { id: 'library', label: 'Library', Icon: BookOpen },
    { id: 'notices', label: 'Notices', Icon: Bell },
    { id: 'achievements', label: 'Achievements', Icon: Award },
    { id: 'meetings', label: 'Meetings', Icon: Calendar },
    { id: 'campus', label: 'Campus Rooms', Icon: Compass },
  ],
  // Learning-first order: the mobile bottom bar and 1–4 shortcuts land on the core loop.
  student: [
    { id: 'dashboard', label: 'Home', Icon: LayoutDashboard },
    { id: 'assignments', label: 'Assignments', Icon: FileCheck2 },
    { id: 'library', label: 'Lessons', Icon: BookOpen },
    { id: 'arcade', label: 'Practice', Icon: Gamepad2 },
    { id: 'achievements', label: 'Achievements', Icon: Award },
    { id: 'pulse', label: 'Live Pulse', Icon: Activity },
    { id: 'assistant', label: 'AI Tutor', Icon: Bot },
    { id: 'doubts', label: 'Doubt Lab', Icon: HelpCircle },
    { id: 'notices', label: 'Notices', Icon: Bell },
    { id: 'meetings', label: 'Meetings', Icon: Calendar },
    { id: 'campus', label: 'Campus Rooms', Icon: Compass },
  ],
  parent: [
    { id: 'dashboard', label: 'My Child', Icon: LayoutDashboard },
    { id: 'assistant', label: 'AI Advisor', Icon: Bot },
    { id: 'assignments', label: 'Work & Grades', Icon: FileCheck2 },
    { id: 'notices', label: 'Notices', Icon: Bell },
    { id: 'achievements', label: 'Achievements', Icon: Award },
    { id: 'meetings', label: 'Meetings', Icon: Calendar },
    { id: 'campus', label: 'Campus Rooms', Icon: Compass },
  ],
  admin: [
    { id: 'dashboard', label: 'Admin', Icon: LayoutDashboard },
    { id: 'pulse', label: 'Live Pulse', Icon: Activity },
    { id: 'assistant', label: 'AI Co-Pilot', Icon: Bot },
    { id: 'students', label: 'Students', Icon: Users },
    { id: 'attendance', label: 'Attendance', Icon: ClipboardCheck },
    { id: 'doubts', label: 'Doubt Lab', Icon: HelpCircle },
    { id: 'assignments', label: 'Assignments', Icon: FileCheck2 },
    { id: 'notices', label: 'Notices', Icon: Bell },
    { id: 'achievements', label: 'Achievements', Icon: Award },
    { id: 'meetings', label: 'Meetings', Icon: Calendar },
    { id: 'campus', label: 'Campus Rooms', Icon: Compass },
  ],
};

const ROLE_PREVIEWS = [
  { role: 'teacher', label: 'Teacher · Ms. Rao' },
  { role: 'student', label: 'Student · Aarav' },
  { role: 'parent', label: 'Parent · Neha' },
  { role: 'admin', label: 'Admin' },
] as const;

const BRAND = 'Bosscoder School of Technology';

function readBool(key: string, fallback: boolean) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

function writeBool(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // storage unavailable: preference just won't persist
  }
}

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function useOnlineStatus() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

function NavBadge({ count, collapsed }: { count: number; collapsed?: boolean }) {
  if (count <= 0) return null;
  const text = count > 9 ? '9+' : String(count);
  if (collapsed) {
    return (
      <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-cp-bad ring-2 ring-cp-surface" aria-hidden="true" />
    );
  }
  return (
    <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-cp-bad/12 text-cp-bad text-[11px] font-bold grid place-items-center tabular-nums">
      {text}
    </span>
  );
}

function MobileDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useFocusTrap<HTMLDivElement>(open);
  useScrollLock(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="md:hidden fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-cp-fade" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        tabIndex={-1}
        className="relative w-72 max-w-[84vw] bg-cp-surface border-r border-cp-line h-full flex flex-col shadow-cp-lg animate-cp-drawer outline-none"
      >
        {children}
      </div>
    </div>
  );
}

function ClassPulseWorkspace() {
  const {
    state,
    loading,
    error,
    currentUser,
    wsStatus,
    theme,
    toggleTheme,
    activeSection,
    setActiveSection,
    switchRole,
    toasts,
    dismissToast,
    refreshState,
  } = useClassPulse();

  // Deep links (e.g. /#/assignments) skip the 3D intro and land straight in the section.
  const [show3DCampus, setShow3DCampus] = useState(() => readSectionFromHash() === null);
  const [campusInitialPhase, setCampusInitialPhase] = useState<'exterior' | 'corridor' | 'xray'>('exterior');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => readBool('cp_sidebar_collapsed', false));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const closeLogin = useCallback(() => setLoginOpen(false), []);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const online = useOnlineStatus();
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  const navItems = NAV_BY_ROLE[currentUser.role] ?? NAV_BY_ROLE.teacher;
  const currentNavLabel = navItems.find((n) => n.id === activeSection)?.label ?? 'Dashboard';
  const allowedSections = useMemo(() => navItems.map((n) => n.id), [navItems]);

  const unreadNotices = useMemo(
    () => (state ? state.notices.filter((n) => !n.acknowledgedBy.includes(currentUser.id)).length : 0),
    [state, currentUser.id]
  );
  const openDoubts = useMemo(
    () =>
      state && (currentUser.role === 'teacher' || currentUser.role === 'admin')
        ? state.doubts.filter((d) => d.status === 'pending').length
        : 0,
    [state, currentUser.role]
  );
  const studentTodo = useMemo(() => {
    if (!state || currentUser.role !== 'student') return 0;
    return state.assignments.filter((a) => {
      const st = assignmentStatus(a, currentUser.id);
      return st === 'todo' || st === 'overdue' || st === 'resubmit';
    }).length;
  }, [state, currentUser.id, currentUser.role]);
  const badgeFor = (id: NavSection) =>
    id === 'notices' ? unreadNotices : id === 'doubts' ? openDoubts : id === 'assignments' ? studentTodo : 0;

  const open3D = useCallback((phase: 'exterior' | 'corridor' | 'xray') => {
    setCampusInitialPhase(phase);
    setShow3DCampus(true);
    setMobileMenuOpen(false);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((v) => {
      writeBool('cp_sidebar_collapsed', !v);
      return !v;
    });
  }, []);

  // Typing or following a #/section link while in the 3D view jumps into the workspace.
  useEffect(() => {
    const onHash = () => {
      if (readSectionFromHash()) setShow3DCampus(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // A role switch can leave the user on a section that role can't see.
  useEffect(() => {
    if (state && !allowedSections.includes(activeSection)) {
      setActiveSection('dashboard');
    }
  }, [state, allowedSections, activeSection, setActiveSection]);

  // Page title, scroll reset and focus management on section change.
  useEffect(() => {
    document.title = show3DCampus
      ? `3D Campus · ${BRAND}`
      : `${currentNavLabel} · ${BRAND}`;
  }, [currentNavLabel, show3DCampus]);

  useEffect(() => {
    if (show3DCampus) return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    mainRef.current?.focus({ preventScroll: true });
  }, [activeSection, show3DCampus]);

  // Global keyboard shortcuts.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      // A view that handles the key itself (e.g. quiz answers 1–4) calls preventDefault().
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (show3DCampus) return;

      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key.toLowerCase() === 't') {
        toggleTheme();
      } else if (e.key === '[') {
        toggleSidebar();
      } else if (/^[1-9]$/.test(e.key)) {
        const item = navItems[Number(e.key) - 1];
        if (item) setActiveSection(item.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navItems, setActiveSection, show3DCampus, toggleSidebar, toggleTheme]);

  const handleRetry = async () => {
    setRetrying(true);
    await refreshState();
    setRetrying(false);
  };

  if (loading && !state) {
    return (
      <div className="min-h-dvh bg-cp-bg flex items-center justify-center p-6" aria-busy="true">
        <div className="cp-card p-7 max-w-sm w-full text-center space-y-4 animate-cp-pop">
          <div className="h-12 w-12 mx-auto rounded-2xl cp-accent-bar grid place-items-center shadow-cp">
            <GraduationCap size={22} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-cp-ink">Connecting to {BRAND}…</p>
            <p className="text-xs text-cp-muted">Syncing Class 10A live engagement workspace</p>
          </div>
          <div className="space-y-2 pt-1" aria-hidden="true">
            <div className="cp-skeleton h-2.5 w-full" />
            <div className="cp-skeleton h-2.5 w-4/5 mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !state) {
    return (
      <div className="min-h-dvh bg-cp-bg flex items-center justify-center p-6">
        <div role="alert" className="cp-card p-7 max-w-sm w-full text-center space-y-3 animate-cp-pop">
          <span className="mx-auto h-12 w-12 rounded-2xl bg-cp-bad/10 text-cp-bad grid place-items-center">
            <AlertCircle size={22} aria-hidden="true" />
          </span>
          <h1 className="text-base font-bold text-cp-ink">Unable to connect</h1>
          <p className="text-sm text-cp-muted">
            {online ? error : 'You appear to be offline. Check your connection and try again.'}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-90 disabled:opacity-60"
          >
            {retrying ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />}
            {retrying ? 'Retrying…' : 'Retry connection'}
          </button>
        </div>
      </div>
    );
  }

  if (show3DCampus) {
    return (
      <>
        <ErrorBoundary
          label="The 3D campus"
          onExit={() => setShow3DCampus(false)}
          exitLabel="Open the dashboard instead"
        >
          <Suspense fallback={<Campus3DLoading />}>
          <Campus3DEntrance
            initialPhase={campusInitialPhase}
            onEnterSection={(section) => {
              setActiveSection(allowedSections.includes(section) ? section : 'dashboard');
              setShow3DCampus(false);
            }}
            onSkipToDashboard={() => {
              setActiveSection('dashboard');
              setShow3DCampus(false);
            }}
          />
          </Suspense>
        </ErrorBoundary>
        <Toaster toasts={toasts} onDismiss={dismissToast} />
        <QuickDoubtWidget />
      </>
    );
  }

  const mobileBottomItems = navItems.slice(0, 4);
  const moreActive = !mobileBottomItems.some((i) => i.id === activeSection);
  const syncOk = wsStatus === 'connected' && online;

  const secondaryBtn =
    'items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30 hover:bg-cp-surface whitespace-nowrap shrink-0';

  return (
    <div className="min-h-dvh bg-cp-bg text-cp-ink flex">
      <a href="#main" className="cp-skip-link">
        Skip to content
      </a>

      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Main navigation"
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 border-r border-cp-line bg-cp-surface transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center border-b border-cp-line shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            aria-label={`${BRAND} — go to dashboard`}
            className="flex items-center gap-2.5 min-w-0 text-left rounded-xl"
          >
            <span className="h-9 w-9 rounded-xl cp-accent-bar grid place-items-center shrink-0 shadow-cp">
              <GraduationCap size={19} aria-hidden="true" />
            </span>
            {!sidebarCollapsed && (
              <span className="min-w-0 leading-tight">
                <span className="block font-display font-extrabold text-sm text-cp-ink truncate">Bosscoder</span>
                <span className="block text-[11px] font-semibold text-cp-muted truncate">School of Technology</span>
              </span>
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5" aria-label="Sections">
          {navItems.map((item, i) => {
            const active = activeSection === item.id;
            const Icon = item.Icon;
            const badge = badgeFor(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={sidebarCollapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
                className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-cp-primary shadow-cp'
                    : 'text-cp-muted hover:text-cp-ink hover:bg-cp-raised'
                }`}
              >
                <Icon size={18} className="shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                {!active && <NavBadge count={badge} collapsed={sidebarCollapsed} />}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-cp-line space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => open3D('exterior')}
            title="Enter 3D Campus & Corridor"
            aria-label={sidebarCollapsed ? 'Enter 3D Campus & Corridor' : undefined}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-cp-line bg-cp-raised text-xs font-semibold text-cp-ink hover:border-cp-ink/30"
          >
            <DoorOpen size={15} className="text-cp-primary shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">3D Campus &amp; Corridor</span>}
          </button>

          <button
            type="button"
            onClick={() => open3D('xray')}
            title="3D College X-Ray Building Model"
            aria-label={sidebarCollapsed ? '3D College X-Ray Building Model' : undefined}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-cp-line bg-cp-raised text-xs font-semibold text-cp-ink hover:border-cp-ink/30"
          >
            <Scan size={15} className="text-cp-accent shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">3D College X-Ray</span>}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-cp-raised border border-cp-line text-xs text-left hover:border-cp-ink/30"
              aria-label={`Signed in as ${currentUser.name}. Switch account`}
            >
              <span className="h-7 w-7 rounded-full bg-cp-primary/12 text-cp-primary grid place-items-center font-bold shrink-0">
                {currentUser.name.charAt(0)}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-cp-ink truncate">{currentUser.name}</span>
                <span className="block text-cp-muted capitalize truncate">
                  {currentUser.role} · Class {currentUser.classId}
                </span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleSidebar}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-cp-muted hover:text-cp-ink hover:bg-cp-raised"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-keyshortcuts="["
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
            {!sidebarCollapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'md:pl-[74px]' : 'md:pl-[248px]'
        }`}
      >
        <header className="sticky top-0 z-20 h-14 md:h-16 border-b border-cp-line bg-cp-surface/90 backdrop-blur-md px-4 md:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 -ml-2 rounded-lg text-cp-ink hover:bg-cp-raised"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-cp-ink whitespace-nowrap md:hidden">ClassPulse</span>
              <span className="hidden md:inline font-semibold text-cp-ink truncate" aria-current="page">
                {currentNavLabel}
              </span>
              <span className="hidden xl:inline text-cp-muted" aria-hidden="true">
                /
              </span>
              <span className="hidden xl:inline text-xs text-cp-muted whitespace-nowrap">Class 10A</span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Search: full pill on large screens, icon elsewhere */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open quick search"
              aria-keyshortcuts="Meta+K Control+K /"
              className="hidden lg:inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl border border-cp-line bg-cp-bg text-xs text-cp-muted hover:text-cp-ink hover:border-cp-ink/30 whitespace-nowrap min-w-[220px]"
            >
              <Search size={14} aria-hidden="true" />
              <span className="flex-1 text-left">Jump to room or student…</span>
              <span className="cp-kbd">⌘K</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open quick search"
              className="lg:hidden p-2 rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
            >
              <Search size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('assistant')}
              aria-label="AI Assistant"
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 ${
                activeSection === 'assistant'
                  ? 'cp-accent-bar border-transparent'
                  : 'border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30'
              }`}
            >
              <Sparkles size={14} className={activeSection === 'assistant' ? '' : 'text-cp-primary'} aria-hidden="true" />
              <span className="hidden xl:inline">AI Assistant</span>
            </button>

            <button type="button" onClick={() => open3D('xray')} aria-label="Open 3D X-Ray model" className={`hidden xl:inline-flex ${secondaryBtn}`}>
              <Scan size={14} className="text-cp-primary" aria-hidden="true" />
              <span>3D X-Ray</span>
            </button>

            <button type="button" onClick={() => open3D('exterior')} aria-label="Open 3D campus" className={`hidden sm:inline-flex ${secondaryBtn}`}>
              <DoorOpen size={14} className="text-cp-primary" aria-hidden="true" />
              <span className="hidden xl:inline">3D Campus</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              aria-keyshortcuts="T"
              className="p-2 rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
            >
              {theme === 'light' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              aria-label="Switch account"
              className="inline-flex items-center gap-1.5 p-2 lg:px-3.5 lg:py-2 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-90 whitespace-nowrap shrink-0 shadow-cp"
            >
              <LogIn size={15} aria-hidden="true" />
              <span className="hidden lg:inline">Switch Account</span>
            </button>
          </div>
        </header>

        {!online && (
          <div role="status" className="bg-cp-warn/12 border-b border-cp-warn/30 text-cp-ink px-4 md:px-8 py-2 text-xs font-medium flex items-center gap-2 animate-cp-fade">
            <WifiOff size={14} className="text-cp-warn shrink-0" aria-hidden="true" />
            You’re offline. Changes won’t sync until your connection is back.
          </div>
        )}

        {/* Workspace toolbar: role preview + live sync status */}
        <div className="border-b border-cp-line bg-cp-bg/80 px-4 md:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
          <div role="group" aria-label="Preview role" className="flex items-center gap-1 overflow-x-auto -mx-1 px-1 [scrollbar-width:none]">
            <span className="text-xs text-cp-muted mr-1 hidden sm:inline whitespace-nowrap">Preview role:</span>
            {ROLE_PREVIEWS.map((r) => {
              const active = currentUser.role === r.role;
              return (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => switchRole(r.role)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap border ${
                    active
                      ? 'bg-cp-surface border-cp-line text-cp-ink shadow-cp'
                      : 'border-transparent text-cp-muted hover:text-cp-ink hover:bg-cp-surface/60'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-cp-muted shrink-0" role="status" aria-live="polite">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {syncOk && <span className="absolute inline-flex h-full w-full rounded-full bg-cp-good opacity-60 animate-ping" />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${syncOk ? 'bg-cp-good' : 'bg-cp-warn'}`} />
            </span>
            <span className="hidden sm:inline">{syncOk ? 'Real-time sync active' : online ? 'Reconnecting…' : 'Offline'}</span>
            <span className="sm:hidden">{syncOk ? 'Live' : 'Sync…'}</span>
          </div>
        </div>

        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 py-6 pb-28 md:pb-12 outline-none"
        >
          <ErrorBoundary
            resetKey={`${activeSection}-${currentUser.role}`}
            label={currentNavLabel}
            onExit={() => setActiveSection('dashboard')}
          >
            <div key={activeSection} className="animate-cp-in">
              {activeSection === 'dashboard' && <DashboardView />}
              {activeSection === 'pulse' && (
                <div className="space-y-6">
                  <div>
                    <p className="text-xs font-medium text-cp-muted">Real-Time Classroom Engagement</p>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">Live Pulse &amp; Instant Polls</h1>
                    <p className="text-sm text-cp-muted mt-1">
                      Every signal, poll vote, and question syncs instantaneously across all connected devices.
                    </p>
                  </div>
                  <LivePulsePanel />
                </div>
              )}
              {activeSection === 'assistant' && <GeminiChatView />}
              {activeSection === 'doubts' && <DoubtLabView />}
              {activeSection === 'students' && <StudentsAttendanceView mode="students" />}
              {activeSection === 'attendance' && <StudentsAttendanceView mode="attendance" />}
              {activeSection === 'assignments' && <AssignmentsView />}
              {activeSection === 'library' && <LibraryArcadeView mode="library" />}
              {activeSection === 'arcade' && <LibraryArcadeView mode="arcade" />}
              {activeSection === 'achievements' && <AchievementsView />}
              {activeSection === 'notices' && <NoticesView />}
              {activeSection === 'meetings' && <MeetingsCampusView mode="meetings" />}
              {activeSection === 'campus' && <MeetingsCampusView mode="campus" />}
            </div>
          </ErrorBoundary>
        </main>

        <footer className="hidden md:flex w-full max-w-[1280px] mx-auto px-6 lg:px-8 pb-6 items-center justify-between gap-4 text-xs text-cp-muted">
          <span>© {new Date().getFullYear()} {BRAND} · ClassPulse</span>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="inline-flex items-center gap-1.5 hover:text-cp-ink"
          >
            <Keyboard size={13} aria-hidden="true" />
            Keyboard shortcuts <span className="cp-kbd">?</span>
          </button>
        </footer>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-cp-line bg-cp-surface/95 backdrop-blur-md grid grid-cols-5 pb-[env(safe-area-inset-bottom)]"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.Icon;
          const active = activeSection === item.id;
          const badge = badgeFor(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative h-16 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                active ? 'text-cp-primary' : 'text-cp-muted'
              }`}
            >
              {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-cp-primary" aria-hidden="true" />}
              <span className="relative">
                <Icon size={19} aria-hidden="true" />
                {badge > 0 && !active && (
                  <span className="absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-cp-bad ring-2 ring-cp-surface" aria-hidden="true" />
                )}
              </span>
              <span className="truncate max-w-[70px]">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More sections"
          aria-expanded={mobileMenuOpen}
          className={`relative h-16 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
            moreActive ? 'text-cp-primary' : 'text-cp-muted'
          }`}
        >
          {moreActive && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-cp-primary" aria-hidden="true" />}
          <MoreHorizontal size={19} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile slide-over drawer */}
      <MobileDrawer open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)}>
        <div className="flex items-center justify-between gap-2 p-4 border-b border-cp-line">
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-lg cp-accent-bar grid place-items-center shrink-0">
              <GraduationCap size={16} aria-hidden="true" />
            </span>
            <span className="font-display font-extrabold text-sm text-cp-ink truncate">{BRAND}</span>
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            className="p-2 rounded-lg text-cp-muted hover:text-cp-ink hover:bg-cp-raised"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              type="button"
              onClick={() => open3D('exterior')}
              className="flex flex-col items-start gap-1.5 p-3 rounded-xl text-xs font-semibold border border-cp-line bg-cp-raised text-cp-ink"
            >
              <DoorOpen size={17} className="text-cp-primary" aria-hidden="true" />
              3D Campus
            </button>
            <button
              type="button"
              onClick={() => open3D('xray')}
              className="flex flex-col items-start gap-1.5 p-3 rounded-xl text-xs font-semibold border border-cp-line bg-cp-raised text-cp-ink"
            >
              <Scan size={17} className="text-cp-accent" aria-hidden="true" />
              3D X-Ray
            </button>
          </div>

          {navItems.map((item) => {
            const Icon = item.Icon;
            const active = activeSection === item.id;
            const badge = badgeFor(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold ${
                  active ? 'bg-cp-primary' : 'text-cp-ink hover:bg-cp-raised'
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
                {!active && <NavBadge count={badge} />}
              </button>
            );
          })}
        </div>
        <div className="p-3 border-t border-cp-line">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setLoginOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-cp-raised border border-cp-line text-xs text-left"
          >
            <span className="h-8 w-8 rounded-full bg-cp-primary/12 text-cp-primary grid place-items-center font-bold shrink-0">
              {currentUser.name.charAt(0)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-cp-ink truncate">{currentUser.name}</span>
              <span className="block text-cp-muted capitalize">{currentUser.role} · Switch account</span>
            </span>
            <LogIn size={15} className="text-cp-muted" aria-hidden="true" />
          </button>
        </div>
      </MobileDrawer>

      <Toaster toasts={toasts} onDismiss={dismissToast} />
      <QuickDoubtWidget />

      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpen3DCampus={() => open3D('exterior')}
        onOpenXRay={() => open3D('xray')}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        allowedSections={allowedSections}
      />
      {loginOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[80] grid place-items-center bg-[#f6f7fb]" role="status">
              <Loader2 size={22} className="animate-spin text-cp-primary" aria-label="Loading sign-in" />
            </div>
          }
        >
          <LoginPage open={loginOpen} onClose={closeLogin} />
        </Suspense>
      )}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} navLabels={navItems.map((n) => n.label)} />
    </div>
  );
}

export default function App() {
  return (
    <ClassPulseProvider>
      <ClassPulseWorkspace />
    </ClassPulseProvider>
  );
}
