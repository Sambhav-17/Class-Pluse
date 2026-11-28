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
  loginWithCredentials: (email: string, password: string) => Promise<void>;
  toasts: ToastItem[];
  notify: (text: string, kind?: 'ok' | 'info' | 'err') => void;
  sendPulseSignal: (signal: PulseSignalType, note?: string) => Promise<void>;
  updateLiveSession: (patch: { title?: string; topic?: string; subjectId?: string; active?: boolean }) => Promise<void>;
  resetLivePulse: () => Promise<void>;
  launchPoll: (payload: { question: string; topic: string; subjectId: string; options: string[] }) => Promise<void>;
  closePoll: () => Promise<void>;
  votePoll: (optionIndex: number) => Promise<void>;
  submitDoubt: (payload: { title: string; body: string; subjectId: string; topic: string; priority: 'normal' | 'exam-soon' }) => Promise<void>;
  replyToDoubt: (doubtId: string, replyText: string) => Promise<void>;
  updateDoubtStatus: (doubtId: string, status: 'pending' | 'reviewing' | 'answered') => Promise<void>;
  upvoteDoubt: (doubtId: string) => Promise<void>;
  promoteDoubtToFaq: (doubtId: string) => Promise<void>;
  upvoteFaq: (faqId: string) => Promise<void>;
  createAssignment: (payload: { title: string; description: string; subjectId: string; maxMarks: number; dueDays: number }) => Promise<void>;
  submitAssignment: (assignmentId: string, text: string) => Promise<void>;
  gradeSubmission: (assignmentId: string, submissionId: string, marks: number, feedback: string, status: 'graded' | 'resubmit') => Promise<void>;
  markAttendance: (studentId: string, status: 'present' | 'late' | 'absent') => Promise<void>;
  postAnnouncement: (text: string, pinned: boolean) => Promise<void>;
  postNotice: (payload: { title: string; body: string; category: NoticeCategory; urgent: boolean; pinned: boolean }) => Promise<void>;
  acknowledgeNotice: (noticeId: string) => Promise<void>;
  completeLesson: (lessonId: string) => Promise<void>;
  completeArcade: (coinsEarned: number, xpEarned: number) => Promise<void>;
  toggleMeetingLive: (meetingId: string) => Promise<void>;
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
      return localStorage.getItem('cp_account_id') || 'u26';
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
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const selectedAccountIdRef = useRef(selectedAccountId);
  selectedAccountIdRef.current = selectedAccountId;

  const notify = useCallback((text: string, kind: 'ok' | 'info' | 'err' = 'ok') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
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
    [state, notify]
  );

  const loginWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await apiJson<{ user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSelectedAccountId(res.user.id);
      try {
        localStorage.setItem('cp_account_id', res.user.id);
      } catch {
        // ignore
      }
      setActiveSection('dashboard');
      notify(`Signed in as ${res.user.name}`, 'ok');
    },
    [notify]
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to send pulse', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update session', 'err');
      }
    },
    [notify]
  );

  const resetLivePulse = useCallback(async () => {
    try {
      await apiJson('/api/pulse/reset', { method: 'POST' });
      notify('Cleared pulse signals for a fresh check-in', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to reset pulse', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to launch poll', 'err');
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
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to close poll', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit vote', 'err');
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
        await apiJson('/api/doubts', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            studentId: currentUser.id,
            studentName: currentUser.name,
          }),
        });
        notify('Question added to Doubt Lab', 'ok');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post doubt', 'err');
      }
    },
    [currentUser, notify]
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to send reply', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update status', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to upvote', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to promote to FAQ', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update FAQ', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to create assignment', 'err');
      }
    },
    [notify]
  );

  const submitAssignment = useCallback(
    async (assignmentId: string, text: string) => {
      try {
        await apiJson(`/api/assignments/${assignmentId}/submit`, {
          method: 'POST',
          body: JSON.stringify({
            studentId: currentUser.id,
            studentName: currentUser.name,
            roll: currentUser.roll || '10A-01',
            text,
          }),
        });
        notify('Assignment submitted', 'ok');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to submit work', 'err');
      }
    },
    [currentUser, notify]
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
        notify('Grade & feedback sent to student', 'ok');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save grade', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update attendance', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post announcement', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to post notice', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to acknowledge notice', 'err');
      }
    },
    [currentUser, notify]
  );

  const completeLesson = useCallback(
    async (lessonId: string) => {
      try {
        await apiJson(`/api/library/${lessonId}/complete`, {
          method: 'POST',
          body: JSON.stringify({ userId: currentUser.id }),
        });
        notify('Marked concept guide as revised', 'ok');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update lesson', 'err');
      }
    },
    [currentUser, notify]
  );

  const completeArcade = useCallback(
    async (coinsEarned: number, xpEarned: number) => {
      try {
        await apiJson('/api/arcade/complete', {
          method: 'POST',
          body: JSON.stringify({
            userId: currentUser.id,
            coinsEarned,
            xpEarned,
          }),
        });
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to save reward', 'err');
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
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update meeting', 'err');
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
      toasts,
      notify,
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
      switchRole,
      loginWithCredentials,
      toasts,
      notify,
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
      toggleMeetingLive,
      refreshState,
    ]
  );

  return <ClassPulseContext.Provider value={value}>{children}</ClassPulseContext.Provider>;
}
