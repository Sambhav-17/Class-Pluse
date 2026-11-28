import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  DoorOpen,
  FileCheck2,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Scan,
  Search,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ClassPulseProvider, useClassPulse, type NavSection } from './context/ClassPulseContext';
import { DashboardView } from './components/DashboardView';
import { LivePulsePanel } from './components/LivePulsePanel';
import { DoubtLabView } from './components/DoubtLabView';
import { StudentsAttendanceView } from './components/StudentsAttendanceView';
import { AssignmentsView } from './components/AssignmentsView';
import { LibraryArcadeView } from './components/LibraryArcadeView';
import { MeetingsCampusView } from './components/MeetingsCampusView';
import { AchievementsView, NoticesView } from './components/AchievementsNoticesView';
import { GeminiChatView } from './components/GeminiChatView';
import { Campus3DEntrance } from './components/Campus3DEntrance';
import { QuickDoubtWidget } from './components/QuickDoubtWidget';
import { CommandSearchModal, LoginModal } from './components/Modals';
import type { UserRole } from './types';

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
  student: [
    { id: 'dashboard', label: 'Home', Icon: LayoutDashboard },
    { id: 'pulse', label: 'Live Pulse', Icon: Activity },
    { id: 'assistant', label: 'AI Tutor', Icon: Bot },
    { id: 'doubts', label: 'Doubt Lab', Icon: HelpCircle },
    { id: 'assignments', label: 'Assignments', Icon: FileCheck2 },
    { id: 'library', label: 'Library', Icon: BookOpen },
    { id: 'arcade', label: 'Arcade', Icon: Gamepad2 },
    { id: 'achievements', label: 'Achievements', Icon: Award },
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
    refreshState,
  } = useClassPulse();

  const [show3DCampus, setShow3DCampus] = useState(true);
  const [campusInitialPhase, setCampusInitialPhase] = useState<'exterior' | 'corridor' | 'xray'>('exterior');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setLoginOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (loading && !state) {
    return (
      <div className="min-h-dvh bg-cp-bg flex items-center justify-center p-6">
        <div className="cp-card p-6 max-w-sm w-full text-center space-y-3">
          <div className="h-10 w-10 mx-auto rounded-xl cp-accent-bar grid place-items-center">
            <GraduationCap size={20} />
          </div>
          <p className="text-sm font-semibold text-cp-ink">Connecting to Bosscoder School of Technology...</p>
          <p className="text-xs text-cp-muted">Syncing Class 10A live engagement workspace</p>
        </div>
      </div>
    );
  }

  if (error && !state) {
    return (
      <div className="min-h-dvh bg-cp-bg flex items-center justify-center p-6">
        <div className="cp-card p-6 max-w-sm w-full text-center space-y-3">
          <AlertCircle size={24} className="mx-auto text-rose-600" />
          <p className="text-sm font-bold text-cp-ink">Unable to connect</p>
          <p className="text-xs text-cp-muted">{error}</p>
          <button
            type="button"
            onClick={refreshState}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary"
          >
            Retry connection
          </button>
        </div>
      </div>
    );
  }

  const navItems = NAV_BY_ROLE[currentUser.role] ?? NAV_BY_ROLE.teacher;
  const mobileBottomItems = navItems.slice(0, 4);
  const currentNavLabel = navItems.find((n) => n.id === activeSection)?.label ?? 'Dashboard';

  if (show3DCampus) {
    return (
      <>
        <Campus3DEntrance
          initialPhase={campusInitialPhase}
          onEnterSection={(section) => {
            setActiveSection(section);
            setShow3DCampus(false);
          }}
          onSkipToDashboard={() => {
            setActiveSection('dashboard');
            setShow3DCampus(false);
          }}
        />
        <div
          aria-live="polite"
          className="fixed bottom-36 md:bottom-20 right-4 z-50 flex flex-col gap-2 w-[min(92vw,340px)] pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto cp-card px-4 py-3 shadow-lg flex items-center gap-2.5 text-xs font-medium text-cp-ink"
            >
              {t.kind === 'err' ? (
                <AlertCircle size={16} className="text-rose-600 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" aria-hidden="true" />
              )}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
        <QuickDoubtWidget />
      </>
    );
  }

  return (
    <div className="min-h-dvh bg-cp-bg text-cp-ink flex">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Main navigation"
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-30 border-r border-cp-line bg-cp-surface transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-cp-line shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <span className="h-9 w-9 rounded-xl cp-accent-bar grid place-items-center shrink-0">
              <GraduationCap size={19} aria-hidden="true" />
            </span>
            {!sidebarCollapsed && (
              <div className="min-w-0 leading-tight">
                <span className="block font-display font-extrabold text-sm text-cp-ink truncate">
                  Bosscoder
                </span>
                <span className="block text-[10px] font-semibold text-cp-muted truncate">
                  School of Technology
                </span>
              </div>
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                title={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cp-primary'
                    : 'text-cp-muted hover:text-cp-ink hover:bg-cp-bg'
                }`}
              >
                <Icon size={18} className="shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-cp-line space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setCampusInitialPhase('exterior');
              setShow3DCampus(true);
            }}
            title="Enter 3D Campus & Corridor"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-cp-line bg-cp-raised text-xs font-semibold text-cp-ink hover:border-cp-ink/30 transition-colors"
          >
            <DoorOpen size={15} className="text-cp-primary shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">3D Campus &amp; Corridor</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setCampusInitialPhase('xray');
              setShow3DCampus(true);
            }}
            title="3D College X-Ray Building Model"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-cp-line bg-cp-raised text-xs font-semibold text-cp-ink hover:border-cp-ink/30 transition-colors"
          >
            <Scan size={15} className="text-sky-500 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">3D College X-Ray</span>}
          </button>

          {!sidebarCollapsed && (
            <div className="px-3 py-2 rounded-xl bg-cp-raised border border-cp-line text-xs">
              <div className="font-semibold text-cp-ink truncate">{currentUser.name}</div>
              <div className="text-cp-muted capitalize">
                {currentUser.role} · Class {currentUser.classId}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-cp-muted hover:text-cp-ink hover:bg-cp-bg transition-colors"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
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
        {/* Top Bar (3-zone contract: Brand/Context — Quick Nav/Search — Primary Action) */}
        <header className="sticky top-0 z-20 h-14 md:h-16 border-b border-cp-line bg-cp-surface/95 backdrop-blur-sm px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 -ml-2 rounded-lg text-cp-ink hover:bg-cp-bg"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-cp-ink whitespace-nowrap md:hidden">
                ClassPulse
              </span>
              <span className="hidden md:inline font-semibold text-cp-ink whitespace-nowrap">
                {currentNavLabel}
              </span>
              <span className="hidden sm:inline text-cp-muted" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline text-xs text-cp-muted truncate">
                Class 10A
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-6 text-xs font-medium text-cp-muted">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-cp-line bg-cp-bg text-cp-muted hover:text-cp-ink transition-colors whitespace-nowrap shrink-0"
            >
              <Search size={13} aria-hidden="true" />
              <span>Jump to room or student...</span>
              <span className="font-mono text-[11px] opacity-75">⌘K</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('assistant')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'assistant'
                  ? 'cp-accent-bar border-transparent'
                  : 'border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30'
              }`}
            >
              <Sparkles size={14} className={activeSection === 'assistant' ? '' : 'text-cp-primary'} aria-hidden="true" />
              <span>AI Assistant</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCampusInitialPhase('xray');
                setShow3DCampus(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30 transition-colors whitespace-nowrap shrink-0"
            >
              <Scan size={14} className="text-cp-primary" aria-hidden="true" />
              <span>3D X-Ray</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCampusInitialPhase('exterior');
                setShow3DCampus(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30 transition-colors whitespace-nowrap shrink-0"
            >
              <DoorOpen size={14} className="text-cp-primary" aria-hidden="true" />
              <span>3D Campus</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="p-2 rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30 transition-colors"
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 whitespace-nowrap shrink-0"
            >
              <LogIn size={14} aria-hidden="true" />
              <span>Switch Account</span>
            </button>
          </div>
        </header>

        {/* Workspace Toolbar: Role Quick Switcher + Live WebSocket Sync indicator */}
        <div className="border-b border-cp-line bg-cp-bg px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-cp-muted mr-1 hidden sm:inline">Preview role:</span>
            {(
              [
                { role: 'teacher', label: 'Teacher · Ms. Rao' },
                { role: 'student', label: 'Student · Aarav' },
                { role: 'parent', label: 'Parent · Neha' },
                { role: 'admin', label: 'Admin' },
              ] as const
            ).map((r) => (
              <button
                key={r.role}
                type="button"
                onClick={() => switchRole(r.role)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  currentUser.role === r.role
                    ? 'bg-cp-raised border border-cp-line text-cp-ink shadow-xs'
                    : 'text-cp-muted hover:text-cp-ink'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-cp-muted">
            <Radio
              size={13}
              className={
                wsStatus === 'connected'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600'
              }
              aria-hidden="true"
            />
            <span>
              {wsStatus === 'connected' ? 'Real-time sync active' : 'Reconnecting...'}
            </span>
          </div>
        </div>

        {/* Main Viewport */}
        <main id="main" className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-8 py-6 pb-24 md:pb-10">
          {activeSection === 'dashboard' && <DashboardView />}
          {activeSection === 'pulse' && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-medium text-cp-muted">Real-Time Classroom Engagement</p>
                <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
                  Live Pulse & Instant Polls
                </h1>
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
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (under 15% mobile sticky cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-cp-line bg-cp-surface/95 backdrop-blur-sm grid grid-cols-4"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.Icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                active ? 'text-cp-primary' : 'text-cp-muted'
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="truncate max-w-[76px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[82vw] bg-cp-surface border-r border-cp-line h-full p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-cp-line">
              <span className="font-display font-extrabold text-sm text-cp-ink">
                Bosscoder School of Technology
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-lg text-cp-muted"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCampusInitialPhase('exterior');
                  setShow3DCampus(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold border border-cp-line bg-cp-raised text-cp-ink"
              >
                <DoorOpen size={18} className="text-cp-primary" aria-hidden="true" />
                <span>Enter 3D Campus &amp; Corridor</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCampusInitialPhase('xray');
                  setShow3DCampus(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold border border-cp-line bg-cp-raised text-cp-ink mb-2"
              >
                <Scan size={18} className="text-sky-500" aria-hidden="true" />
                <span>3D College X-Ray Model</span>
              </button>

              {navItems.map((item) => {
                const Icon = item.Icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold ${
                      active ? 'bg-cp-primary' : 'text-cp-ink hover:bg-cp-bg'
                    }`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-36 md:bottom-20 right-4 z-50 flex flex-col gap-2 w-[min(92vw,340px)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto cp-card px-4 py-3 shadow-lg flex items-center gap-2.5 text-xs font-medium text-cp-ink"
          >
            {t.kind === 'err' ? (
              <AlertCircle size={16} className="text-rose-600 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" aria-hidden="true" />
            )}
            <span>{t.text}</span>
          </div>
        ))}
      </div>

      {/* Floating Quick Doubt Corner Widget (All Views) */}
      <QuickDoubtWidget />

      {/* Modals */}
      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpen3DCampus={() => {
          setCampusInitialPhase('exterior');
          setShow3DCampus(true);
        }}
        onOpenXRay={() => {
          setCampusInitialPhase('xray');
          setShow3DCampus(true);
        }}
      />
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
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
