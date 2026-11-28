import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageSquarePlus,
  PauseCircle,
  Plus,
  Radio,
  RotateCcw,
  Send,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';
import type { PulseSignalType } from '../types';

const SIGNAL_META: Record<
  PulseSignalType,
  {
    label: string;
    shortLabel: string;
    desc: string;
    barClass: string;
    textClass: string;
    surfaceClass: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  'got-it': {
    label: 'Got it',
    shortLabel: 'Understood',
    desc: 'Following clearly, ready to continue',
    barClass: 'bg-emerald-600 dark:bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    surfaceClass: 'border-emerald-600/30 bg-emerald-500/10',
    Icon: CheckCircle2,
  },
  'need-example': {
    label: 'Need example',
    shortLabel: 'Need example',
    desc: 'Show one more worked problem',
    barClass: 'bg-sky-600 dark:bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-300',
    surfaceClass: 'border-sky-600/30 bg-sky-500/10',
    Icon: HelpCircle,
  },
  'slow-down': {
    label: 'Slow down',
    shortLabel: 'Slow down',
    desc: 'Pace is a bit fast right now',
    barClass: 'bg-amber-600 dark:bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-300',
    surfaceClass: 'border-amber-600/30 bg-amber-500/10',
    Icon: PauseCircle,
  },
  lost: {
    label: "I'm lost",
    shortLabel: 'Need help',
    desc: 'Pause and revisit the previous step',
    barClass: 'bg-rose-600 dark:bg-rose-500',
    textClass: 'text-rose-700 dark:text-rose-300',
    surfaceClass: 'border-rose-600/30 bg-rose-500/10',
    Icon: AlertCircle,
  },
};

const POLL_PRESETS = [
  {
    label: 'Confidence check (1–4)',
    question: 'How confident are you with multiplying 2×3 and 3×2 matrices?',
    topic: 'Matrices',
    subjectId: 'math',
    options: ['Very confident', 'Mostly clear', 'Need 1 more example', 'Still stuck'],
  },
  {
    label: 'Concept MCQ: AB vs BA',
    question: 'If A is 2×3 and B is 3×2, which statement is always true?',
    topic: 'Matrices',
    subjectId: 'math',
    options: ['AB = BA', 'AB is 2×2 and BA is 3×3', 'BA is undefined', 'Both are 2×3'],
  },
  {
    label: 'Exit ticket: Kinematics',
    question: 'At maximum height of a vertical throw, velocity and acceleration are:',
    topic: 'Kinematics',
    subjectId: 'phy',
    options: ['v = 0, a = 0', 'v = 0, a = 9.8 m/s² down', 'v = max, a = 0', 'v = 0, a = 9.8 m/s² up'],
  },
];

