import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Gamepad2,
  Lightbulb,
  Loader2,
  PartyPopper,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  StepForward,
  Target,
  XCircle,
  Zap,
} from 'lucide-react';
import { useClassPulse, type ArcadeResult } from '../context/ClassPulseContext';
import type { LibraryLesson } from '../types';
import {
  challengeDoneToday,
  levelInfo,
  lessonsByNeed,
  nextLesson,
  openLesson,
  readLessonFromHash,
} from '../lib/learning';
import { EmptyState } from './ui';

export function LibraryArcadeView({ mode }: { mode: 'library' | 'arcade' }) {
  return mode === 'library' ? <LibraryView /> : <ArcadeView />;
}

/* -------------------------------------------------------------------------- */
/*                                  Library                                   */
/* -------------------------------------------------------------------------- */

type StatusFilter = 'all' | 'todo' | 'done';

function LibraryView() {
  const { state, currentUser } = useClassPulse();
  const [lessonId, setLessonId] = useState<string | null>(() => readLessonFromHash());
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState<string>('all');
  const [status, setStatus] = useState<StatusFilter>('all');

  // "#/library/<id>" opens a lesson; Back returns to the catalogue.
  useEffect(() => {
    const sync = () => setLessonId(readLessonFromHash());
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  if (!state) return null;

  const isStudent = currentUser.role === 'student';
  const uid = currentUser.id;
  const lesson = lessonId ? state.library.find((l) => l.id === lessonId) : undefined;

  if (lessonId && lesson) {
    return <LessonViewer lesson={lesson} />;
  }

  const ordered = isStudent ? lessonsByNeed(state, uid) : state.library;
  const recommended = isStudent ? nextLesson(state, uid) : undefined;
  const doneCount = state.library.filter((l) => l.completedBy.includes(uid)).length;
  const total = state.library.length;
  const pct = Math.round((doneCount / Math.max(1, total)) * 100);

  const subjectsWithLessons = state.subjects.filter((s) => state.library.some((l) => l.subjectId === s.id));
  const q = query.trim().toLowerCase();
  const filtered = ordered.filter((l) => {
    const done = l.completedBy.includes(uid);
    if (subject !== 'all' && l.subjectId !== subject) return false;
    if (status === 'todo' && done) return false;
    if (status === 'done' && !done) return false;
    if (!q) return true;
    return [l.title, l.summary, l.subject, ...l.keyPoints].some((t) => t.toLowerCase().includes(q));
  });
  const hasFilters = q !== '' || subject !== 'all' || status !== 'all';

  return (
    <div className="space-y-6">
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">{state.className} · Concept lessons</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">Lessons</h1>
          <p className="text-sm text-cp-muted mt-1">
            Short, focused lessons with a worked example and a quick check at the end.
            {isStudent && ' Your weakest subjects are listed first.'}
          </p>
        </div>
        {isStudent && (
          <div className="cp-card px-4 py-3 w-full sm:w-auto sm:min-w-[13rem]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-cp-ink">Your progress</span>
              <span className="font-mono tabular-nums text-cp-muted">
                {doneCount}/{total}
              </span>
            </div>
            <div
              className="mt-2 h-2 rounded-full bg-cp-raised overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Lessons completed"
            >
              <div className="h-full rounded-full bg-cp-good transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>

      {isStudent && recommended && !hasFilters && (
        <section className="cp-card overflow-hidden">
          <div className="p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between bg-cp-primary/[0.06]">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-cp-primary inline-flex items-center gap-1.5">
                <Sparkles size={13} aria-hidden="true" />
                Recommended next
              </p>
              <h2 className="text-lg md:text-xl font-bold text-cp-ink mt-1">{recommended.title}</h2>
              <p className="text-sm text-cp-muted mt-1">
                {recommended.subject} · {recommended.durationMin} min · picked because{' '}
                {recommended.subject} is your lowest-scoring subject with an unfinished lesson.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openLesson(recommended.id)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90 shrink-0"
            >
              <Play size={15} aria-hidden="true" />
              Start lesson
            </button>
          </div>
        </section>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <label className="relative flex-1 min-w-0">
          <span className="sr-only">Search lessons</span>
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-cp-muted pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics, e.g. matrices, VSEPR…"
            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by subject">
          {[{ id: 'all', name: 'All subjects' }, ...subjectsWithLessons].map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={subject === s.id}
              onClick={() => setSubject(s.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                subject === s.id
                  ? 'bg-cp-primary border-transparent'
                  : 'border-cp-line text-cp-muted hover:text-cp-ink hover:bg-cp-raised'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
        {isStudent && (
          <div className="inline-flex p-1 rounded-xl bg-cp-raised border border-cp-line self-start" role="group" aria-label="Filter by status">
            {(
              [
                ['all', 'All'],
                ['todo', 'To do'],
                ['done', 'Completed'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={status === id}
                onClick={() => setStatus(id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg ${
                  status === id ? 'bg-cp-surface text-cp-ink shadow-cp' : 'text-cp-muted hover:text-cp-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="cp-card">
          <EmptyState
            icon={Search}
            title={status === 'todo' && !q && subject === 'all' ? 'Every lesson is complete' : 'No lessons match'}
            body={
              status === 'todo' && !q && subject === 'all'
                ? 'Great work. Review any lesson again, or test yourself in Practice.'
                : 'Try a different search or clear the filters.'
            }
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSubject('all');
                  setStatus('all');
                }}
                className="mt-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
              >
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((l) => {
            const done = l.completedBy.includes(uid);
            const color = state.subjects.find((s) => s.id === l.subjectId)?.color ?? 'rgb(var(--cp-primary))';
            const isRec = recommended?.id === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => openLesson(l.id)}
                className="cp-card cp-card-hover p-5 text-left flex flex-col gap-3 group"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-cp-muted min-w-0">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                    <span className="truncate">{l.subject}</span>
                  </span>
                  {done ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-cp-good">
                      <CheckCircle2 size={13} aria-hidden="true" />
                      Completed
                    </span>
                  ) : isRec ? (
                    <span className="font-semibold text-cp-primary">Recommended</span>
                  ) : (
                    <span className="text-cp-muted">Not started</span>
                  )}
                </div>
                <span className="block text-base font-bold text-cp-ink leading-snug font-display">{l.title}</span>
                <span className="block text-sm text-cp-muted line-clamp-2">{l.summary}</span>
                <div className="mt-auto pt-3 border-t border-cp-line flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 text-cp-muted">
                    <Clock size={12} aria-hidden="true" />
                    {l.durationMin} min · {l.keyPoints.length} key ideas
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-cp-primary">
                    {done ? 'Review' : isStudent ? 'Start' : 'Open'}
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type LessonStep = 'overview' | 'ideas' | 'example' | 'check';

function LessonViewer({ lesson }: { lesson: LibraryLesson }) {
  const { state, currentUser, completeLesson, setActiveSection } = useClassPulse();
  const isStudent = currentUser.role === 'student';
  const uid = currentUser.id;
  const alreadyDone = lesson.completedBy.includes(uid);

  const steps = useMemo<{ id: LessonStep; label: string }[]>(
    () =>
      [
        { id: 'overview' as const, label: 'Overview' },
        { id: 'ideas' as const, label: 'Key ideas' },
        lesson.example ? { id: 'example' as const, label: 'Worked example' } : null,
        lesson.check ? { id: 'check' as const, label: 'Quick check' } : null,
      ].filter((s): s is { id: LessonStep; label: string } => s !== null),
    [lesson.example, lesson.check]
  );

  const [stepIdx, setStepIdx] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [justEarned, setJustEarned] = useState(false);

  // Reset when switching lessons (e.g. "Next lesson").
  useEffect(() => {
    setStepIdx(0);
    setChoice(null);
    setFinished(false);
    setJustEarned(false);
    window.scrollTo({ top: 0 });
  }, [lesson.id]);

  if (!state) return null;

  const step = steps[stepIdx];
  const isLast = stepIdx === steps.length - 1;
  const checkAnswered = choice !== null;
  const checkCorrect = lesson.check && choice === lesson.check.answer;
  const upNext = isStudent ? nextLesson(state, uid, lesson.id) : undefined;
  const color = state.subjects.find((s) => s.id === lesson.subjectId)?.color;

  const backToLibrary = () => setActiveSection('library');

  const handleComplete = async () => {
    if (!isStudent || alreadyDone) {
      setFinished(true);
      return;
    }
    setSaving(true);
    const ok = await completeLesson(lesson.id);
    setSaving(false);
    if (ok) {
      setJustEarned(true);
      setFinished(true);
    }
  };

  if (finished) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="cp-card p-8 text-center space-y-4 animate-cp-pop">
          <span className="mx-auto h-14 w-14 rounded-2xl bg-cp-good/12 text-cp-good grid place-items-center">
            <PartyPopper size={26} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-cp-ink">Lesson complete</h1>
            <p className="text-sm text-cp-muted mt-1">
              {lesson.title} · {lesson.subject}
            </p>
          </div>
          {justEarned && (
            <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold">
              <Coins size={14} aria-hidden="true" />
              +15 XP · +5 coins added
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
            {upNext ? (
              <button
                type="button"
                onClick={() => openLesson(upNext.id)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90"
              >
                Next: {upNext.title}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSection('arcade')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90"
              >
                <Zap size={15} aria-hidden="true" />
                Test yourself in Practice
              </button>
            )}
            <button
              type="button"
              onClick={backToLibrary}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
            >
              All lessons
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button
        type="button"
        onClick={backToLibrary}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-cp-muted hover:text-cp-ink"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        All lessons
      </button>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-cp-muted">
          <span className="inline-flex items-center gap-1.5">
            {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />}
            {lesson.subject}
          </span>
          <span aria-hidden="true">·</span>
          <span>{lesson.durationMin} min</span>
          {alreadyDone && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-cp-good">
                <CheckCircle2 size={12} aria-hidden="true" />
                Completed
              </span>
            </>
          )}
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink">{lesson.title}</h1>
      </header>

      {/* Stepper */}
      <nav aria-label="Lesson steps">
        <ol className="flex gap-1.5">
          {steps.map((s, i) => {
            const state_ = i < stepIdx ? 'done' : i === stepIdx ? 'current' : 'todo';
            return (
              <li key={s.id} className="flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setStepIdx(i)}
                  aria-current={state_ === 'current' ? 'step' : undefined}
                  className="w-full text-left group"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-colors ${
                      state_ === 'todo' ? 'bg-cp-line' : state_ === 'done' ? 'bg-cp-good' : 'bg-cp-primary'
                    }`}
                  />
                  <span
                    className={`mt-1.5 block text-[11px] font-semibold truncate ${
                      state_ === 'current' ? 'text-cp-ink' : 'text-cp-muted group-hover:text-cp-ink'
                    }`}
                  >
                    {i + 1}. {s.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section key={step.id} className="cp-card p-5 md:p-7 animate-cp-in min-h-[16rem]">
        {step.id === 'overview' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-cp-ink">What this lesson covers</h2>
            <p className="text-base text-cp-ink leading-relaxed">{lesson.summary}</p>
            <div className="grid sm:grid-cols-3 gap-3 pt-2">
              <div className="cp-surface p-3">
                <p className="text-[11px] text-cp-muted">Time</p>
                <p className="text-sm font-bold text-cp-ink">{lesson.durationMin} minutes</p>
              </div>
              <div className="cp-surface p-3">
                <p className="text-[11px] text-cp-muted">Key ideas</p>
                <p className="text-sm font-bold text-cp-ink">{lesson.keyPoints.length}</p>
              </div>
              <div className="cp-surface p-3">
                <p className="text-[11px] text-cp-muted">Ends with</p>
                <p className="text-sm font-bold text-cp-ink">{lesson.check ? '1 quick question' : 'A recap'}</p>
              </div>
            </div>
          </div>
        )}

        {step.id === 'ideas' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-cp-ink">Key ideas</h2>
            <ol className="space-y-3">
              {lesson.keyPoints.map((kp, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="h-7 w-7 shrink-0 rounded-lg bg-cp-primary/10 text-cp-primary grid place-items-center text-xs font-bold font-mono">
                    {i + 1}
                  </span>
                  <p className="text-[15px] text-cp-ink leading-relaxed pt-0.5">{kp}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {step.id === 'example' && lesson.example && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-cp-ink inline-flex items-center gap-2">
              <Lightbulb size={18} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Worked example
            </h2>
            <p className="text-[15px] text-cp-ink leading-relaxed p-4 rounded-xl bg-cp-raised border border-cp-line">
              {lesson.example}
            </p>
          </div>
        )}

        {step.id === 'check' && lesson.check && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-cp-ink inline-flex items-center gap-2">
              <Target size={18} className="text-cp-primary" aria-hidden="true" />
              Quick check
            </h2>
            <p className="text-[15px] font-semibold text-cp-ink">{lesson.check.q}</p>
            <div className="grid sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Answer options">
              {lesson.check.options.map((opt, i) => {
                const picked = choice === i;
                const right = i === lesson.check!.answer;
                const reveal = checkAnswered && (picked || (right && checkCorrect));
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    onClick={() => setChoice(i)}
                    className={`p-3.5 rounded-xl border text-left text-sm font-medium flex items-center gap-2.5 ${
                      reveal && right
                        ? 'border-cp-good/60 bg-cp-good/10 text-cp-ink'
                        : reveal && picked
                          ? 'border-cp-bad/60 bg-cp-bad/10 text-cp-ink'
                          : 'border-cp-line bg-cp-surface hover:border-cp-ink/30 text-cp-ink'
                    }`}
                  >
                    {reveal && right ? (
                      <CheckCircle2 size={16} className="text-cp-good shrink-0" aria-hidden="true" />
                    ) : reveal && picked ? (
                      <XCircle size={16} className="text-cp-bad shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="font-mono text-xs text-cp-muted w-4 shrink-0">{String.fromCharCode(65 + i)}.</span>
                    )}
                    {opt}
                  </button>
                );
              })}
            </div>
            {checkAnswered && (
              <p
                role="status"
                className={`text-sm p-3.5 rounded-xl border ${
                  checkCorrect ? 'border-cp-good/40 bg-cp-good/8 text-cp-ink' : 'border-cp-warn/40 bg-cp-warn/8 text-cp-ink'
                }`}
              >
                <span className="font-bold">{checkCorrect ? 'Correct. ' : 'Not quite — try another option. '}</span>
                {checkCorrect && lesson.check.explanation}
              </p>
            )}
          </div>
        )}
      </section>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          disabled={stepIdx === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink disabled:opacity-40 hover:border-cp-ink/30"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back
        </button>
        {isLast ? (
          <div className="flex items-center gap-3">
            {step.id === 'check' && !checkCorrect && !alreadyDone && (
              <span className="hidden sm:inline text-xs text-cp-muted">Answer correctly to finish</span>
            )}
            <button
              type="button"
              onClick={handleComplete}
              disabled={saving || (step.id === 'check' && !checkCorrect && !alreadyDone)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90 disabled:opacity-45"
            >
              {saving ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
              {alreadyDone || !isStudent ? 'Finish review' : 'Complete lesson · +15 XP'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90"
          >
            Continue
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-cp-muted pt-2">
        <span>Still confused?</span>
        <button
          type="button"
          onClick={() => setActiveSection('assistant')}
          className="inline-flex items-center gap-1 font-semibold text-cp-primary hover:underline"
        >
          <Bot size={13} aria-hidden="true" />
          Ask the AI Tutor
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('doubts')}
          className="font-semibold text-cp-primary hover:underline"
        >
          Post in Doubt Lab
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Arcade                                    */
/* -------------------------------------------------------------------------- */

type QuizPhase = 'intro' | 'question' | 'submitting' | 'results';

function ArcadeView() {
  const { state, currentUser, setActiveSection } = useClassPulse();
  const { completeArcade } = useClassPulse();

  const [phase, setPhase] = useState<QuizPhase>('intro');
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<ArcadeResult | null>(null);

  const questions = state?.dailyQuestions ?? [];
  const currentQ = questions[qIndex];
  const chosen = answers[qIndex];
  const answered = chosen !== undefined;
  const isStudent = currentUser.role === 'student';
  const claimed = challengeDoneToday(currentUser);

  const choose = (idx: number) => {
    if (answered || phase !== 'question') return;
    setAnswers((prev) => {
      const next = [...prev];
      next[qIndex] = idx;
      return next;
    });
    setShowHint(false);
  };

  const advance = async () => {
    if (qIndex < questions.length - 1) {
      setQIndex((i) => i + 1);
      return;
    }
    setPhase('submitting');
    const res = await completeArcade(answers);
    const correct = questions.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 1 : 0), 0);
    setResult(res ?? { correct, total: questions.length, practice: true, reward: null });
    setPhase('results');
  };

  const start = () => {
    setPhase('question');
    setQIndex(0);
    setAnswers([]);
    setShowHint(false);
    setResult(null);
  };

  // Keyboard: 1–4 / A–D pick an answer, Enter moves on, H toggles the hint.
  useEffect(() => {
    if (phase !== 'question' || !currentQ) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const n = '1234'.indexOf(k) >= 0 ? Number(k) - 1 : 'abcd'.indexOf(k);
      if (n >= 0 && n < currentQ.options.length) {
        e.preventDefault();
        choose(n);
      } else if (k === 'enter' && answered) {
        e.preventDefault();
        void advance();
      } else if (k === 'h' && !answered) {
        e.preventDefault();
        setShowHint((v) => !v);
      } else if (/^[1-9]$/.test(k)) {
        // Swallow the other digits so the global 1–9 section shortcuts don't fire mid-quiz.
        e.preventDefault();
      }
    };
    // Capture phase runs before the app-wide shortcut listener.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (!state) return null;
  const lvl = levelInfo(currentUser.xp);

  // A lesson to revise for the first missed question's subject.
  const missed = questions.filter((q, i) => answers[i] !== q.answer);
  const reviseLesson = missed.length
    ? state.library.find((l) => missed.some((q) => q.subject === l.subject))
    : undefined;

  return (
    <div className="space-y-6">
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">Practice · {state.className}</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">Practice</h1>
          <p className="text-sm text-cp-muted mt-1">
            A two-minute daily challenge with instant explanations, plus interactive algorithm traces.
          </p>
        </div>
        {isStudent && (
          <div className="cp-card px-4 py-3 w-full sm:w-auto sm:min-w-[14rem] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-cp-ink">Level {lvl.level}</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-cp-muted">
                <Coins size={12} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
                {currentUser.coins}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-cp-raised overflow-hidden">
              <div className="h-full rounded-full bg-cp-primary transition-all duration-500" style={{ width: `${lvl.pct}%` }} />
            </div>
            <p className="text-[11px] text-cp-muted font-mono tabular-nums">{lvl.toNext} XP to level {lvl.level + 1}</p>
          </div>
        )}
      </div>

      <section className="cp-card p-5 md:p-6 space-y-4" aria-labelledby="daily-challenge-title">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-cp-line">
          <div className="flex items-center gap-2">
            <Zap size={18} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2 id="daily-challenge-title" className="text-lg font-bold text-cp-ink">
              Daily 3-question challenge
            </h2>
          </div>
          {isStudent && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                claimed ? 'bg-cp-good/10 text-cp-good' : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {claimed ? 'Today’s reward claimed · practice mode' : 'Up to 40 coins + 60 XP today'}
            </span>
          )}
        </div>

        {phase === 'intro' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q) => (
                  <span key={q.id} className="text-[11px] font-semibold px-2 py-1 rounded-md bg-cp-raised border border-cp-line text-cp-muted">
                    {q.subject} · {q.topic}
                  </span>
                ))}
              </div>
              <p className="text-sm text-cp-muted">
                {claimed
                  ? 'You’ve already earned today’s reward. Replay as often as you like to practise; a new challenge pays out tomorrow.'
                  : 'Answer three questions. Each one has a hint and an explanation. Keyboard: 1–4 to answer, Enter for next.'}
              </p>
            </div>
            <button
              type="button"
              onClick={start}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Play size={15} aria-hidden="true" />
              {claimed ? 'Practise again' : 'Start challenge'}
            </button>
          </div>
        )}

        {(phase === 'question' || phase === 'submitting') && currentQ && (
          <div className="space-y-4">
            <div className="flex items-center gap-2" aria-hidden="true">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    answers[idx] !== undefined
                      ? answers[idx] === q.answer
                        ? 'bg-cp-good'
                        : 'bg-cp-bad'
                      : idx === qIndex
                        ? 'bg-cp-primary'
                        : 'bg-cp-line'
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-cp-muted">
              Question {qIndex + 1} of {questions.length} · {currentQ.subject} · {currentQ.topic}
            </p>
            <h3 className="text-lg font-bold text-cp-ink">{currentQ.q}</h3>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {currentQ.options.map((opt, idx) => {
                const isSelected = chosen === idx;
                const isRight = idx === currentQ.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={answered}
                    onClick={() => choose(idx)}
                    className={`p-3.5 rounded-xl border text-left text-sm font-medium flex items-center gap-2.5 disabled:cursor-default ${
                      answered && isRight
                        ? 'border-cp-good/60 bg-cp-good/10 text-cp-ink'
                        : answered && isSelected
                          ? 'border-cp-bad/60 bg-cp-bad/10 text-cp-ink'
                          : answered
                            ? 'border-cp-line bg-cp-surface text-cp-muted'
                            : 'border-cp-line bg-cp-surface hover:border-cp-ink/30 text-cp-ink'
                    }`}
                  >
                    {answered && isRight ? (
                      <CheckCircle2 size={16} className="text-cp-good shrink-0" aria-hidden="true" />
                    ) : answered && isSelected ? (
                      <XCircle size={16} className="text-cp-bad shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="cp-kbd shrink-0">{idx + 1}</span>
                    )}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {answered ? (
              <p
                role="status"
                className={`text-sm p-3.5 rounded-xl border text-cp-ink ${
                  chosen === currentQ.answer ? 'border-cp-good/40 bg-cp-good/8' : 'border-cp-bad/30 bg-cp-bad/6'
                }`}
              >
                <span className="font-bold">{chosen === currentQ.answer ? 'Correct. ' : 'Not this time. '}</span>
                {currentQ.explanation}
              </p>
            ) : (
              showHint && (
                <p className="text-sm text-cp-muted p-3.5 rounded-xl bg-cp-raised border border-cp-line">
                  <span className="font-semibold text-cp-ink">Hint: </span>
                  {currentQ.hint}
                </p>
              )
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {!answered ? (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cp-primary"
                >
                  <Lightbulb size={14} aria-hidden="true" />
                  {showHint ? 'Hide hint' : 'Show hint'}
                </button>
              ) : (
                <span />
              )}
              {answered && (
                <button
                  type="button"
                  onClick={() => void advance()}
                  disabled={phase === 'submitting'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90 disabled:opacity-60"
                >
                  {phase === 'submitting' && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                  {qIndex < questions.length - 1 ? 'Next question' : 'See results'}
                  {phase !== 'submitting' && <ArrowRight size={15} aria-hidden="true" />}
                </button>
              )}
            </div>
          </div>
        )}

        {phase === 'results' && result && (
          <div className="space-y-5 animate-cp-in">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <ScoreRing correct={result.correct} total={result.total} />
              <div className="space-y-1.5">
                <p className="text-xl font-extrabold text-cp-ink">
                  {result.correct === result.total
                    ? 'Perfect score!'
                    : result.correct >= Math.ceil(result.total / 2)
                      ? 'Nice work'
                      : 'Good effort — review below'}
                </p>
                {result.reward ? (
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
                    <Coins size={15} aria-hidden="true" />+{result.reward.coins} coins · +{result.reward.xp} XP earned
                  </p>
                ) : (
                  <p className="text-sm text-cp-muted">
                    {isStudent ? 'Practice round — today’s reward was already claimed.' : 'Preview round — rewards are for students.'}
                  </p>
                )}
              </div>
            </div>

            <ol className="space-y-2.5">
              {questions.map((q, i) => {
                const ok = answers[i] === q.answer;
                return (
                  <li key={q.id} className="p-3.5 rounded-xl border border-cp-line bg-cp-raised flex gap-3">
                    {ok ? (
                      <CheckCircle2 size={17} className="text-cp-good shrink-0 mt-0.5" aria-label="Correct" />
                    ) : (
                      <XCircle size={17} className="text-cp-bad shrink-0 mt-0.5" aria-label="Incorrect" />
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-cp-ink">{q.q}</p>
                      {!ok && (
                        <p className="text-xs text-cp-muted">
                          You answered <span className="font-semibold text-cp-bad">{q.options[answers[i]]}</span> · correct
                          answer <span className="font-semibold text-cp-good">{q.options[q.answer]}</span>
                        </p>
                      )}
                      <p className="text-xs text-cp-muted">{q.explanation}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-col sm:flex-row gap-2">
              {reviseLesson && (
                <button
                  type="button"
                  onClick={() => openLesson(reviseLesson.id)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-cp-primary hover:opacity-90"
                >
                  <BookOpen size={15} aria-hidden="true" />
                  Revise: {reviseLesson.title}
                </button>
              )}
              <button
                type="button"
                onClick={start}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Practise again
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('dashboard')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl text-cp-muted hover:text-cp-ink"
              >
                Back to Home
              </button>
            </div>
          </div>
        )}
      </section>

      <BinarySearchTrace />
    </div>
  );
}

function ScoreRing({ correct, total }: { correct: number; total: number }) {
  const pct = correct / Math.max(1, total);
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-24 w-24 shrink-0" role="img" aria-label={`${correct} of ${total} correct`}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-cp-line" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className={`transition-[stroke-dashoffset] duration-700 ${pct === 1 ? 'stroke-cp-good' : 'stroke-cp-primary'}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xl font-extrabold font-mono tabular-nums text-cp-ink">
        {correct}/{total}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        Binary search interactive trace                     */
/* -------------------------------------------------------------------------- */

const BS_ARRAY = [3, 8, 15, 21, 29, 37, 44, 52];

function BinarySearchTrace() {
  const [target, setTarget] = useState<number>(37);
  const [bsLow, setBsLow] = useState(0);
  const [bsHigh, setBsHigh] = useState(BS_ARRAY.length - 1);
  const [bsSteps, setBsSteps] = useState<Array<{ low: number; high: number; mid: number; val: number }>>([]);
  const [bsFoundIdx, setBsFoundIdx] = useState<number | null>(null);
  const [bsDone, setBsDone] = useState(false);

  const resetBinarySearch = (newTarget = target) => {
    setTarget(newTarget);
    setBsLow(0);
    setBsHigh(BS_ARRAY.length - 1);
    setBsSteps([]);
    setBsFoundIdx(null);
    setBsDone(false);
  };

  const stepBinarySearch = () => {
    if (bsDone || bsLow > bsHigh) {
      setBsDone(true);
      return;
    }
    const mid = Math.floor((bsLow + bsHigh) / 2);
    const val = BS_ARRAY[mid];
    setBsSteps((prev) => [...prev, { low: bsLow, high: bsHigh, mid, val }]);

    if (val === target) {
      setBsFoundIdx(mid);
      setBsDone(true);
    } else if (val < target) {
      const nextLow = mid + 1;
      setBsLow(nextLow);
      if (nextLow > bsHigh) setBsDone(true);
    } else {
      const nextHigh = mid - 1;
      setBsHigh(nextHigh);
      if (bsLow > nextHigh) setBsDone(true);
    }
  };

  return (
    <section className="cp-card p-5 md:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-cp-line">
        <div className="flex items-center gap-2">
          <Gamepad2 size={18} className="text-cp-primary shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-cp-ink">Binary search interactive trace</h2>
            <p className="text-xs text-cp-muted">
              Step through low, mid and high to see why O(log n) halves the array each step.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-cp-muted flex items-center gap-1.5">
            Target:
            <select
              value={target}
              onChange={(e) => resetBinarySearch(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-cp-line bg-cp-surface text-cp-ink"
            >
              {[...BS_ARRAY, 19].map((v) => (
                <option key={v} value={v}>
                  {v}
                  {BS_ARRAY.includes(v) ? '' : ' (not in array)'}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={stepBinarySearch}
            disabled={bsDone}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-cp-primary disabled:opacity-45 whitespace-nowrap"
          >
            <StepForward size={14} aria-hidden="true" />
            Step next
          </button>
          <button
            type="button"
            onClick={() => resetBinarySearch(target)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
          >
            <RotateCcw size={13} aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
        {BS_ARRAY.map((val, idx) => {
          const inRange = idx >= bsLow && idx <= bsHigh;
          const lastStep = bsSteps[bsSteps.length - 1];
          const isMid = lastStep?.mid === idx;
          const isFound = bsFoundIdx === idx;
          return (
            <div
              key={idx}
              className={`p-3 rounded-xl border text-center transition-all ${
                isFound
                  ? 'border-cp-good bg-cp-good/15'
                  : isMid
                    ? 'border-cp-ink bg-cp-surface ring-2 ring-cp-primary/40'
                    : inRange
                      ? 'border-cp-line bg-cp-surface'
                      : 'border-cp-line/40 bg-cp-bg opacity-40'
              }`}
            >
              <div className="text-[11px] font-mono text-cp-muted">idx {idx}</div>
              <div className="text-lg font-extrabold font-mono tabular-nums text-cp-ink mt-0.5">{val}</div>
              <div className="text-[10px] font-semibold mt-1 h-3.5 text-cp-primary">
                {isFound ? 'FOUND' : isMid ? 'mid' : idx === bsLow && !bsDone ? 'low' : idx === bsHigh && !bsDone ? 'high' : ''}
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3.5 rounded-xl bg-cp-raised border border-cp-line space-y-1.5" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cp-muted">
          <span>Trace log</span>
          <span className="font-mono tabular-nums">
            {bsFoundIdx !== null
              ? `Found ${target} at index ${bsFoundIdx} in ${bsSteps.length} step(s)`
              : bsDone
                ? `${target} not present in array`
                : `Current bounds: low=${bsLow}, high=${bsHigh}`}
          </span>
        </div>
        {bsSteps.length === 0 ? (
          <p className="text-xs text-cp-muted">Click &ldquo;Step next&rdquo; to evaluate the first midpoint.</p>
        ) : (
          <div className="space-y-1 font-mono text-xs text-cp-ink">
            {bsSteps.map((s, i) => (
              <div key={i}>
                Step {i + 1}: low={s.low}, high={s.high}, mid={s.mid} → arr[{s.mid}] = {s.val}{' '}
                {s.val === target
                  ? '== target (Found!)'
                  : s.val < target
                    ? `< ${target} → move low = ${s.mid + 1}`
                    : `> ${target} → move high = ${s.mid - 1}`}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
