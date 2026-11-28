import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Coins,
  FileCheck2,
  Flame,
  Pin,
  Radio,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';
import {
  assignmentStatus,
  challengeDoneToday,
  levelInfo,
  openLesson,
  studentNextSteps,
  todayKey,
  type NextStep,
} from '../lib/learning';
import { LivePulsePanel } from './LivePulsePanel';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const KIND_ICON: Record<NextStep['kind'], typeof Zap> = {
  assignment: FileCheck2,
  challenge: Zap,
  lesson: BookOpen,
  done: Sparkles,
};

export function StudentHome() {
  const { state, currentUser, setActiveSection } = useClassPulse();
  if (!state) return null;

  const uid = currentUser.id;
  const record = state.students.find((s) => s.id === uid) ?? state.students[0];
  const steps = studentNextSteps(state, currentUser);
  const [hero, ...rest] = steps;
  const lvl = levelInfo(currentUser.xp);

  const go = (step: NextStep) => {
    if (step.lessonId) openLesson(step.lessonId);
    else setActiveSection(step.section);
  };

  const lessonsDone = state.library.filter((l) => l.completedBy.includes(uid)).length;
  const workIn = state.assignments.filter((a) => {
    const st = assignmentStatus(a, uid);
    return st === 'submitted' || st === 'graded';
  }).length;
  const challengeDone = challengeDoneToday(currentUser);

  // "Today" checklist: three small wins that keep the streak alive.
  const pendingAssignments = state.assignments.filter((a) => {
    const st = assignmentStatus(a, uid);
    return st === 'todo' || st === 'overdue' || st === 'resubmit';
  });
  const today = [
    {
      id: 'challenge',
      label: 'Finish the daily challenge',
      done: challengeDone,
      onClick: () => setActiveSection('arcade'),
    },
    {
      id: 'lesson',
      label: lessonsDone === state.library.length ? 'All lessons complete' : 'Complete a lesson',
      done: currentUser.lastLessonDate === todayKey() || lessonsDone === state.library.length,
      onClick: () => setActiveSection('library'),
    },
    {
      id: 'work',
      label: pendingAssignments.length ? `Submit ${pendingAssignments.length} pending assignment${pendingAssignments.length === 1 ? '' : 's'}` : 'All work submitted',
      done: pendingAssignments.length === 0,
      onClick: () => setActiveSection('assignments'),
    },
  ];
  const todayDone = today.filter((t) => t.done).length;

  const urgentNotice = state.notices.find((n) => n.urgent && !n.acknowledgedBy.includes(uid));
  const weakest = [...state.subjects].sort(
    (a, b) => (record.subjectScores[a.id] ?? a.classAvg) - (record.subjectScores[b.id] ?? b.classAvg)
  )[0];
  const HeroIcon = KIND_ICON[hero.kind];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">
            {record.roll} · {state.className}
          </p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            {getGreeting()}, {currentUser.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            {currentUser.goal ? `Your goal: ${currentUser.goal}.` : 'Small steps every day add up.'}{' '}
            {currentUser.activeToday
              ? `You're active today — ${currentUser.streak}-day streak.`
              : `Do one activity today to make it a ${currentUser.streak + 1}-day streak.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('achievements')}
          className="cp-card cp-card-hover px-4 py-3 text-left w-full sm:w-auto sm:min-w-[15rem]"
          aria-label={`Level ${lvl.level}, ${lvl.toNext} XP to next level. Open achievements.`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-cp-ink inline-flex items-center gap-1.5">
              <Trophy size={14} className="text-cp-primary" aria-hidden="true" />
              Level {lvl.level}
            </span>
            <span className="inline-flex items-center gap-3 font-mono tabular-nums text-cp-muted">
              <span className="inline-flex items-center gap-1">
                <Flame size={13} className={currentUser.activeToday ? 'text-orange-500' : 'text-cp-muted'} aria-hidden="true" />
                {currentUser.streak}d
              </span>
              <span className="inline-flex items-center gap-1">
                <Coins size={13} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
                {currentUser.coins}
              </span>
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-cp-raised overflow-hidden">
            <div className="h-full rounded-full bg-cp-primary transition-all duration-500" style={{ width: `${lvl.pct}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-cp-muted font-mono tabular-nums">
            {lvl.toNext} XP to level {lvl.level + 1}
          </p>
        </button>
      </div>

      {urgentNotice && (
        <button
          type="button"
          onClick={() => setActiveSection('notices')}
          className="w-full flex items-center gap-3 p-3.5 rounded-xl border border-cp-warn/40 bg-cp-warn/8 text-left hover:border-cp-warn/70"
        >
          <AlertTriangle size={17} className="text-cp-warn shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0 text-sm text-cp-ink">
            <span className="font-semibold">Urgent notice:</span> <span className="truncate">{urgentNotice.title}</span>
          </span>
          <span className="text-xs font-semibold text-cp-warn shrink-0">Read &amp; acknowledge</span>
        </button>
      )}

      {/* Up next + Today */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section className="cp-card overflow-hidden lg:col-span-8" aria-labelledby="up-next-title">
          <div
            className={`p-5 md:p-6 ${
              hero.tone === 'urgent' ? 'bg-cp-bad/[0.05]' : hero.kind === 'done' ? 'bg-cp-good/[0.06]' : 'bg-cp-primary/[0.06]'
            }`}
          >
            <p id="up-next-title" className="text-xs font-semibold text-cp-muted uppercase tracking-wide">
              Up next
            </p>
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-4">
              <span
                className={`h-12 w-12 shrink-0 rounded-2xl grid place-items-center ${
                  hero.tone === 'urgent' ? 'bg-cp-bad/12 text-cp-bad' : hero.kind === 'done' ? 'bg-cp-good/12 text-cp-good' : 'bg-cp-primary/12 text-cp-primary'
                }`}
              >
                <HeroIcon size={22} aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg md:text-xl font-bold text-cp-ink">{hero.title}</h2>
                <p className="text-sm text-cp-muted mt-0.5">{hero.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => go(hero)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90 shrink-0"
              >
                {hero.cta}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
            {hero.reward && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Coins size={13} aria-hidden="true" />
                {hero.reward}
              </p>
            )}
          </div>
          {rest.length > 0 && (
            <ul className="divide-y divide-cp-line">
              {rest.slice(0, 3).map((step) => {
                const Icon = KIND_ICON[step.kind];
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => go(step)}
                      className="w-full px-5 md:px-6 py-3.5 flex items-center gap-3 text-left hover:bg-cp-raised group"
                    >
                      <Icon
                        size={16}
                        className={`shrink-0 ${step.tone === 'urgent' ? 'text-cp-bad' : 'text-cp-muted'}`}
                        aria-hidden="true"
                      />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-cp-ink truncate">{step.title}</span>
                        <span className="block text-xs text-cp-muted truncate">{step.detail}</span>
                      </span>
                      {step.reward && (
                        <span className="hidden sm:inline text-[11px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                          {step.reward}
                        </span>
                      )}
                      <ArrowRight
                        size={15}
                        className="text-cp-muted shrink-0 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="cp-card p-5 lg:col-span-4 flex flex-col" aria-labelledby="today-title">
          <div className="flex items-center justify-between">
            <h2 id="today-title" className="text-base font-bold text-cp-ink">
              Today
            </h2>
            <span className="text-xs font-mono tabular-nums text-cp-muted">
              {todayDone}/{today.length} done
            </span>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-cp-raised overflow-hidden">
            <div
              className="h-full rounded-full bg-cp-good transition-all duration-500"
              style={{ width: `${(todayDone / today.length) * 100}%` }}
            />
          </div>
          <ul className="mt-4 space-y-1">
            {today.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={t.onClick}
                  className="w-full flex items-center gap-2.5 px-2 py-2 -mx-2 rounded-lg text-left hover:bg-cp-raised"
                >
                  {t.done ? (
                    <CheckCircle2 size={18} className="text-cp-good shrink-0" aria-label="Done" />
                  ) : (
                    <Circle size={18} className="text-cp-line shrink-0" aria-label="Not done" />
                  )}
                  <span className={`text-sm ${t.done ? 'text-cp-muted line-through decoration-cp-muted/50' : 'text-cp-ink font-medium'}`}>
                    {t.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-auto pt-4 text-xs text-cp-muted">
            {todayDone === today.length
              ? 'Everything done for today. See you tomorrow!'
              : currentUser.activeToday
                ? 'Your streak is safe for today. Keep going for extra XP.'
                : 'Any one of these keeps your streak alive.'}
          </p>
        </section>
      </div>

      {/* Progress snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'Lessons',
            value: `${lessonsDone}/${state.library.length}`,
            hint: 'Completed',
            Icon: BookOpen,
            tone: 'text-cp-primary',
            to: 'library' as const,
          },
          {
            label: 'Assignments',
            value: `${workIn}/${state.assignments.length}`,
            hint: 'Submitted',
            Icon: FileCheck2,
            tone: 'text-cp-accent',
            to: 'assignments' as const,
          },
          {
            label: 'Average',
            value: `${record.average}%`,
            hint: `Attendance ${record.attendance}%`,
            Icon: Award,
            tone: 'text-cp-good',
            to: 'achievements' as const,
          },
          {
            label: 'Badges',
            value: `${state.achievements.filter((a) => a.unlocked).length}/${state.achievements.length}`,
            hint: 'Unlocked',
            Icon: Trophy,
            tone: 'text-amber-600 dark:text-amber-400',
            to: 'achievements' as const,
          },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => setActiveSection(k.to)}
            className="cp-card cp-card-hover p-4 text-left"
          >
            <span className="flex items-center justify-between text-xs text-cp-muted">
              {k.label}
              <k.Icon size={15} className={k.tone} aria-hidden="true" />
            </span>
            <span className="block text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">{k.value}</span>
            <span className="block text-xs text-cp-muted mt-1">{k.hint}</span>
          </button>
        ))}
      </div>

      {/* Live class */}
      {state.liveSession.active ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-cp-ink">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-cp-bad opacity-60 animate-ping" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cp-bad" />
            </span>
            Live class now · {state.liveSession.topic}
          </div>
          <LivePulsePanel compact />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setActiveSection('meetings')}
          className="w-full cp-card p-4 flex items-center gap-3 text-left hover:border-cp-ink/20"
        >
          <Radio size={17} className="text-cp-muted" aria-hidden="true" />
          <span className="flex-1 text-sm text-cp-muted">No live class right now. See the schedule.</span>
          <ArrowRight size={15} className="text-cp-muted" aria-hidden="true" />
        </button>
      )}

      {/* Subjects + announcements */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section className="cp-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
            <h2 className="text-base font-bold text-cp-ink">Subject mastery</h2>
            <span className="text-xs text-cp-muted">Latest assessments</span>
          </div>
          <div className="mt-4 space-y-3.5">
            {state.subjects.map((subj) => {
              const score = record.subjectScores[subj.id] ?? subj.classAvg;
              const delta = record.subjectTrends[subj.id] ?? 0;
              const lesson = state.library.find((l) => l.subjectId === subj.id && !l.completedBy.includes(uid));
              const isFocus = subj.id === weakest?.id;
              return (
                <div key={subj.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-cp-ink inline-flex items-center gap-2 min-w-0">
                      <span className="truncate">{subj.name}</span>
                      {isFocus && (
                        <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-cp-warn/12 text-cp-warn shrink-0">
                          Focus
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2.5 font-mono tabular-nums text-xs shrink-0">
                      {lesson && (
                        <button
                          type="button"
                          onClick={() => openLesson(lesson.id)}
                          className="font-sans font-semibold text-cp-primary hover:underline"
                        >
                          Revise
                        </button>
                      )}
                      <span className={delta >= 0 ? 'text-cp-good' : 'text-cp-bad'}>{delta >= 0 ? `+${delta}%` : `${delta}%`}</span>
                      <span className="font-bold text-cp-ink text-sm">{score}%</span>
                    </span>
                  </div>
                  <div
                    className="h-2 w-full rounded-full bg-cp-raised overflow-hidden"
                    role="progressbar"
                    aria-label={`${subj.name} mastery`}
                    aria-valuenow={score}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${score}%`, backgroundColor: subj.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="cp-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-cp-line">
            <h2 className="text-base font-bold text-cp-ink">Class announcements</h2>
            <button
              type="button"
              onClick={() => setActiveSection('notices')}
              className="text-xs font-semibold text-cp-primary hover:underline"
            >
              Notice board
            </button>
          </div>
          <ul className="mt-2 divide-y divide-cp-line">
            {state.announcements.slice(0, 3).map((an) => (
              <li key={an.id} className="py-3 flex items-start gap-2.5">
                {an.pinned ? (
                  <Pin size={13} className="text-cp-primary mt-1 shrink-0" aria-label="Pinned" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-cp-line mt-2 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-sm text-cp-ink">{an.text}</p>
                  <p className="text-[11px] text-cp-muted mt-0.5">
                    {an.author} · {new Date(an.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