function formatRelTime(iso: string) {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.round(diffMin / 60)}h ago`;
}

export function LivePulsePanel({ compact = false }: { compact?: boolean }) {
  const {
    state,
    currentUser,
    wsStatus,
    sendPulseSignal,
    resetLivePulse,
    launchPoll,
    closePoll,
    votePoll,
    submitDoubt,
    updateLiveSession,
    setActiveSection,
    notify,
  } = useClassPulse();

  const [note, setNote] = useState('');
  const [sendingSignal, setSendingSignal] = useState<PulseSignalType | null>(null);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollTopic, setPollTopic] = useState('Matrices');
  const [pollOptionsText, setPollOptionsText] = useState('Yes, clear\nPartly clear\nNeed another example');
  const [quickDoubtTitle, setQuickDoubtTitle] = useState('');
  const [editingTopic, setEditingTopic] = useState(false);
  const [topicDraft, setTopicDraft] = useState('');

  const counts = useMemo(() => {
    const result: Record<PulseSignalType, number> = {
      'got-it': 0,
      'need-example': 0,
      'slow-down': 0,
      lost: 0,
    };
    if (!state) return result;
    Object.values(state.liveSession.signalsByStudent).forEach((s) => {
      result[s] += 1;
    });
    return result;
  }, [state]);

  if (!state) return null;

  const { liveSession, livePoll, students, subjects } = state;
  const totalSignals = Object.values(counts).reduce((a, b) => a + b, 0);
  const isTeacherOrAdmin = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const activeSubject = subjects.find((s) => s.id === liveSession.subjectId) ?? subjects[0];

  const myStudentId = currentUser.role === 'student' ? currentUser.id : 'u1';
  const mySignal = liveSession.signalsByStudent[myStudentId];
  const myVote = livePoll ? livePoll.votes[myStudentId] : undefined;

  const pollTotalVotes = livePoll ? Object.keys(livePoll.votes).length : 0;
  const pollOptionCounts = livePoll
    ? livePoll.options.map((_, idx) => Object.values(livePoll.votes).filter((v) => v === idx).length)
    : [];

  const handleSendSignal = async (signal: PulseSignalType) => {
    setSendingSignal(signal);
    const ok = await sendPulseSignal(signal, note.trim() || undefined);
    if (ok) setNote('');
    setSendingSignal(null);
  };

  const handleLaunchCustomPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = pollOptionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pollQuestion.trim()) {
      notify('Add a poll question first.', 'err');
      return;
    }
    if (options.length < 2) {
      notify('A poll needs at least two options (one per line).', 'err');
      return;
    }
    const ok = await launchPoll({
      question: pollQuestion.trim(),
      topic: pollTopic.trim() || liveSession.topic,
      subjectId: liveSession.subjectId,
      options,
    });
    if (!ok) return;
    setPollQuestion('');
    setShowPollBuilder(false);
  };

  const handleQuickDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDoubtTitle.trim()) return;
    const ok = await submitDoubt({
      title: quickDoubtTitle.trim(),
      body: `Asked during live session: ${liveSession.title}`,
      subjectId: liveSession.subjectId,
      topic: liveSession.topic,
      priority: 'normal',
    });
    if (ok) setQuickDoubtTitle('');
  };

  return (
    <section aria-label="Live classroom feedback" className="space-y-5">
      {/* Live Session Header Card */}
      <div className="cp-card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-cp-line">
          <div className="space-y-1.5 min-w-0 flex-[1_1_20rem]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cp-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <Radio size={14} aria-hidden="true" />
                {wsStatus === 'connected' ? 'Live WebSocket Sync' : 'Reconnecting'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSubject.name}</span>
              <span aria-hidden="true">·</span>
              <span>Topic: {liveSession.topic}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{state.connectedCount} active tab{state.connectedCount === 1 ? '' : 's'}</span>
            </div>
            {editingTopic ? (
              <form
                className="flex flex-wrap items-center gap-2 pt-1"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (topicDraft.trim()) {
                    await updateLiveSession({ topic: topicDraft.trim() });
                  }
                  setEditingTopic(false);
                }}
              >
                <input
                  type="text"
                  value={topicDraft}
                  onChange={(e) => setTopicDraft(e.target.value)}
                  placeholder="Current topic..."
                  className="px-3 py-1.5 text-sm rounded-lg border border-cp-line bg-cp-surface text-cp-ink"
                />
                <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-cp-primary whitespace-nowrap">
                  Save topic
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTopic(false)}
                  className="px-3 py-1.5 text-xs font-medium text-cp-muted hover:text-cp-ink"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <h2 className="text-xl md:text-2xl font-bold text-cp-ink">
                {liveSession.title}
              </h2>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 rounded-xl bg-cp-surface border border-cp-line text-right">
              <div className="text-xs text-cp-muted">Comprehension Index</div>
              <div className="text-xl font-bold font-mono tabular-nums text-cp-ink">
                {liveSession.paceScore}%
              </div>
            </div>
            {isTeacherOrAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTopicDraft(liveSession.topic);
                    setEditingTopic(true);
                  }}
                  className="px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:bg-cp-bg transition-colors whitespace-nowrap"
                >
                  Change topic
                </button>
                <button
                  type="button"
                  onClick={resetLivePulse}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:bg-cp-bg transition-colors whitespace-nowrap"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Reset pulse
                </button>
                <button
                  type="button"
                  onClick={() => setShowPollBuilder((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <Plus size={14} aria-hidden="true" />
                  {showPollBuilder ? 'Hide poll builder' : 'Launch live poll'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Stacked Comprehension Meter */}
        <div className="pt-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span className="font-medium text-cp-ink">
              Class 10A Real-Time Understanding ({totalSignals} of {students.length} students responded)
            </span>
            <span className="font-mono tabular-nums">
              {Math.round((totalSignals / students.length) * 100)}% response rate
            </span>
          </div>

          <div className="h-3.5 w-full rounded-full bg-cp-surface border border-cp-line overflow-hidden flex">
            {totalSignals === 0 ? (
              <div className="w-full h-full bg-cp-surface" />
            ) : (
              (['got-it', 'need-example', 'slow-down', 'lost'] as PulseSignalType[]).map((key) => {
                const count = counts[key];
                if (count === 0) return null;
                const pct = (count / totalSignals) * 100;
                return (
                  <div
                    key={key}
                    style={{ width: `${pct}%` }}
                    className={`${SIGNAL_META[key].barClass} h-full transition-all duration-300`}
                    title={`${SIGNAL_META[key].label}: ${count}`}
                  />
                );
              })
            )}
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 pt-1">
            {(['got-it', 'need-example', 'slow-down', 'lost'] as PulseSignalType[]).map((key) => {
              const meta = SIGNAL_META[key];
              const Icon = meta.Icon;
              const count = counts[key];
              const pct = totalSignals > 0 ? Math.round((count / totalSignals) * 100) : 0;
              return (
                <div
                  key={key}
                  className="px-3.5 py-2.5 rounded-xl bg-cp-surface border border-cp-line flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon size={16} className={`${meta.textClass} shrink-0`} aria-hidden="true" />
                    <span className="text-xs font-medium text-cp-ink truncate">{meta.label}</span>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <span className="text-sm font-bold text-cp-ink">{count}</span>
                    <span className="text-xs text-cp-muted ml-1">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Student Quick Pulse Controls (always usable by Student, or testable in preview) */}
        {currentUser.role === 'student' && (
          <div className="mt-5 pt-5 border-t border-cp-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-cp-ink">Tap how you are feeling right now</h3>
                <p className="text-xs text-cp-muted">
                  Your signal updates Ms. Rao&apos;s live classroom meter instantly.
                </p>
              </div>
              {mySignal && (
                <span className={`text-xs font-semibold ${SIGNAL_META[mySignal].textClass}`}>
                  Current status: {SIGNAL_META[mySignal].label}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
              {(['got-it', 'need-example', 'slow-down', 'lost'] as PulseSignalType[]).map((key) => {
                const meta = SIGNAL_META[key];
                const Icon = meta.Icon;
                const active = mySignal === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={sendingSignal === key}
                    onClick={() => handleSendSignal(key)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? `${meta.surfaceClass} ring-1 ring-current`
                        : 'border-cp-line bg-cp-surface hover:border-cp-ink/30'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon size={17} className={meta.textClass} aria-hidden="true" />
                      <span className="text-sm font-semibold text-cp-ink">{meta.label}</span>
                    </div>
                    <p className="text-xs text-cp-muted mt-1">{meta.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note for Ms. Rao (e.g. 'Can we revisit step 2?')"
                className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
              />
              <button
                type="button"
                onClick={() => handleSendSignal(mySignal || 'need-example')}
                disabled={!note.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary disabled:opacity-45 whitespace-nowrap"
              >
                <Send size={14} aria-hidden="true" />
                Send note
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Teacher Poll Builder Drawer */}
      {isTeacherOrAdmin && showPollBuilder && (
        <div className="cp-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-cp-ink">Launch a Live Poll or Exit Ticket</h3>
              <p className="text-xs text-cp-muted">Students receive it immediately on their screen.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {POLL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => launchPoll(preset)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-cp-line bg-cp-surface hover:bg-cp-bg transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleLaunchCustomPoll} className="grid md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-2">
              <label className="block text-xs font-semibold text-cp-muted">
                Question
                <input
                  type="text"
                  required
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Ask Class 10A a quick check-in question..."
                  className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-cp-muted">
                Topic label
                <input
                  type="text"
                  value={pollTopic}
                  onChange={(e) => setPollTopic(e.target.value)}
                  className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
                />
              </label>
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-cp-muted">
                Options (one per line)
                <textarea
                  rows={4}
                  value={pollOptionsText}
                  onChange={(e) => setPollOptionsText(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
                />
              </label>
            </div>
            <div className="md:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPollBuilder(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-cp-line text-cp-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary"
              >
                Push Poll Live
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Active Poll + Live Student Feed */}
      <div className={`grid gap-5 ${compact ? 'lg:grid-cols-2' : 'lg:grid-cols-12'}`}>
        {/* Live Poll Card */}
        <div className={`cp-card p-5 flex flex-col justify-between ${compact ? '' : 'lg:col-span-6'}`}>
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-cp-muted">
                  <BarChart3 size={14} className="text-cp-primary" aria-hidden="true" />
                  <span>{livePoll?.active ? 'Active Live Poll' : 'Last Poll Results'}</span>
                  {livePoll && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{livePoll.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{pollTotalVotes} votes</span>
                    </>
                  )}
                </div>
                <h3 className="text-lg font-bold text-cp-ink mt-1.5">
                  {livePoll ? livePoll.question : 'No poll running right now'}
                </h3>
              </div>
              {isTeacherOrAdmin && livePoll?.active && (
                <button
                  type="button"
                  onClick={closePoll}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-cp-line bg-cp-surface hover:bg-cp-bg whitespace-nowrap shrink-0"
                >
                  <XCircle size={13} aria-hidden="true" />
                  End poll
                </button>
              )}
            </div>

            {livePoll && (
              <div className="mt-4 space-y-2.5">
                {livePoll.options.map((opt, idx) => {
                  const count = pollOptionCounts[idx] ?? 0;
                  const pct = pollTotalVotes > 0 ? Math.round((count / pollTotalVotes) * 100) : 0;
                  const isMyChoice = myVote === idx;
                  const showResults = isTeacherOrAdmin || !livePoll.active || myVote !== undefined;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={!livePoll.active}
                      onClick={() => votePoll(idx)}
                      className={`w-full relative overflow-hidden text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                        isMyChoice
                          ? 'border-cp-ink/40 ring-1 ring-cp-ink/20 bg-cp-surface'
                          : 'border-cp-line bg-cp-surface hover:border-cp-ink/30'
                      }`}
                    >
                      {showResults && (
                        <div
                          style={{ width: `${pct}%` }}
                          className="absolute inset-y-0 left-0 bg-sky-500/15 dark:bg-sky-400/20 transition-all duration-300"
                        />
                      )}
                      <div className="relative flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-cp-ink flex items-center gap-2">
                          <span className="font-mono text-xs text-cp-muted w-4">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {opt}
                          {isMyChoice && (
                            <span className="text-xs font-semibold text-cp-primary">(Your vote)</span>
                          )}
                        </span>
                        {showResults && (
                          <span className="font-mono tabular-nums text-xs font-semibold text-cp-ink shrink-0">
                            {count} · {pct}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {currentUser.role === 'student' && (
            <form onSubmit={handleQuickDoubt} className="mt-5 pt-4 border-t border-cp-line flex gap-2">
              <input
                type="text"
                value={quickDoubtTitle}
                onChange={(e) => setQuickDoubtTitle(e.target.value)}
                placeholder="Quick question for Doubt Lab..."
                className="flex-1 px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
              />
              <button
                type="submit"
                disabled={!quickDoubtTitle.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:bg-cp-bg disabled:opacity-45 whitespace-nowrap"
              >
                <MessageSquarePlus size={14} aria-hidden="true" />
                Ask doubt
              </button>
            </form>
          )}
        </div>

        {/* Live Student Feedback Stream */}
        <div className={`cp-card p-5 flex flex-col ${compact ? '' : 'lg:col-span-6'}`}>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-cp-primary" aria-hidden="true" />
              <h3 className="text-base font-bold text-cp-ink">Live Student Feedback Stream</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('doubts')}
              className="text-xs font-semibold text-cp-primary hover:underline whitespace-nowrap"
            >
              Open Doubt Lab
            </button>
          </div>

          {liveSession.recentEvents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <ThumbsUp size={24} className="text-cp-muted mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-cp-ink">Waiting for live student signals</p>
              <p className="text-xs text-cp-muted mt-1">
                Switch to Student view or open another tab to send real-time pulse feedback.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-cp-line mt-1 max-h-[300px] overflow-y-auto">
              {liveSession.recentEvents.slice(0, 8).map((ev) => {
                const meta = SIGNAL_META[ev.signal];
                const Icon = meta.Icon;
                return (
                  <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon size={16} className={`${meta.textClass} mt-0.5 shrink-0`} aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold text-cp-ink">{ev.studentName}</span>
                          <span className="text-cp-muted font-mono">{ev.roll}</span>
                          <span aria-hidden="true" className="text-cp-muted">·</span>
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                        </div>
                        {ev.note && (
                          <p className="text-sm text-cp-ink mt-1 break-words">{ev.note}</p>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-cp-muted font-mono shrink-0 flex items-center gap-1">
                      <Clock size={11} aria-hidden="true" />
                      {formatRelTime(ev.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
