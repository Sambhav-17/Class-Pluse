import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  ClassroomState,
  NoticeCategory,
  PulseSignalType,
  RewardResult,
  ServerEvent,
  UserAccount,
  UserRole,
} from '../types';

export type NavSection =
  | 'dashboard'
  | 'pulse'
  | 'assistant'
  | 'doubts'
  | 'students'
  | 'attendance'
  | 'assignments'
  | 'library'
  | 'arcade'
  | 'achievements'
  | 'notices'
  | 'meetings'
  | 'campus';

export interface ToastItem {
  id: string;
  text: string;
  kind: 'ok' | 'info' | 'err';
  duration: number;
}

export interface ArcadeResult {
  correct: number;
  total: number;
  practice: boolean;
  reward: RewardResult | null;
}

/** "+15 XP · +5 coins" */
export function formatReward(reward: Pick<RewardResult, 'coins' | 'xp'>) {
  const parts: string[] = [];
  if (reward.xp) parts.push(`+${reward.xp} XP`);
  if (reward.coins) parts.push(`+${reward.coins} coins`);
  return parts.join(' · ');
}

export const NAV_SECTIONS: readonly NavSection[] = [
  'dashboard',
  'pulse',
  'assistant',
  'doubts',
  'students',
  'attendance',
  'assignments',
  'library',
  'arcade',
  'achievements',
  'notices',
  'meetings',
  'campus',
];

function isNavSection(value: string): value is NavSection {
  return (NAV_SECTIONS as readonly string[]).includes(value);
}

/** Reads "#/pulse" (or legacy "#pulse") from the URL. */
export function readSectionFromHash(): NavSection | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  return isNavSection(raw) ? raw : null;
}

interface ClassPulseContextValue {
  state: ClassroomState | null;
  loading: boolean;
  error: string | null;
  currentUser: UserAccount;
  wsStatus: 'connected' | 'connecting' | 'reconnecting';
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  switchRole: (role: UserRole) => void;
  loginWithCredentials: (email: string, password: string, remember?: boolean) => Promise<UserAccount>;
  registerAccount: (name: string, email: string, password: string, remember?: boolean) => Promise<UserAccount>;
  toasts: ToastItem[];
  notify: (text: string, kind?: 'ok' | 'info' | 'err') => void;
  dismissToast: (id: string) => void;
  sendPulseSignal: (signal: PulseSignalType, note?: string) => Promise<boolean>;
  updateLiveSession: (patch: { title?: string; topic?: string; subjectId?: string; active?: boolean }) => Promise<boolean>;
  resetLivePulse: () => Promise<boolean>;
  launchPoll: (payload: { question: string; topic: string; subjectId: string; options: string[] }) => Promise<boolean>;
  closePoll: () => Promise<boolean>;
  votePoll: (optionIndex: number) => Promise<boolean>;
  submitDoubt: (payload: { title: string; body: string; subjectId: string; topic: string; priority: 'normal' | 'exam-soon' }) => Promise<boolean>;
  replyToDoubt: (doubtId: string, replyText: string) => Promise<boolean>;
  updateDoubtStatus: (doubtId: string, status: 'pending' | 'reviewing' | 'answered') => Promise<boolean>;
  upvoteDoubt: (doubtId: string) => Promise<boolean>;
  promoteDoubtToFaq: (doubtId: string) => Promise<boolean>;
  upvoteFaq: (faqId: string) => Promise<boolean>;
  createAssignment: (payload: { title: string; description: string; subjectId: string; maxMarks: number; dueDays: number }) => Promise<boolean>;
  submitAssignment: (assignmentId: string, text: string) => Promise<boolean>;
  gradeSubmission: (assignmentId: string, submissionId: string, marks: number, feedback: string, status: 'graded' | 'resubmit') => Promise<boolean>;
  markAttendance: (studentId: string, status: 'present' | 'late' | 'absent') => Promise<boolean>;
  postAnnouncement: (text: string, pinned: boolean) => Promise<boolean>;
  postNotice: (payload: { title: string; body: string; category: NoticeCategory; urgent: boolean; pinned: boolean }) => Promise<boolean>;
  acknowledgeNotice: (noticeId: string) => Promise<boolean>;
  completeLesson: (lessonId: string) => Promise<boolean>;
  completeArcade: (answers: number[]) => Promise<ArcadeResult | null>;
  claimGameReward: (coinsEarned: number, xpEarned: number) => Promise<boolean>;
  toggleMeetingLive: (meetingId: string) => Promise<boolean>;
  refreshState: () => Promise<void>;
}

