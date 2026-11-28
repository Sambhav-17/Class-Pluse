import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  Send,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';

function formatDue(iso: string) {
  const diffDays = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`;
  if (diffDays === 0) return 'Due today';
  return `Due in ${diffDays}d`;
}

export function AssignmentsView() {
  const {
    state,
    currentUser,
    createAssignment,
    submitAssignment,
    gradeSubmission,
  } = useClassPulse();

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('math');
  const [maxMarks, setMaxMarks] = useState(20);
  const [dueDays, setDueDays] = useState(3);

  const [studentAnswers, setStudentAnswers] = useState<Record<string, string>>({});
  const [gradeInputs, setGradeInputs] = useState<
    Record<string, { marks: string; feedback: string }>
  >({});

  if (!state) return null;

  const isTeacher = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const myStudentId = currentUser.role === 'student' ? currentUser.id : 'u1';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createAssignment({
      title: title.trim(),
      description: description.trim(),
      subjectId,
      maxMarks,
      dueDays,
    });
    setTitle('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cp-muted">{state.className}</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Assignments & Instant Feedback
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            {isTeacher
              ? 'Publish worksheets and send graded marks with written feedback in real time.'
              : 'Submit solutions online and read teacher feedback immediately when graded.'}
          </p>
        </div>

        {isTeacher && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Plus size={15} aria-hidden="true" />
            {showCreate ? 'Close form' : 'New assignment'}
          </button>
        )}
      </div>

      {isTeacher && showCreate && (
        <form onSubmit={handleCreate} className="cp-card p-5 space-y-4">
          <h2 className="text-base font-bold text-cp-ink">Create Assignment</h2>
          <div className="grid md:grid-cols-4 gap-3">
            <label className="md:col-span-2 block text-xs font-semibold text-cp-muted">
              Title
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Linked List pointer exercises"
                className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-cp-muted">
              Subject
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
              >
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-cp-muted">
                Max marks
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-mono font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-cp-muted">
                Due (days)
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={dueDays}
                  onChange={(e) => setDueDays(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-mono font-normal"
                />
              </label>
            </div>
          </div>

          <label className="block text-xs font-semibold text-cp-muted">
            Instructions
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write clear instructions and rubric expectations..."
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-cp-line text-cp-muted"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary">
              Publish Assignment
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {state.assignments.map((assignment) => {
          const mySub = assignment.submissions.find((s) => s.studentId === myStudentId);

          return (
            <section key={assignment.id} className="cp-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-cp-line">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-cp-muted">
                    <span className="font-medium text-cp-ink">{assignment.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{assignment.maxMarks} marks</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} aria-hidden="true" />
                      {formatDue(assignment.due)}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-cp-ink mt-1">{assignment.title}</h2>
                  <p className="text-sm text-cp-muted mt-1">{assignment.description}</p>
                </div>

                <div className="text-xs font-mono tabular-nums shrink-0 text-cp-muted">
                  {assignment.submissions.length} submission{assignment.submissions.length === 1 ? '' : 's'}
                </div>
              </div>

              {/* Teacher Submissions Grader */}
              {isTeacher ? (
                assignment.submissions.length === 0 ? (
                  <p className="text-xs text-cp-muted flex items-center gap-2">
                    <ClipboardList size={14} aria-hidden="true" />
                    No student submissions yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {assignment.submissions.map((sub) => {
                      const draft = gradeInputs[sub.id] ?? {
                        marks: sub.marks !== undefined ? String(sub.marks) : String(Math.round(assignment.maxMarks * 0.85)),
                        feedback: sub.feedback ?? '',
                      };
                      return (
                        <div
                          key={sub.id}
                          className="p-4 rounded-xl bg-cp-surface border border-cp-line space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-cp-ink">
                              {sub.studentName} · <span className="font-mono text-cp-muted">{sub.roll}</span>
                            </span>
                            <span
                              className={`font-semibold capitalize ${
                                sub.status === 'graded'
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : sub.status === 'resubmit'
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {sub.status === 'graded'
                                ? `Graded (${sub.marks}/${assignment.maxMarks})`
                                : sub.status}
                            </span>
                          </div>

                          <p className="text-sm text-cp-ink">{sub.text}</p>

                          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-cp-line">
                            <input
                              type="number"
                              min={0}
                              max={assignment.maxMarks}
                              value={draft.marks}
                              onChange={(e) =>
                                setGradeInputs((prev) => ({
                                  ...prev,
                                  [sub.id]: { ...draft, marks: e.target.value },
                                }))
                              }
                              aria-label="Marks"
                              className="sm:w-24 px-3 py-1.5 text-xs font-mono rounded-lg border border-cp-line bg-cp-raised text-cp-ink"
                            />
                            <input
                              type="text"
                              value={draft.feedback}
                              onChange={(e) =>
                                setGradeInputs((prev) => ({
                                  ...prev,
                                  [sub.id]: { ...draft, feedback: e.target.value },
                                }))
                              }
                              placeholder="Write concise feedback..."
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-cp-line bg-cp-raised text-cp-ink"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                gradeSubmission(
                                  assignment.id,
                                  sub.id,
                                  Number(draft.marks) || 0,
                                  draft.feedback,
                                  'graded'
                                )
                              }
                              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-cp-primary whitespace-nowrap"
                            >
                              Save grade
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                /* Student Submission View */
                <div className="space-y-3">
                  {mySub && (
                    <div className="p-4 rounded-xl bg-cp-surface border border-cp-line space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-cp-ink flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-emerald-600" aria-hidden="true" />
                          Your submission ({mySub.status})
                        </span>
                        {mySub.marks !== undefined && (
                          <span className="font-mono font-bold text-cp-ink">
                            Score: {mySub.marks}/{assignment.maxMarks}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-cp-ink">{mySub.text}</p>
                      {mySub.feedback && (
                        <p className="text-xs text-cp-primary pt-1 font-medium">
                          Teacher feedback: {mySub.feedback}
                        </p>
                      )}
                    </div>
                  )}

                  {(!mySub || mySub.status === 'resubmit') && currentUser.role === 'student' && (
                    <form
                      className="flex flex-col sm:flex-row gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const ans = (studentAnswers[assignment.id] || '').trim();
                        if (!ans) return;
                        await submitAssignment(assignment.id, ans);
                        setStudentAnswers((prev) => ({ ...prev, [assignment.id]: '' }));
                      }}
                    >
                      <input
                        type="text"
                        value={studentAnswers[assignment.id] || ''}
                        onChange={(e) =>
                          setStudentAnswers((prev) => ({ ...prev, [assignment.id]: e.target.value }))
                        }
                        placeholder="Type your solution or trace steps..."
                        className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
                      />
                      <button
                        type="submit"
                        disabled={!(studentAnswers[assignment.id] || '').trim()}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary disabled:opacity-45 whitespace-nowrap"
                      >
                        <Send size={13} aria-hidden="true" />
                        Submit work
                      </button>
                    </form>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
