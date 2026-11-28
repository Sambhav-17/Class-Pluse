import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Gamepad2,
  Lightbulb,
  Play,
  RotateCcw,
  StepForward,
  XCircle,
  Zap,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';

const BS_ARRAY = [3, 8, 15, 21, 29, 37, 44, 52];

export function LibraryArcadeView({ mode }: { mode: 'library' | 'arcade' }) {
  const { state, currentUser, completeLesson, completeArcade, notify } = useClassPulse();

  // Daily Challenge state
  const [quizActive, setQuizActive] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showHint, setShowHint] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  // Interactive Binary Search Visualizer state
  const [target, setTarget] = useState<number>(37);
  const [bsLow, setBsLow] = useState(0);
  const [bsHigh, setBsHigh] = useState(BS_ARRAY.length - 1);
  const [bsSteps, setBsSteps] = useState<Array<{ low: number; high: number; mid: number; val: number }>>([]);
  const [bsFoundIdx, setBsFoundIdx] = useState<number | null>(null);
  const [bsDone, setBsDone] = useState(false);

  if (!state) return null;

  const questions = state.dailyQuestions;
  const currentQ = questions[qIndex];
  const chosenOption = answers[qIndex];

  const handleSelectOption = async (optIdx: number) => {
    if (chosenOption !== undefined) return;
    const nextAnswers = { ...answers, [qIndex]: optIdx };
    setAnswers(nextAnswers);
    setShowHint(false);

    if (qIndex === questions.length - 1) {
      const correctCount = questions.reduce(
        (acc, q, idx) => acc + (nextAnswers[idx] === q.answer ? 1 : 0),
        0
      );
      const coinsEarned = correctCount * 10 + (correctCount === questions.length ? 10 : 0);
      const xpEarned = correctCount * 20;
      await completeArcade(coinsEarned, xpEarned);
      notify(`Challenge complete! Earned ${coinsEarned} coins & ${xpEarned} XP`, 'ok');
      setQuizFinished(true);
    }
  };

  const resetQuiz = () => {
    setQuizActive(true);
    setQIndex(0);
    setAnswers({});
    setShowHint(false);
    setQuizFinished(false);
  };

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

  if (mode === 'library') {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-cp-muted">{state.className} · Concept Guides</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Library & Lecture Notes
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Structured revision notes aligned to your weekly units and recent Doubt Lab blockers.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {state.library.map((lesson) => {
            const completed = lesson.completedBy.includes(currentUser.id);
            return (
              <article key={lesson.id} className="cp-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-cp-muted">
                    <span>
                      {lesson.subject} · {lesson.durationMin} min read
                    </span>
                    {completed && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 size={13} aria-hidden="true" />
                        Revised
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-cp-ink">{lesson.title}</h2>
                  <p className="text-sm text-cp-muted">{lesson.summary}</p>
                  <ul className="space-y-1.5 pt-2 border-t border-cp-line text-xs text-cp-ink">
                    {lesson.keyPoints.map((kp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-cp-muted">{i + 1}.</span>
                        <span>{kp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-cp-line">
                  <span className="text-xs text-cp-muted font-mono tabular-nums">
                    {lesson.completedBy.length} students completed
                  </span>
                  <button
                    type="button"
                    disabled={completed}
                    onClick={() => completeLesson(lesson.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors ${
                      completed
                        ? 'border border-cp-line bg-cp-surface text-cp-muted'
                        : 'bg-cp-primary hover:opacity-95'
                    }`}
                  >
                    <BookOpen size={13} aria-hidden="true" />
                    {completed ? 'Completed' : 'Mark as revised'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // LEARNING ARCADE VIEW
  const correctTotal = questions.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.answer ? 1 : 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cp-muted">Interactive Practice · Class 10A</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Learning Arcade
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Test your understanding with instant explanations and interactive algorithm simulations.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums px-3.5 py-2 rounded-xl bg-cp-raised border border-cp-line shrink-0">
          <Coins size={15} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span className="font-bold text-cp-ink">{currentUser.coins}</span>
          <span className="text-cp-muted">coins ·</span>
          <span className="font-bold text-cp-ink">{currentUser.xp}</span>
          <span className="text-cp-muted">XP</span>
        </div>
      </div>

      {/* Daily 3-Question Challenge */}
      <section className="cp-card p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-cp-line">
          <div className="flex items-center gap-2">
            <Zap size={18} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-cp-ink">Daily 3-Question Challenge</h2>
          </div>
          <span className="text-xs font-mono text-cp-muted">Up to 40 coins + streak credit</span>
        </div>

        {!quizActive ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
            <p className="text-sm text-cp-muted">
              Three rapid questions across Mathematics, Computer Science, and Physics with instant hints and step-by-step explanations.
            </p>
            <button
              type="button"
              onClick={resetQuiz}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary whitespace-nowrap shrink-0"
            >
              <Play size={14} aria-hidden="true" />
              Start daily challenge
            </button>
          </div>
        ) : quizFinished ? (
          <div className="py-4 text-center space-y-3">
            <p className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink">
              {correctTotal} / {questions.length} Correct
            </p>
            <p className="text-sm text-cp-muted">
              Your coins and learning streak have been updated in real time.
            </p>
            <button
              type="button"
              onClick={resetQuiz}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:bg-cp-bg"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Practice again
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`h-1.5 flex-1 rounded-full ${
                    answers[idx] !== undefined
                      ? answers[idx] === q.answer
                        ? 'bg-emerald-600'
                        : 'bg-rose-600'
                      : idx === qIndex
                        ? 'bg-cp-primary'
                        : 'bg-cp-surface'
                  }`}
                />
              ))}
            </div>

            <div className="text-xs text-cp-muted">
              {currentQ.subject} · {currentQ.topic} · Question {qIndex + 1} of {questions.length}
            </div>
            <h3 className="text-lg font-bold text-cp-ink">{currentQ.q}</h3>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {currentQ.options.map((opt, idx) => {
                const isSelected = chosenOption === idx;
                const isRight = idx === currentQ.answer;
                const answered = chosenOption !== undefined;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(idx)}
                    className={`p-3.5 rounded-xl border text-left text-sm font-medium flex items-center gap-2.5 transition-colors ${
                      answered && isRight
                        ? 'border-emerald-600/50 bg-emerald-500/10 text-cp-ink'
                        : answered && isSelected && !isRight
                          ? 'border-rose-600/50 bg-rose-500/10 text-cp-ink'
                          : 'border-cp-line bg-cp-surface hover:border-cp-ink/30 text-cp-ink'
                    }`}
                  >
                    {answered && isRight ? (
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : answered && isSelected ? (
                      <XCircle size={16} className="text-rose-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="font-mono text-xs text-cp-muted w-4 shrink-0">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                    )}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {chosenOption === undefined ? (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cp-primary"
                >
                  <Lightbulb size={14} aria-hidden="true" />
                  {showHint ? 'Hide hint' : 'Show hint'}
                </button>
              ) : (
                <p className="text-xs text-cp-ink flex-1">
                  <span className="font-bold">
                    {chosenOption === currentQ.answer ? 'Correct — ' : 'Explanation — '}
                  </span>
                  {currentQ.explanation}
                </p>
              )}

              {chosenOption !== undefined && qIndex < questions.length - 1 && (
                <button
                  type="button"
                  onClick={() => setQIndex((i) => i + 1)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary ml-auto"
                >
                  Next question
                </button>
              )}
            </div>

            {showHint && chosenOption === undefined && (
              <p className="text-xs text-cp-muted p-3 rounded-xl bg-cp-surface border border-cp-line">
                Hint: {currentQ.hint}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Interactive Binary Search Visualizer */}
      <section className="cp-card p-5 md:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-cp-line">
          <div className="flex items-center gap-2">
            <Gamepad2 size={18} className="text-cp-primary" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-cp-ink">Binary Search Interactive Trace</h2>
              <p className="text-xs text-cp-muted">
                Step through low, mid, and high indices to see why O(log n) halves the array each step.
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
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {/* Array Cells */}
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
                    ? 'border-emerald-600 bg-emerald-500/15'
                    : isMid
                      ? 'border-cp-ink bg-cp-surface ring-2 ring-indigo-500/40'
                      : inRange
                        ? 'border-cp-line bg-cp-surface'
                        : 'border-cp-line/40 bg-cp-bg opacity-40'
                }`}
              >
                <div className="text-[11px] font-mono text-cp-muted">idx {idx}</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-cp-ink mt-0.5">
                  {val}
                </div>
                <div className="text-[10px] font-semibold mt-1 h-3.5 text-cp-primary">
                  {isFound ? 'FOUND' : isMid ? 'mid' : idx === bsLow && !bsDone ? 'low' : idx === bsHigh && !bsDone ? 'high' : ''}
                </div>
              </div>
            );
          })}
        </div>

        {/* Step Trace Log */}
        <div className="p-3.5 rounded-xl bg-cp-surface border border-cp-line space-y-1.5">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Trace Log</span>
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
    </div>
  );
}