const FALLBACK_USER: UserAccount = {
  id: 'u26',
  name: 'Ananya Rao',
  email: 'teacher@classpulse.dev',
  role: 'teacher',
  classId: '10A',
  coins: 0,
  xp: 0,
  streak: 0,
  activeToday: true,
};

const ClassPulseContext = createContext<ClassPulseContextValue | null>(null);

export function useClassPulse() {
  const ctx = useContext(ClassPulseContext);
  if (!ctx) throw new Error('useClassPulse must be used inside ClassPulseProvider');
  return ctx;
}

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: options?.body ? { 'content-type': 'application/json' } : undefined,
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

export function ClassPulseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ClassroomState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() => {
    try {
      // "Remember me" uses localStorage; otherwise the choice lasts for this tab only.
      return localStorage.getItem('cp_account_id') || sessionStorage.getItem('cp_account_id') || 'u26';
    } catch {
      return 'u26';
    }
  });
  const [wsStatus, setWsStatus] = useState<'connected' | 'connecting' | 'reconnecting'>('connecting');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('cp_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [activeSection, setActiveSectionState] = useState<NavSection>(
    () => readSectionFromHash() ?? 'dashboard'
  );

  // Keep the URL hash in sync so sections are linkable, survive refresh and
  // work with the browser Back/Forward buttons.
  const setActiveSection = useCallback((section: NavSection) => {
    setActiveSectionState(section);
    const next = `#/${section}`;
    if (window.location.hash !== next) {
      window.history.pushState(null, '', next);
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      const fromHash = readSectionFromHash();
      setActiveSectionState(fromHash ?? 'dashboard');
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const selectedAccountIdRef = useRef(selectedAccountId);
  selectedAccountIdRef.current = selectedAccountId;

  const notify = useCallback((text: string, kind: 'ok' | 'info' | 'err' = 'ok') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const duration = kind === 'err' ? 6500 : 4000;
    setToasts((prev) => {
      // Collapse identical consecutive messages instead of stacking duplicates.
      const withoutDupes = prev.filter((t) => !(t.text === text && t.kind === kind));
      return [...withoutDupes.slice(-3), { id, text, kind, duration }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  /** Toasts what a learning action earned, plus any achievements it unlocked. */
  const celebrate = useCallback(
    (message: string, reward: RewardResult | null | undefined) => {
      const earned = reward ? formatReward(reward) : '';
      notify(earned ? `${message} · ${earned}` : message, 'ok');
      reward?.unlocked.forEach((title) => notify(`Achievement unlocked: ${title}`, 'ok'));
    },
    [notify]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#080c16' : '#f3f6fb');
    try {
      localStorage.setItem('cp_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const data = await apiJson<ClassroomState>('/api/state');
      setState(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ClassPulse state');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (!disposed) setWsStatus('connected');
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as ServerEvent;
          if (msg.type === 'state:sync') {
            setState(msg.payload);
            setLoading(false);
            return;
          }
          setState((prev) => {
            if (!prev) return prev;
            switch (msg.type) {
              case 'pulse:updated':
                return {
                  ...prev,
                  liveSession: msg.payload.liveSession,
                  connectedCount: msg.payload.connectedCount,
                };
              case 'poll:updated':
                return {
                  ...prev,
                  livePoll: msg.payload.livePoll,
                  pollHistory: msg.payload.pollHistory,
                };
              case 'doubts:updated':
                return {
                  ...prev,
                  doubts: msg.payload.doubts,
                  faq: msg.payload.faq,
                };
              case 'assignments:updated':
                return {
                  ...prev,
                  assignments: msg.payload.assignments,
                };
              case 'students:updated':
                return {
                  ...prev,
                  students: msg.payload.students,
                };
              case 'announcements:updated':
                return {
                  ...prev,
                  announcements: msg.payload.announcements,
                };
              case 'notices:updated':
                return {
                  ...prev,
                  notices: msg.payload.notices,
                };
              case 'achievements:updated':
                return {
                  ...prev,
                  achievements: msg.payload.achievements,
                  activityDays: msg.payload.activityDays,
                };
              case 'accounts:updated':
                return {
                  ...prev,
                  accounts: msg.payload.accounts,
                };
              case 'meetings:updated':
                return {
                  ...prev,
                  meetings: msg.payload.meetings,
                };
              case 'library:updated':
                return {
                  ...prev,
                  library: msg.payload.library,
                };
              case 'presence:updated':
                return {
                  ...prev,
                  connectedCount: msg.payload.connectedCount,
                };
              default:
                return prev;
            }
          });
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsStatus('reconnecting');
        reconnectTimer = setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  const currentUser = useMemo(() => {
    if (!state) return FALLBACK_USER;
    return state.accounts.find((a) => a.id === selectedAccountId) ?? state.accounts[0] ?? FALLBACK_USER;
  }, [state, selectedAccountId]);

  // Tell a student the moment a teacher grades or returns their work.
  const lastSubStatusRef = useRef<{ id: string; map: Map<string, string> } | null>(null);
  useEffect(() => {
    if (!state || currentUser.role !== 'student') {
      lastSubStatusRef.current = null;
      return;
    }
    const map = new Map<string, string>();
    state.assignments.forEach((a) => {
      const sub = a.submissions.find((s) => s.studentId === currentUser.id);
      if (sub) map.set(a.id, sub.status);
    });
    const prev = lastSubStatusRef.current;
    if (prev && prev.id === currentUser.id) {
      state.assignments.forEach((a) => {
        const before = prev.map.get(a.id);
        const now = map.get(a.id);
        if (!now || before === now) return;
        const sub = a.submissions.find((s) => s.studentId === currentUser.id);
        if (now === 'graded') notify(`“${a.title}” was graded: ${sub?.marks ?? 0}/${a.maxMarks}`, 'ok');
        if (now === 'resubmit') notify(`Your teacher asked you to revise “${a.title}”`, 'info');
      });
    }
    lastSubStatusRef.current = { id: currentUser.id, map };
  }, [state, currentUser.id, currentUser.role, notify]);

  // Celebrate level-ups (200 XP per level) for the signed-in student.
  const lastLevelRef = useRef<{ id: string; level: number } | null>(null);
  useEffect(() => {
    if (!state || currentUser.role !== 'student') {
      lastLevelRef.current = null;
      return;
    }
    const level = Math.floor(currentUser.xp / 200) + 1;
    const prev = lastLevelRef.current;
    if (prev && prev.id === currentUser.id && level > prev.level) {
      notify(`Level up! You reached level ${level}`, 'ok');
    }
    lastLevelRef.current = { id: currentUser.id, level };
  }, [state, currentUser.id, currentUser.role, currentUser.xp, notify]);

  const switchRole = useCallback(
    (role: UserRole) => {
      const target = state?.accounts.find((a) => a.role === role);
      if (target) {
        setSelectedAccountId(target.id);
        try {
          localStorage.setItem('cp_account_id', target.id);
        } catch {
          // ignore
        }
        setActiveSection('dashboard');
        notify(`Switched to ${target.name} (${role})`, 'info');
      }
    },
    [state, notify, setActiveSection]
  );

  const rememberAccount = useCallback((id: string, remember: boolean) => {
    try {
      if (remember) {
        localStorage.setItem('cp_account_id', id);
        sessionStorage.removeItem('cp_account_id');
      } else {
        sessionStorage.setItem('cp_account_id', id);
        localStorage.removeItem('cp_account_id');
      }
    } catch {
      // storage unavailable: the account still applies for this page load
    }
  }, []);

  const loginWithCredentials = useCallback(
    async (email: string, password: string, remember = true) => {
      const res = await apiJson<{ user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSelectedAccountId(res.user.id);
      rememberAccount(res.user.id, remember);
      setActiveSection('dashboard');
      notify(`Signed in as ${res.user.name}`, 'ok');
      return res.user;
    },
    [notify, setActiveSection, rememberAccount]
  );

  const registerAccount = useCallback(
    async (name: string, email: string, password: string, remember = true) => {
      const res = await apiJson<{ user: UserAccount }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      // The broadcast that adds the account may arrive after this response,
      // so merge it in now to avoid briefly falling back to another account.
      setState((prev) =>
        prev && !prev.accounts.some((a) => a.id === res.user.id)
          ? { ...prev, accounts: [...prev.accounts, res.user] }
          : prev
      );
      setSelectedAccountId(res.user.id);
      rememberAccount(res.user.id, remember);
      setActiveSection('dashboard');
      notify(`Welcome to ClassPulse, ${res.user.name.split(' ')[0]}!`, 'ok');
      return res.user;
    },
    [notify, setActiveSection, rememberAccount]
  );

  const sendPulseSignal = useCallback(
    async (signal: PulseSignalType, note?: string) => {
      try {
        await apiJson('/api/pulse/signal', {
          method: 'POST',
          body: JSON.stringify({
            studentId: currentUser.role === 'student' ? currentUser.id : 'u1',
            signal,
            note,
          }),
        });
        const labels: Record<PulseSignalType, string> = {
          'got-it': 'Marked "Got it" in live session',
          'need-example': 'Requested another example',
          'slow-down': 'Sent pace check: Slow down',
          lost: 'Signaled need help to Ms. Rao',
        };
        notify(labels[signal], 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to send pulse', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const updateLiveSession = useCallback(
    async (patch: { title?: string; topic?: string; subjectId?: string; active?: boolean }) => {
      try {
        await apiJson('/api/pulse/session', {
          method: 'POST',
          body: JSON.stringify(patch),
        });
        notify('Live session updated', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update session', 'err');
        return false;
      }
    },
    [notify]
  );

  const resetLivePulse = useCallback(async () => {
    try {
      await apiJson('/api/pulse/reset', { method: 'POST' });
      notify('Cleared pulse signals for a fresh check-in', 'info');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to reset pulse', 'err');
      return false;
    }
  }, [notify]);

  const launchPoll = useCallback(
    async (payload: { question: string; topic: string; subjectId: string; options: string[] }) => {
      try {
        await apiJson('/api/pulse/poll', {
          method: 'POST',
          body: JSON.stringify({ action: 'launch', ...payload }),
        });
        notify('Live poll pushed to Class 10A', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to launch poll', 'err');
        return false;
      }
    },
    [notify]
  );

  const closePoll = useCallback(async () => {
    try {
      await apiJson('/api/pulse/poll', {
        method: 'POST',
        body: JSON.stringify({ action: 'close' }),
      });
      notify('Live poll closed', 'info');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to close poll', 'err');
      return false;
    }
  }, [notify]);

  const votePoll = useCallback(
    async (optionIndex: number) => {
      try {
        await apiJson('/api/pulse/vote', {
          method: 'POST',
          body: JSON.stringify({
            studentId: currentUser.role === 'student' ? currentUser.id : 'u1',
            optionIndex,
          }),
        });
        notify('Vote recorded in real time', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit vote', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const submitDoubt = useCallback(
    async (payload: {
      title: string;
      body: string;
      subjectId: string;
      topic: string;
      priority: 'normal' | 'exam-soon';
    }) => {
      try {
        const res = await apiJson<{ reward?: RewardResult | null }>('/api/doubts', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            studentId: currentUser.id,
            studentName: currentUser.name,
          }),
        });
        celebrate('Question added to Doubt Lab', res.reward);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post doubt', 'err');
        return false;
      }
    },
    [currentUser, notify, celebrate]
  );

  const replyToDoubt = useCallback(
    async (doubtId: string, replyText: string) => {
      try {
        await apiJson(`/api/doubts/${doubtId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            action: 'reply',
            replyText,
            authorId: currentUser.id,
            authorName: currentUser.name,
            authorRole: currentUser.role,
          }),
        });
        notify('Reply sent', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to send reply', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const updateDoubtStatus = useCallback(
    async (doubtId: string, status: 'pending' | 'reviewing' | 'answered') => {
      try {
        await apiJson(`/api/doubts/${doubtId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        notify(`Marked doubt as ${status}`, 'info');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update status', 'err');
        return false;
      }
    },
    [notify]
  );

  const upvoteDoubt = useCallback(
    async (doubtId: string) => {
      try {
        await apiJson(`/api/doubts/${doubtId}`, {
          method: 'PATCH',
          body: JSON.stringify({ action: 'upvote', userId: currentUser.id }),
        });
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to upvote', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const promoteDoubtToFaq = useCallback(
    async (doubtId: string) => {
      try {
        await apiJson(`/api/doubts/${doubtId}`, {
          method: 'PATCH',
          body: JSON.stringify({ action: 'promote-faq' }),
        });
        notify('Promoted to Class FAQ', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to promote to FAQ', 'err');
        return false;
      }
    },
    [notify]
  );

  const upvoteFaq = useCallback(
    async (faqId: string) => {
      try {
        await apiJson(`/api/faq/${faqId}/helpful`, {
          method: 'POST',
          body: JSON.stringify({ userId: currentUser.id }),
        });
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update FAQ', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const createAssignment = useCallback(
    async (payload: {
      title: string;
      description: string;
      subjectId: string;
      maxMarks: number;
      dueDays: number;
    }) => {
      try {
        await apiJson('/api/assignments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Assignment published to Class 10A', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to create assignment', 'err');
        return false;
      }
    },
    [notify]
  );

  const submitAssignment = useCallback(
    async (assignmentId: string, text: string) => {
      try {
        const res = await apiJson<{ reward?: RewardResult | null }>(
          `/api/assignments/${assignmentId}/submit`,
          {
            method: 'POST',
            body: JSON.stringify({
              studentId: currentUser.id,
              studentName: currentUser.name,
              roll: currentUser.roll || '10A-01',
              text,
            }),
          }
        );
        celebrate(res.reward ? 'Work submitted' : 'Answer updated', res.reward);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit work', 'err');
        return false;
      }
    },
    [currentUser, notify, celebrate]
  );

  const gradeSubmission = useCallback(
    async (
      assignmentId: string,
      submissionId: string,
      marks: number,
      feedback: string,
      status: 'graded' | 'resubmit'
    ) => {
      try {
        await apiJson(`/api/assignments/${assignmentId}/grade`, {
          method: 'POST',
          body: JSON.stringify({ submissionId, marks, feedback, status }),
        });
        notify(status === 'resubmit' ? 'Revision requested · it’s back in the student’s to-do list' : 'Grade & feedback sent to student', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save grade', 'err');
        return false;
      }
    },
    [notify]
  );

  const markAttendance = useCallback(
    async (studentId: string, status: 'present' | 'late' | 'absent') => {
      try {
        await apiJson('/api/attendance/mark', {
          method: 'POST',
          body: JSON.stringify({ studentId, status }),
        });
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update attendance', 'err');
        return false;
      }
    },
    [notify]
  );

  const postAnnouncement = useCallback(
    async (text: string, pinned: boolean) => {
      try {
        await apiJson('/api/announcements', {
          method: 'POST',
          body: JSON.stringify({ text, pinned, author: currentUser.name }),
        });
        notify('Announcement published', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post announcement', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const postNotice = useCallback(
    async (payload: {
      title: string;
      body: string;
      category: NoticeCategory;
      urgent: boolean;
      pinned: boolean;
    }) => {
      try {
        await apiJson('/api/notices', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            issuedBy: currentUser.name,
            issuedRole: currentUser.role === 'admin' ? 'School Administration' : 'Class Teacher · 10A',
          }),
        });
        notify('Official notice posted to board', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post notice', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const acknowledgeNotice = useCallback(
    async (noticeId: string) => {
      try {
        await apiJson(`/api/notices/${noticeId}/ack`, {
          method: 'POST',
          body: JSON.stringify({ userId: currentUser.id }),
        });
        notify('Notice acknowledged', 'ok');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to acknowledge notice', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const completeLesson = useCallback(
    async (lessonId: string) => {
      try {
        const res = await apiJson<{ reward?: RewardResult | null }>(`/api/library/${lessonId}/complete`, {
          method: 'POST',
          body: JSON.stringify({ userId: currentUser.id }),
        });
        celebrate('Lesson complete', res.reward);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update lesson', 'err');
        return false;
      }
    },
    [currentUser, notify, celebrate]
  );

  const completeArcade = useCallback(
    async (answers: number[]) => {
      try {
        const res = await apiJson<ArcadeResult>('/api/arcade/complete', {
          method: 'POST',
          body: JSON.stringify({ userId: currentUser.id, answers }),
        });
        if (res.reward) celebrate('Daily Challenge complete', res.reward);
        return res;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save your result', 'err');
        return null;
      }
    },
    [currentUser, notify, celebrate]
  );

  const claimGameReward = useCallback(
    async (coinsEarned: number, xpEarned: number) => {
      try {
        const res = await apiJson<{ reward: RewardResult }>('/api/games/reward', {
          method: 'POST',
          body: JSON.stringify({ userId: currentUser.id, coinsEarned, xpEarned }),
        });
        res.reward.unlocked.forEach((title) => notify(`Achievement unlocked: ${title}`, 'ok'));
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save reward', 'err');
        return false;
      }
    },
    [currentUser, notify]
  );

  const toggleMeetingLive = useCallback(
    async (meetingId: string) => {
      try {
        await apiJson(`/api/meetings/${meetingId}/toggle-live`, {
          method: 'POST',
        });
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update meeting', 'err');
        return false;
      }
    },
    [notify]
  );

  const value = useMemo<ClassPulseContextValue>(
    () => ({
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
      loginWithCredentials,
      registerAccount,
      toasts,
      notify,
      dismissToast,
      sendPulseSignal,
      updateLiveSession,
      resetLivePulse,
      launchPoll,
      closePoll,
      votePoll,
      submitDoubt,
      replyToDoubt,
      updateDoubtStatus,
      upvoteDoubt,
      promoteDoubtToFaq,
      upvoteFaq,
      createAssignment,
      submitAssignment,
      gradeSubmission,
      markAttendance,
      postAnnouncement,
      postNotice,
      acknowledgeNotice,
      completeLesson,
      completeArcade,
      claimGameReward,
      toggleMeetingLive,
      refreshState,
    }),
    [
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
      loginWithCredentials,
      registerAccount,
      toasts,
      notify,
      dismissToast,
      sendPulseSignal,
      updateLiveSession,
      resetLivePulse,
      launchPoll,
      closePoll,
      votePoll,
      submitDoubt,
      replyToDoubt,
      updateDoubtStatus,
      upvoteDoubt,
      promoteDoubtToFaq,
      upvoteFaq,
      createAssignment,
      submitAssignment,
      gradeSubmission,
      markAttendance,
      postAnnouncement,
      postNotice,
      acknowledgeNotice,
      completeLesson,
      completeArcade,
      claimGameReward,
      toggleMeetingLive,
      refreshState,
    ]
  );

  return <ClassPulseContext.Provider value={value}>{children}</ClassPulseContext.Provider>;
}
