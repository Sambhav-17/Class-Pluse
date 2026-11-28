import React, { useState } from 'react';
import {
  ClipboardList,
  Clock,
  Plus,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';
import { formatDue } from '../lib/learning';
import { StudentAssignments } from './StudentAssignments';

export function AssignmentsView() {
  const {
    state,
    currentUser,
    createAssignment,
    submitAssignment,
    gradeSubmission,
    notify,
  } = useClassPulse();

  const [showCreate, setShowCreate] = useState(false);
  const [savingGrade, setSavingGrade] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('math');
  const [maxMarks, setMaxMarks] = useState(20);
  const [dueDays, setDueDays] = useState(3);

  const [gradeInputs, setGradeInputs] = useState<
    Record<string, { marks: string; feedback: string }>
  >({});

  if (!state) return null;

  const isTeacher = currentUser.role === 'teacher' || currentUser.role === 'admin';

  if (!isTeacher) {
    return (
      <StudentAssignments
        studentId={currentUser.role === 'student' ? currentUser.id : currentUser.childId ?? 'u1'}
        readOnly={currentUser.role !== 'student'}
      />
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Give the assignment a title before publishing.', 'err');
      return;
    }
    const safeMarks = Number.isFinite(maxMarks) ? Math.min(100, Math.max(5, Math.round(maxMarks))) : 20;
    const safeDays = Number.isFinite(dueDays) ? Math.min(30, Math.max(1, Math.round(dueDays))) : 3;
    setCreating(true);
    try {
      const ok = await createAssignment({
        title: title.trim(),
        description: description.trim(),
        subjectId,
        maxMarks: safeMarks,
        dueDays: safeDays,
      });
      if (!ok) return;
      setTitle('');
      setDescription('');
      setMaxMarks(20);
      setDueDays(3);
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const handleGrade = async (assignmentId: string, submissionId: string, maxMarks: number, marksRaw: string, feedback: string) => {
    const marks = Number(marksRaw);
    if (marksRaw.trim() === '' || !Number.isFinite(marks) || marks < 0 || marks > maxMarks) {
      notify(`Enter marks between 0 and ${maxMarks}.`, 'err');
      return;
    }
    setSavingGrade(submissionId);
    try {
      await gradeSubmission(assignmentId, submissionId, marks, feedback.trim(), 'graded');
    } finally {
      setSavingGrade(null);
    }
  };

  const handleRequestRevision = async (assignmentId: string, submissionId: string, feedback: string) => {
    if (!feedback.trim()) {
      notify('Tell the student what to change before asking for a revision.', 'err');
      return;
    }
    setSavingGrade(submissionId);
    try {
      await gradeSubmission(assignmentId, submissionId, 0, feedback.trim(), 'resubmit');
    } finally {
      setSavingGrade(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="cp-page-header">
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
            <button
              type="submit"
              disabled={creating || !title.trim()}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-90 disabled:opacity-50"
            >
              {creating ? 'Publishing…' : 'Publish Assignment'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {state.assignments.map((assignment) => {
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
              {assignment.submissions.length === 0 ? (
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
                              aria-label={`Marks out of ${assignment.maxMarks}`}
                              aria-invalid={
                                draft.marks.trim() === '' ||
                                Number(draft.marks) < 0 ||
                                Number(draft.marks) > assignment.maxMarks
                                  ? true
                                  : undefined
                              }
                              className={`sm:w-24 px-3 py-1.5 text-xs font-mono rounded-lg border bg-cp-raised text-cp-ink ${
                                draft.marks.trim() === '' ||
                                Number(draft.marks) < 0 ||
                                Number(draft.marks) > assignment.maxMarks
                                  ? 'border-cp-bad'
                                  : 'border-cp-line'
                              }`}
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
                              disabled={savingGrade === sub.id}
                              onClick={() =>
                                handleGrade(assignment.id, sub.id, assignment.maxMarks, draft.marks, draft.feedback)
                              }
                              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-cp-primary whitespace-nowrap hover:opacity-90 disabled:opacity-60"
                            >
                              {savingGrade === sub.id ? 'Saving…' : 'Save grade'}
                            </button>
                            <button
                              type="button"
                              disabled={savingGrade === sub.id || sub.status === 'resubmit'}
                              onClick={() => handleRequestRevision(assignment.id, sub.id, draft.feedback)}
                              title="Send it back with your feedback so the student can try again"
                              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-cp-line bg-cp-raised text-cp-ink whitespace-nowrap hover:border-cp-ink/30 disabled:opacity-50"
                            >
                              {sub.status === 'resubmit' ? 'Revision requested' : 'Ask to revise'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              }
            </section>
          );
        })}
      </div>
    </div>
  );
}
