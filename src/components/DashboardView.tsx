import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  Flame,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Megaphone,
  MessageCircleQuestion,
  Pin,
  Send,
  Users,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';
import { LivePulsePanel } from './LivePulsePanel';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatShortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function formatMeetingTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function DashboardView() {
  const {
    state,
    currentUser,
    setActiveSection,
    postAnnouncement,
  } = useClassPulse();

  const [annText, setAnnText] = useState('');
  const [annPinned, setAnnPinned] = useState(false);

  const computed = useMemo(() => {
    if (!state) return null;
    const { students, doubts, assignments, subjects } = state;
    const avgAttendance = Math.round(
      students.reduce((acc, s) => acc + s.attendance, 0) / Math.max(1, students.length)
    );
    const avgMarks = Math.round(
      students.reduce((acc, s) => acc + s.average, 0) / Math.max(1, students.length)
    );
    const activeWeekPct = Math.round(
      (students.filter((s) => s.streak > 0 || s.todayStatus !== 'absent').length /
        Math.max(1, students.length)) *
        100
    );
    const openDoubts = doubts.filter((d) => d.status !== 'answered');
    const healthScore = Math.max(
      0,
      Math.min(
        100,
        Math.round(0.35 * avgAttendance + 0.35 * avgMarks + 0.3 * activeWeekPct - openDoubts.length)
      )
    );

    const pendingSubmissions = assignments.reduce(
      (acc, a) => acc + a.submissions.filter((s) => s.status === 'submitted').length,
      0
    );

    const attentionStudents = students.filter((s) => s.flags.length > 0);

    // Topic heatmap from doubts
    const heatMap = new Map<
      string,
      { topic: string; subject: string; subjectId: string; total: number; open: number }
    >();
    doubts.forEach((d) => {
      const key = `${d.subjectId}:${d.topic}`;
      const existing = heatMap.get(key) ?? {
        topic: d.topic,
        subject: d.subject,
        subjectId: d.subjectId,
        total: 0,
        open: 0,
      };
      existing.total += 1;
      if (d.status !== 'answered') existing.open += 1;
      heatMap.set(key, existing);
    });
    const heatmap = Array.from(heatMap.values()).sort((a, b) => b.open - a.open || b.total - a.total);

    const subjectPerf = subjects.map((subj) => {
      const avg = Math.round(
        students.reduce((acc, st) => acc + (st.subjectScores[subj.id] ?? subj.classAvg), 0) /
          Math.max(1, students.length)
      );
      return { ...subj, avg };
    });

    return {
      avgAttendance,
      avgMarks,
      activeWeekPct,
      openDoubts,
      healthScore,
      pendingSubmissions,
      attentionStudents,
      heatmap,
      subjectPerf,
    };
  }, [state]);

  if (!state || !computed) return null;

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annText.trim()) return;
    await postAnnouncement(annText.trim(), annPinned);
    setAnnText('');
    setAnnPinned(false);
  };

  // STUDENT VIEW
  if (currentUser.role === 'student') {
    const myRecord = state.students.find((s) => s.id === currentUser.id) ?? state.students[0];
    const pendingWork = state.assignments.filter((a) => {
      const sub = a.submissions.find((s) => s.studentId === myRecord.id);
      return !sub || sub.status === 'resubmit';
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-cp-muted">
              {myRecord.roll} · {state.className}
            </p>
            <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
              {getGreeting()}, {currentUser.name.split(' ')[0]}
            </h1>
            <p className="text-sm text-cp-muted mt-1">
              Goal: {currentUser.goal || 'Stay consistent in Class 10A'} · Send live feedback anytime during class.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('notices')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised hover:bg-cp-surface transition-colors whitespace-nowrap"
            >
              <Bell size={15} aria-hidden="true" />
              Notices ({state.notices.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('achievements')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised hover:bg-cp-surface transition-colors whitespace-nowrap"
            >
              <Award size={15} aria-hidden="true" />
              Achievements ({state.achievements.filter((a) => a.unlocked).length}/{state.achievements.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('arcade')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <Gamepad2 size={15} aria-hidden="true" />
              Daily Challenge
            </button>
          </div>
        </div>

        {/* 4-column KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="cp-card p-4">
            <div className="flex items-center justify-between text-xs text-cp-muted">
              <span>Coins</span>
              <Coins size={15} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {currentUser.coins}
            </div>
            <p className="text-xs text-cp-muted mt-1">Earn more in Learning Arcade</p>
          </div>
          <div className="cp-card p-4">
            <div className="flex items-center justify-between text-xs text-cp-muted">
              <span>Day streak</span>
              <Flame size={15} className="text-orange-600 dark:text-orange-400" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {currentUser.streak}d
            </div>
            <p className="text-xs text-cp-muted mt-1">
              {currentUser.activeToday ? 'Active today' : 'Complete 1 quiz today'}
            </p>
          </div>
          <div className="cp-card p-4">
            <div className="flex items-center justify-between text-xs text-cp-muted">
              <span>Attendance</span>
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {myRecord.attendance}%
            </div>
            <p className="text-xs text-cp-muted mt-1">Class 10A verified record</p>
          </div>
          <div className="cp-card p-4">
            <div className="flex items-center justify-between text-xs text-cp-muted">
              <span>Overall average</span>
              <Award size={15} className="text-cp-primary" aria-hidden="true" />
            </div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {myRecord.average}%
            </div>
            <p className="text-xs text-cp-muted mt-1">Across 5 subjects</p>
          </div>
        </div>

        {/* Real-time Classroom Engagement Panel */}
        <LivePulsePanel compact />

        {/* Subjects + Recommendations */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="cp-card p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
              <h2 className="text-base font-bold text-cp-ink">Subject Mastery</h2>
              <span className="text-xs text-cp-muted">Latest assessments</span>
            </div>
            <div className="mt-4 space-y-3.5">
              {state.subjects.map((subj) => {
                const score = myRecord.subjectScores[subj.id] ?? 75;
                const delta = myRecord.subjectTrends[subj.id] ?? 0;
                return (
                  <div key={subj.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-cp-ink">{subj.name}</span>
                      <div className="flex items-center gap-2 font-mono tabular-nums text-xs">
                        <span
                          className={
                            delta >= 0
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-700 dark:text-rose-300'
                          }
                        >
                          {delta >= 0 ? `+${delta}%` : `${delta}%`}
                        </span>
                        <span className="font-bold text-cp-ink text-sm">{score}%</span>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-cp-surface overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${score}%`, backgroundColor: subj.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="cp-card p-5 lg:col-span-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
                <h2 className="text-base font-bold text-cp-ink">Next Recommended Steps</h2>
                <span className="text-xs text-cp-muted">{pendingWork.length} due</span>
              </div>
              <div className="divide-y divide-cp-line mt-1">
                <button
                  type="button"
                  onClick={() => setActiveSection('library')}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:opacity-80"
                >
                  <div>
                    <p className="text-sm font-semibold text-cp-ink">
                      Revise: Matrix multiplication step by step
                    </p>
                    <p className="text-xs text-cp-muted mt-0.5">
                      Mathematics is currently your closest growth area at 77%.
                    </p>
                  </div>
                  <ArrowRight size={15} className="text-cp-muted shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('arcade')}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:opacity-80"
                >
                  <div>
                    <p className="text-sm font-semibold text-cp-ink">
                      Practice Binary Search Trace & Daily Quiz
                    </p>
                    <p className="text-xs text-cp-muted mt-0.5">
                      Keep your {currentUser.streak}-day streak active and earn up to 40 coins.
                    </p>
                  </div>
                  <ArrowRight size={15} className="text-cp-muted shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('assignments')}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:opacity-80"
                >
                  <div>
                    <p className="text-sm font-semibold text-cp-ink">
                      Submit pending worksheets ({pendingWork.length})
                    </p>
                    <p className="text-xs text-cp-muted mt-0.5">
                      Matrix multiplication worksheet due {formatShortDate(state.assignments[1]?.due || new Date().toISOString())}.
                    </p>
                  </div>
                  <ArrowRight size={15} className="text-cp-muted shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-cp-line">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-cp-muted">Class Announcements &amp; Notices</p>
                <button
                  type="button"
                  onClick={() => setActiveSection('notices')}
                  className="text-xs font-semibold text-cp-primary hover:underline"
                >
                  Open Notice Board
                </button>
              </div>
              {state.announcements.slice(0, 2).map((an) => (
                <div key={an.id} className="text-xs text-cp-ink py-1.5 flex items-start gap-2">
                  {an.pinned && <Pin size={12} className="text-cp-primary mt-0.5 shrink-0" aria-hidden="true" />}
                  <span>{an.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PARENT VIEW
  if (currentUser.role === 'parent') {
    const child = state.students.find((s) => s.id === currentUser.childId) ?? state.students[0];
    const gradedSubs = state.assignments.flatMap((a) =>
      a.submissions
        .filter((s) => s.studentId === child.id && s.status === 'graded')
        .map((s) => ({ assignmentTitle: a.title, maxMarks: a.maxMarks, subject: a.subject, ...s }))
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-cp-muted">Parent Portal · {state.className}</p>
            <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
              {child.name}&apos;s Progress Overview
            </h1>
            <p className="text-sm text-cp-muted mt-1">
              Roll {child.roll} · Real-time attendance, graded feedback, and upcoming parent-teacher sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('meetings')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary whitespace-nowrap shrink-0"
          >
            <Calendar size={15} aria-hidden="true" />
            View Meetings
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="cp-card p-4">
            <div className="text-xs text-cp-muted">Attendance rate</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {child.attendance}%
            </div>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1 capitalize">
              Today: {child.todayStatus}
            </p>
          </div>
          <div className="cp-card p-4">
            <div className="text-xs text-cp-muted">Overall average</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {child.average}%
            </div>
            <p className="text-xs text-cp-muted mt-1">Class 10A avg: {computed.avgMarks}%</p>
          </div>
          <div className="cp-card p-4">
            <div className="text-xs text-cp-muted">Learning streak</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {child.streak} days
            </div>
            <p className="text-xs text-cp-muted mt-1">{child.coins} Arcade coins</p>
          </div>
          <div className="cp-card p-4">
            <div className="text-xs text-cp-muted">Attention alerts</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
              {child.flags.length}
            </div>
            <p className="text-xs text-cp-muted mt-1">
              {child.flags.length === 0 ? 'All subjects on track' : 'Review flagged subjects'}
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <div className="cp-card p-5">
            <h2 className="text-base font-bold text-cp-ink pb-3 border-b border-cp-line">
              Subject Performance
            </h2>
            <div className="mt-4 space-y-3">
              {state.subjects.map((subj) => {
                const score = child.subjectScores[subj.id] ?? 75;
                return (
                  <div key={subj.id} className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-cp-ink">{subj.name}</span>
                      <span className="font-mono tabular-nums font-bold text-cp-ink">{score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-cp-surface overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${score}%`, backgroundColor: subj.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="cp-card p-5 space-y-4">
            <h2 className="text-base font-bold text-cp-ink pb-3 border-b border-cp-line">
              Teacher Feedback & Meetings
            </h2>
            {gradedSubs.map((sub) => (
              <div key={sub.id} className="p-3.5 rounded-xl bg-cp-surface border border-cp-line">
                <div className="flex items-center justify-between text-xs text-cp-muted">
                  <span>{sub.subject} · {sub.assignmentTitle}</span>
                  <span className="font-mono font-bold text-cp-ink">
                    {sub.marks}/{sub.maxMarks}
                  </span>
                </div>
                <p className="text-sm text-cp-ink mt-1.5">{sub.feedback}</p>
              </div>
            ))}
            <div className="space-y-2 pt-2">
              {state.meetings.slice(0, 2).map((m) => (
                <div key={m.id} className="flex items-center justify-between text-sm py-1.5">
                  <div>
                    <p className="font-semibold text-cp-ink">{m.title}</p>
                    <p className="text-xs text-cp-muted">{formatMeetingTime(m.at)}</p>
                  </div>
                  <span className="text-xs font-mono text-cp-muted">{m.minutes} min</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // TEACHER & ADMIN DASHBOARD
  const maxTrendPulse = Math.max(...state.trend.map((t) => t.pulseCount), 1);

  return (
    <div className="space-y-6">
      {/* Page Hero Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cp-muted">
            {currentUser.role === 'admin' ? 'School Operations' : "Teacher's Lounge"} · {state.className}
          </p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            {getGreeting()}, {currentUser.role === 'admin' ? 'Vikram' : 'Ms. Rao'}
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Real-time student understanding, doubt resolution, and class health in one workspace.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('notices')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised hover:bg-cp-surface transition-colors whitespace-nowrap"
          >
            <Bell size={15} aria-hidden="true" />
            Notice Board ({state.notices.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('campus')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised hover:bg-cp-surface transition-colors whitespace-nowrap"
          >
            <BookOpen size={15} aria-hidden="true" />
            Campus Rooms
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('pulse')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <HeartPulse size={15} aria-hidden="true" />
            Open Live Pulse Studio
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="cp-card p-4">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Class Health Score</span>
            <HeartPulse size={15} className="text-cp-primary" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {computed.healthScore}
            <span className="text-sm font-normal text-cp-muted">/100</span>
          </div>
          <p className="text-xs text-cp-muted mt-1">
            {computed.avgAttendance}% att · {computed.avgMarks}% avg · {computed.activeWeekPct}% active
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('attendance')}
          className="cp-card p-4 text-left hover:border-cp-ink/30 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Class Attendance</span>
            <Users size={15} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {computed.avgAttendance}%
          </div>
          <p className="text-xs text-cp-muted mt-1">{state.students.length} enrolled in 10A</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('doubts')}
          className="cp-card p-4 text-left hover:border-cp-ink/30 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Open Doubts</span>
            <MessageCircleQuestion size={15} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {computed.openDoubts.length}
          </div>
          <p className="text-xs text-cp-muted mt-1">
            {computed.openDoubts.filter((d) => d.priority === 'exam-soon').length} marked exam-soon
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('assignments')}
          className="cp-card p-4 text-left hover:border-cp-ink/30 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Pending Grading</span>
            <CheckCircle2 size={15} className="text-cp-primary" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {computed.pendingSubmissions}
          </div>
          <p className="text-xs text-cp-muted mt-1">Submissions awaiting feedback</p>
        </button>
      </div>

      {/* Live Engagement & Real-Time Polling Section */}
      <LivePulsePanel compact />

      {/* Analytics Row: Engagement Trend + Subject Performance */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="cp-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
            <div>
              <h2 className="text-base font-bold text-cp-ink">12-Day Engagement & Pulse Activity</h2>
              <p className="text-xs text-cp-muted">Daily active learners & real-time feedback interactions</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-cp-muted">
              Peak: {maxTrendPulse} pulses
            </span>
          </div>

          <div className="mt-5 h-44 flex items-end gap-2">
            {state.trend.map((pt) => {
              const heightPct = Math.max(12, Math.round((pt.pulseCount / maxTrendPulse) * 100));
              return (
                <div key={pt.day} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-mono tabular-nums text-cp-muted">
                    {pt.pulseCount}
                  </span>
                  <div className="w-full h-28 flex items-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full rounded-t-lg cp-accent-bar opacity-90 hover:opacity-100 transition-all"
                      title={`${pt.day}: ${pt.active} active students, ${pt.pulseCount} feedback pulses`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-cp-muted truncate w-full text-center">
                    {pt.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="cp-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
            <h2 className="text-base font-bold text-cp-ink">Subject Averages</h2>
            <span className="text-xs text-cp-muted">Class 10A</span>
          </div>
          <div className="mt-4 space-y-3.5">
            {computed.subjectPerf.map((subj) => (
              <div key={subj.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-cp-ink">{subj.name}</span>
                  <span className="font-mono tabular-nums font-bold text-cp-ink">{subj.avg}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-cp-surface overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${subj.avg}%`, backgroundColor: subj.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Needs Attention Roster + Topic Confusion Heatmap + Action Queue */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Needs Attention */}
        <div className="cp-card p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h2 className="text-base font-bold text-cp-ink">
                Needs Attention ({computed.attentionStudents.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('students')}
              className="text-xs font-semibold text-cp-primary hover:underline whitespace-nowrap"
            >
              View all 25
            </button>
          </div>

          <div className="divide-y divide-cp-line mt-1">
            {computed.attentionStudents.map((st) => (
              <div key={st.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-cp-ink">{st.name}</span>
                    <span className="text-xs font-mono text-cp-muted">{st.roll}</span>
                  </div>
                  <p className="text-xs text-cp-muted mt-1">
                    {st.flags.map((f) => f.label).join(' · ')}
                  </p>
                </div>
                <div className="text-right shrink-0 font-mono tabular-nums text-xs">
                  <div className="font-bold text-rose-700 dark:text-rose-300">{st.average}% avg</div>
                  <div className="text-cp-muted">{st.attendance}% att</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Topic Heatmap + Announcements */}
        <div className="lg:col-span-6 space-y-5">
          <div className="cp-card p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
              <h2 className="text-base font-bold text-cp-ink">Topic Confusion Heatmap</h2>
              <button
                type="button"
                onClick={() => setActiveSection('doubts')}
                className="text-xs font-semibold text-cp-primary hover:underline"
              >
                Open Doubt Lab
              </button>
            </div>
            <div className="mt-3.5 grid sm:grid-cols-2 gap-2.5">
              {computed.heatmap.slice(0, 6).map((item) => (
                <button
                  key={`${item.subjectId}-${item.topic}`}
                  type="button"
                  onClick={() => setActiveSection('doubts')}
                  className="p-3 rounded-xl bg-cp-surface border border-cp-line text-left hover:border-cp-ink/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-cp-ink truncate">{item.topic}</span>
                    <span className="text-xs font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 shrink-0">
                      {item.open} open
                    </span>
                  </div>
                  <p className="text-xs text-cp-muted mt-0.5">
                    {item.subject} · {item.total} total doubts
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Announcements */}
          <div className="cp-card p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-cp-line">
              <Megaphone size={16} className="text-cp-primary" aria-hidden="true" />
              <h2 className="text-base font-bold text-cp-ink">Class Announcements</h2>
            </div>

            <form onSubmit={handlePostAnnouncement} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={annText}
                onChange={(e) => setAnnText(e.target.value)}
                placeholder="Broadcast an update to Class 10A..."
                className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-cp-muted px-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                />
                Pin
              </label>
              <button
                type="submit"
                disabled={!annText.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary disabled:opacity-45 whitespace-nowrap"
              >
                <Send size={13} aria-hidden="true" />
                Post
              </button>
            </form>

            <div className="divide-y divide-cp-line">
              {state.announcements.slice(0, 3).map((an) => (
                <div key={an.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 text-sm text-cp-ink">
                    {an.pinned && <Pin size={13} className="text-cp-primary mt-1 shrink-0" aria-hidden="true" />}
                    <span>{an.text}</span>
                  </div>
                  <span className="text-xs text-cp-muted font-mono shrink-0">
                    {formatShortDate(an.at)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
