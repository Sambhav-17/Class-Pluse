import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';

type WidgetTab = 'ai' | 'teachers';

interface QuickAiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
}

export function QuickDoubtWidget() {
  const { state, currentUser, submitDoubt } = useClassPulse();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<WidgetTab>('ai');

  // AI Quick Chat state
  const [aiMessages, setAiMessages] = useState<QuickAiMessage[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiSending, setAiSending] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // Teacher Doubt submission state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [subjectId, setSubjectId] = useState('math');
  const [topic, setTopic] = useState('');
  const [priority, setPriority] = useState<'normal' | 'exam-soon'>('normal');
  const [teacherSending, setTeacherSending] = useState(false);
  const [teacherSentText, setTeacherSentText] = useState<string | null>(null);
  const [teacherError, setTeacherError] = useState<string | null>(null);

  useEffect(() => {
    if (state?.liveSession.topic && !topic) {
      setTopic(state.liveSession.topic);
    }
    if (state?.liveSession.subjectId && subjectId === 'math') {
      setSubjectId(state.liveSession.subjectId);
    }
  }, [state?.liveSession.topic, state?.liveSession.subjectId]);

  useEffect(() => {
    if (open && tab === 'ai') {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [aiMessages, aiSending, open, tab]);

  const recentDoubts = useMemo(() => {
    if (!state) return [];
    return state.doubts.slice(0, 3);
  }, [state]);

  const openDoubtCount = useMemo(() => {
    if (!state) return 0;
    return state.doubts.filter((d) => d.status !== 'answered').length;
  }, [state]);

  const sendToAi = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || aiSending) return;

    const userMsg: QuickAiMessage = {
      id: `qd-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const historySnapshot = aiMessages.map((m) => ({ role: m.role, text: m.text }));

    setAiMessages((prev) => [...prev, userMsg]);
    setAiInput('');
    setAiSending(true);
    setAiError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot,
          mode: 'auto',
          persona: 'tutor',
          userRole: currentUser.role,
          userName: currentUser.name,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setAiMessages((prev) => [
        ...prev,
        {
          id: `qd-m-${Date.now()}`,
          role: 'model',
          text: data.reply,
          modelUsed: data.modelUsed,
        },
      ]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not reach AI Assistant.');
    } finally {
      setAiSending(false);
    }
  };

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendToAi(aiInput);
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || teacherSending) return;

    setTeacherSending(true);
    setTeacherError(null);
    setTeacherSentText(null);
    try {
      const ok = await submitDoubt({
        title: cleanTitle,
        body: body.trim(),
        subjectId,
        topic: topic.trim() || state?.liveSession.topic || 'General',
        priority,
      });
      if (!ok) {
        setTeacherError('Your question could not be sent. Check your connection and try again.');
        return;
      }
      setTeacherSentText(`Sent "${cleanTitle}" to your teachers.`);
      setTitle('');
      setBody('');
      setPriority('normal');
    } catch (err) {
      setTeacherError(err instanceof Error ? err.message : 'Unable to submit question.');
    } finally {
      setTeacherSending(false);
    }
  };

  const escalateLastQuestionToTeacher = () => {
    const lastUserMsg = [...aiMessages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      setTitle(lastUserMsg.text.slice(0, 120));
    }
    setTab('teachers');
  };

  const currentTopicLabel = state?.liveSession.topic ?? 'Class 10A';
  const quickStarters = [
    `Explain ${currentTopicLabel} in simple steps`,
    `Give me a quick worked example on ${currentTopicLabel}`,
    'Test me with a 2-question concept check',
  ];

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 z-[35] flex flex-col items-end gap-2.5 pointer-events-none">
      {/* Expandable Corner Popover (opaque surface, zero backdrop-blur for WebGL compatibility) */}
      {open && (
        <section
          aria-label="Quick Doubt Assistant"
          className="pointer-events-auto w-[min(92vw,385px)] max-h-[min(74dvh,540px)] flex flex-col rounded-2xl border border-cp-line bg-cp-surface text-cp-ink shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-cp-line bg-cp-raised flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-8 w-8 rounded-xl cp-accent-bar grid place-items-center shrink-0">
                <HelpCircle size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-cp-ink leading-tight truncate">
                  Quick Doubt
                </h2>
                <p className="text-[11px] text-cp-muted truncate">
                  Stay on your page · {currentTopicLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Quick Doubt widget"
              className="p-1.5 rounded-lg text-cp-muted hover:text-cp-ink hover:bg-cp-bg transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          {/* Destination Tabs: AI Assistant vs Teachers */}
          <div
            role="tablist"
            aria-label="Choose who to ask"
            className="p-2 border-b border-cp-line bg-cp-bg grid grid-cols-2 gap-1.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ai'}
              onClick={() => setTab('ai')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'ai'
                  ? 'bg-cp-primary'
                  : 'bg-cp-surface border border-cp-line text-cp-muted hover:text-cp-ink'
              }`}
            >
              <Sparkles size={13} aria-hidden="true" />
              Ask AI Tutor
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'teachers'}
              onClick={() => setTab('teachers')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === 'teachers'
                  ? 'bg-cp-primary'
                  : 'bg-cp-surface border border-cp-line text-cp-muted hover:text-cp-ink'
              }`}
            >
              <GraduationCap size={14} aria-hidden="true" />
              Ask Teachers
            </button>
          </div>

          {/* Tab 1: Ask AI Assistant */}
          {tab === 'ai' ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                {aiMessages.length === 0 ? (
                  <div className="space-y-3 py-2">
                    <div className="p-3 rounded-xl bg-cp-raised border border-cp-line text-xs text-cp-muted leading-relaxed">
                      Ask any concept question for an instant explanation without leaving your current view, or switch to{' '}
                      <button
                        type="button"
                        onClick={() => setTab('teachers')}
                        className="font-bold text-cp-primary underline"
                      >
                        Ask Teachers
                      </button>{' '}
                      to post directly to faculty.
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-cp-muted">
                        Quick Prompts
                      </p>
                      {quickStarters.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendToAi(q)}
                          className="w-full text-left px-3 py-2 rounded-xl border border-cp-line bg-cp-raised hover:border-cp-ink/30 text-xs font-medium text-cp-ink transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  aiMessages.map((m) => {
                    const isUser = m.role === 'user';
                    return (
                      <div
                        key={m.id}
                        className={`flex gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser && (
                          <span className="h-6 w-6 rounded-lg cp-accent-bar grid place-items-center shrink-0 mt-0.5">
                            <Bot size={13} aria-hidden="true" />
                          </span>
                        )}
                        <div
                          className={`max-w-[84%] rounded-2xl px-3 py-2 text-xs space-y-1 ${
                            isUser
                              ? 'bg-cp-primary'
                              : 'bg-cp-raised border border-cp-line text-cp-ink'
                          }`}
                        >
                          <div className="whitespace-pre-wrap break-words leading-relaxed">
                            {m.text}
                          </div>
                          {m.modelUsed && (
                            <div className="text-[10px] font-mono text-cp-primary">
                              {m.modelUsed}
                            </div>
                          )}
                        </div>
                        {isUser && (
                          <span className="h-6 w-6 rounded-lg bg-cp-raised border border-cp-line grid place-items-center shrink-0 mt-0.5">
                            <User size={12} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    );
                  })
                )}

                {aiSending && (
                  <div className="flex gap-2 items-center text-xs text-cp-muted">
                    <span className="h-6 w-6 rounded-lg cp-accent-bar grid place-items-center shrink-0">
                      <Bot size={13} aria-hidden="true" />
                    </span>
                    <span className="px-3 py-2 rounded-xl bg-cp-raised border border-cp-line">
                      Thinking...
                    </span>
                  </div>
                )}

                {aiError && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2"
                  >
                    <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{aiError}</span>
                  </div>
                )}

                {aiMessages.length > 0 && !aiSending && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={escalateLastQuestionToTeacher}
                      className="text-[11px] font-semibold text-cp-primary hover:underline"
                    >
                      Need teacher help? Send to Doubt Lab →
                    </button>
                  </div>
                )}
                <div ref={threadEndRef} />
              </div>

              <form
                onSubmit={handleAiSubmit}
                className="p-2.5 border-t border-cp-line bg-cp-raised flex items-end gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Ask AI Tutor a quick doubt..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-cp-line bg-cp-surface text-cp-ink focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!aiInput.trim() || aiSending}
                  aria-label="Send question to AI Tutor"
                  className="inline-flex items-center justify-center p-2.5 rounded-xl bg-cp-primary hover:opacity-95 disabled:opacity-45 shrink-0"
                >
                  <Send size={14} aria-hidden="true" />
                </button>
              </form>
            </div>
          ) : (
            /* Tab 2: Submit directly to Teachers (Doubt Lab) */
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
              <form onSubmit={handleTeacherSubmit} className="space-y-2.5">
                <label className="block text-[11px] font-semibold text-cp-muted">
                  Question for Teacher
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Why is determinant zero for singular matrices?"
                    className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-cp-line bg-cp-bg text-cp-ink font-normal"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] font-semibold text-cp-muted">
                    Subject
                    <select
                      value={subjectId}
                      onChange={(e) => setSubjectId(e.target.value)}
                      className="mt-1 w-full px-2.5 py-2 text-xs rounded-xl border border-cp-line bg-cp-bg text-cp-ink font-normal"
                    >
                      {(state?.subjects ?? [{ id: 'math', name: 'Mathematics' }]).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[11px] font-semibold text-cp-muted">
                    Topic
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Topic"
                      className="mt-1 w-full px-2.5 py-2 text-xs rounded-xl border border-cp-line bg-cp-bg text-cp-ink font-normal"
                    />
                  </label>
                </div>

                <label className="block text-[11px] font-semibold text-cp-muted">
                  Details (optional)
                  <textarea
                    rows={2}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Share what step confused you..."
                    className="mt-1 w-full resize-none px-3 py-2 text-xs rounded-xl border border-cp-line bg-cp-bg text-cp-ink font-normal"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-cp-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={priority === 'exam-soon'}
                      onChange={(e) => setPriority(e.target.checked ? 'exam-soon' : 'normal')}
                    />
                    Exam-Soon priority
                  </label>
                  <button
                    type="submit"
                    disabled={!title.trim() || teacherSending}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cp-primary hover:opacity-95 disabled:opacity-45 text-xs font-bold whitespace-nowrap"
                  >
                    <Send size={13} aria-hidden="true" />
                    {teacherSending ? 'Sending...' : 'Send to Teachers'}
                  </button>
                </div>
              </form>

              {teacherSentText && (
                <div className="p-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                  <span>{teacherSentText}</span>
                </div>
              )}

              {teacherError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2"
                >
                  <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                  <span>{teacherError}</span>
                </div>
              )}

              {recentDoubts.length > 0 && (
                <div className="pt-2 border-t border-cp-line space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-cp-muted">
                    Recent Class Doubts
                  </p>
                  {recentDoubts.map((d) => (
                    <div
                      key={d.id}
                      className="px-2.5 py-2 rounded-xl bg-cp-raised border border-cp-line flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="font-medium text-cp-ink truncate">{d.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-semibold capitalize shrink-0 text-[10px] ${
                          d.status === 'answered'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : d.status === 'reviewing'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                              : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Corner Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Close Quick Doubt widget' : 'Open Quick Doubt widget'}
        className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl cp-accent-bar shadow-xl hover:opacity-95 transition-opacity text-xs font-extrabold whitespace-nowrap"
      >
        <HelpCircle size={16} aria-hidden="true" />
        <span>Quick Doubt</span>
        {openDoubtCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-lg bg-black/20 font-mono text-[10px] tabular-nums">
            {openDoubtCount}
          </span>
        )}
      </button>
    </div>
  );
}
