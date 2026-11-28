import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  Hourglass,
  Inbox,
  Loader2,
  MessageSquareQuote,
  Pencil,
  Send,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';
import type { AssignmentItem } from '../types';
import { assignmentStatus, daysUntil, formatDue, type AssignmentStatus } from '../lib/learning';
import { EmptyState } from './ui';

type Tab = 'todo' | 'submitted' | 'graded';

const TAB_OF: Record<AssignmentStatus, Tab> = {
  resubmit: 'todo',
  overdue: 'todo',
  todo: 'todo',
  submitted: 'submitted',
  graded: 'graded',
};

const STATUS_ORDER: Record<AssignmentStatus, number> = {
  resubmit: 0,
  overdue: 1,
  todo: 2,
  submitted: 3,
  graded: 4,
};

const draftKey = (uid: string, aid: string) => `cp_draft_${uid}_${aid}`;

function readDraft(uid: string, aid: string) {
  try {
    return localStorage.getItem(draftKey(uid, aid)) ?? '';
  } catch {
    return '';
  }
}

function writeDraft(uid: string, aid: string, text: string) {
  try {
    if (text.trim()) localStorage.setItem(draftKey(uid, aid), text);
    else localStorage.removeItem(draftKey(uid, aid));
  } catch {
    /* storage unavailable: drafts just won't persist */
  }
}

function wordCount(text: string) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function StudentAssignments({ studentId, readOnly }: { studentId: string; readOnly: boolean }) {
  const { state, currentUser } = useClassPulse();

  const items = useMemo(() => {
    if (!state) return [];
    return state.assignments
      .map((a) => ({ a, status: assignmentStatus(a, studentId) }))
      .sort(
        (x, y) =>
          STATUS_ORDER[x.status] - STATUS_ORDER[y.status] ||
          new Date(x.a.due).getTime() - new Date(y.a.due).getTime()
      );
  }, [state, studentId]);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { todo: 0, submitted: 0, graded: 0 };
    items.forEach(({ status }) => (c[TAB_OF[status]] += 1));
    return c;
  }, [items]);

  const [tab, setTab] = useState<Tab>(() => (counts.todo > 0 ? 'todo' : counts.submitted > 0 ? 'submitted' : 'graded'));

  if (!state) return null;

  const child = state.students.find((s) => s.id === studentId);
  const visible = items.filter(({ status }) => TAB_OF[status] === tab);
  const graded = items.filter(({ status }) => status === 'graded');
  const avgPct = graded.length
    ? Math.round(
        graded.reduce((acc, { a }) => {
          const sub = a.submissions.find((s) => s.studentId === studentId);
          return acc + ((sub?.marks ?? 0) / a.maxMarks) * 100;
        }, 0) / graded.length
      )
    : null;

  const TABS: { id: Tab; label: string }[] = [
    { id: 'todo', label: 'To do' },
    { id: 'submitted', label: 'Waiting for grade' },
    { id: 'graded', label: 'Graded' },
  ];

  return (
    <div className="space-y-6">
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">
            {readOnly && child ? `${child.name} · ` : ''}
            {state.className}
          </p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            {readOnly ? 'Work & grades' : 'Assignments'}
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            {readOnly
              ? 'Every assignment, its status and the teacher’s feedback, updated live.'
              : counts.todo > 0
                ? `You have ${counts.todo} assignment${counts.todo === 1 ? '' : 's'} to finish. Drafts save automatically as you type.`
                : 'You’re all caught up. Feedback appears here the moment your teacher grades your work.'}
          </p>
        </div>
        <div className="flex gap-2.5">
          <div className="cp-card px-4 py-2.5 text-center min-w-[6.5rem]">
            <p className="text-[11px] text-cp-muted">Submitted</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-cp-ink">
              {counts.submitted + counts.graded}/{items.length}
            </p>
          </div>
          <div className="cp-card px-4 py-2.5 text-center min-w-[6.5rem]">
            <p className="text-[11px] text-cp-muted">Avg. grade</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-cp-ink">{avgPct === null ? '—' : `${avgPct}%`}</p>
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Assignment status" className="flex gap-1 p-1 rounded-xl bg-cp-raised border border-cp-line w-full sm:w-auto sm:inline-flex overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap ${
              tab === t.id ? 'bg-cp-surface text-cp-ink shadow-cp' : 'text-cp-muted hover:text-cp-ink'
            }`}
          >
            {t.label}
            <span
              className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold grid place-items-center ${
                t.id === 'todo' && counts.todo > 0 ? 'bg-cp-primary' : 'bg-cp-line/70 text-cp-muted'
              }`}
            >
              {counts[t.id]}
            </span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="space-y-4">
        {visible.length === 0 ? (
          <div className="cp-card">
            {tab === 'todo' ? (
              <EmptyState
                icon={CheckCircle2}
                title="Nothing left to do"
                body={readOnly ? 'All assignments have been submitted.' : 'Every assignment is in. Nice work — check back when a new one is published.'}
              />
            ) : tab === 'submitted' ? (
              <EmptyState icon={Inbox} title="Nothing waiting for a grade" body="Submitted work appears here until your teacher grades it." />
            ) : (
              <EmptyState icon={FileCheck2} title="No grades yet" body="Graded work and teacher feedback will show up here." />
            )}
          </div>
        ) : (
          visible.map(({ a, status }) => (
            <AssignmentCard
              key={a.id}
              assignment={a}
              status={status}
              studentId={studentId}
              readOnly={readOnly}
              draftOwner={currentUser.id}
            />
          ))
        )}
      </div>
    </div>
  );
}

function StatusPill({ status, assignment, marks }: { status: AssignmentStatus; assignment: AssignmentItem; marks?: number }) {
  const d = daysUntil(assignment.due);
  const map: Record<AssignmentStatus, { label: string; cls: string; Icon: typeof Clock }> = {
    resubmit: { label: 'Needs revision', cls: 'bg-cp-bad/10 text-cp-bad', Icon: AlertTriangle },
    overdue: { label: formatDue(assignment.due), cls: 'bg-cp-bad/10 text-cp-bad', Icon: AlertTriangle },
    todo: {
      label: formatDue(assignment.due),
      cls: d <= 1 ? 'bg-cp-warn/12 text-cp-warn' : 'bg-cp-raised text-cp-muted border border-cp-line',
      Icon: Clock,
    },
    submitted: { label: 'Waiting for grade', cls: 'bg-cp-primary/10 text-cp-primary', Icon: Hourglass },
    graded: {
      label: `Graded · ${marks ?? 0}/${assignment.maxMarks}`,
      cls: 'bg-cp-good/10 text-cp-good',
      Icon: CheckCircle2,
    },
  };
  const { label, cls, Icon } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}

function AssignmentCard({
  assignment,
  status,
  studentId,
  readOnly,
  draftOwner,
}: {
  assignment: AssignmentItem;
  status: AssignmentStatus;
  studentId: string;
  readOnly: boolean;
  draftOwner: string;
}) {
  const { submitAssignment } = useClassPulse();
  const sub = assignment.submissions.find((s) => s.studentId === studentId);
  const canWrite = !readOnly && (status === 'todo' || status === 'overdue' || status === 'resubmit');

  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(() => readDraft(draftOwner, assignment.id) || (status === 'resubmit' ? sub?.text ?? '' : ''));
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Autosave the draft shortly after typing stops.
  useEffect(() => {
    if (!canWrite && !editing) return;
    const t = setTimeout(() => {
      writeDraft(draftOwner, assignment.id, text);
      if (text.trim()) setSavedAt(Date.now());
    }, 500);
    return () => clearTimeout(t);
  }, [text, canWrite, editing, draftOwner, assignment.id]);

  const startEdit = () => {
    setText(sub?.text ?? '');
    setEditing(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const answer = text.trim();
    if (!answer) return;
    setSubmitting(true);
    const ok = await submitAssignment(assignment.id, answer);
    setSubmitting(false);
    if (!ok) return;
    writeDraft(draftOwner, assignment.id, '');
    setText('');
    setSavedAt(null);
    setEditing(false);
  };

  const pct = sub?.marks !== undefined ? Math.round((sub.marks / assignment.maxMarks) * 100) : null;
  const words = wordCount(text);
  const showForm = canWrite || editing;

  return (
    <article className="cp-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-cp-muted">
            <span className="font-medium text-cp-ink">{assignment.subject}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{assignment.maxMarks} marks</span>
            <span aria-hidden="true">·</span>
            <span>
              Due{' '}
              {new Date(assignment.due).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </div>
          <h2 className="text-lg font-bold text-cp-ink mt-1">{assignment.title}</h2>
          {assignment.description && <p className="text-sm text-cp-muted mt-1">{assignment.description}</p>}
        </div>
        <StatusPill status={status} assignment={assignment} marks={sub?.marks} />
      </div>

      {/* Teacher asked for another attempt */}
      {status === 'resubmit' && sub?.feedback && (
        <div className="flex gap-3 p-3.5 rounded-xl border border-cp-bad/30 bg-cp-bad/6">
          <MessageSquareQuote size={17} className="text-cp-bad shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-cp-bad">Your teacher asked for changes</p>
            <p className="text-sm text-cp-ink mt-0.5">{sub.feedback}</p>
          </div>
        </div>
      )}

      {/* Graded result */}
      {status === 'graded' && sub && pct !== null && (
        <div className="grid sm:grid-cols-[auto_1fr] gap-4 p-4 rounded-xl bg-cp-raised border border-cp-line">
          <div className="text-center sm:pr-4 sm:border-r border-cp-line">
            <p
              className={`text-3xl font-extrabold font-mono tabular-nums ${
                pct >= 80 ? 'text-cp-good' : pct >= 50 ? 'text-cp-ink' : 'text-cp-bad'
              }`}
            >
              {pct}%
            </p>
            <p className="text-xs text-cp-muted font-mono tabular-nums">
              {sub.marks}/{assignment.maxMarks} marks
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-cp-muted">Teacher feedback</p>
            <p className="text-sm text-cp-ink mt-1">{sub.feedback || 'No written feedback for this one.'}</p>
          </div>
        </div>
      )}

      {/* Submitted / graded answer */}
      {sub && !showForm && (
        <details className="group rounded-xl border border-cp-line bg-cp-surface" open={status === 'submitted'}>
          <summary className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-semibold text-cp-muted list-none">
            <span>
              {readOnly ? 'Submitted answer' : 'Your answer'} ·{' '}
              {new Date(sub.submittedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
            </span>
            <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="px-4 pb-3.5 text-sm text-cp-ink whitespace-pre-wrap">{sub.text}</p>
        </details>
      )}

      {status === 'submitted' && !readOnly && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cp-muted">
          <span>You can still change your answer until it’s graded.</span>
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold rounded-lg border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
          >
            <Pencil size={12} aria-hidden="true" />
            Edit answer
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor={`ans-${assignment.id}`} className="text-xs font-semibold text-cp-muted">
            {status === 'resubmit' ? 'Revise your answer' : editing ? 'Edit your answer' : 'Your answer'}
          </label>
          <textarea
            id={`ans-${assignment.id}`}
            rows={5}
            autoFocus={editing}
            onFocus={(e) => {
              if (editing) e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length);
            }}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
              }
            }}
            placeholder="Show your working step by step…"
            className="w-full px-3.5 py-3 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink resize-y"
          />
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] text-cp-muted font-mono tabular-nums" aria-live="polite">
              {words} word{words === 1 ? '' : 's'}
              {savedAt ? ' · Draft saved' : ''}
              <span className="hidden sm:inline"> · ⌘/Ctrl + Enter to submit</span>
            </p>
            <div className="flex gap-2 justify-end">
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setText('');
                    writeDraft(draftOwner, assignment.id, '');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-cp-line text-cp-muted hover:text-cp-ink"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={!text.trim() || submitting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-90 disabled:opacity-45"
              >
                {submitting ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Send size={13} aria-hidden="true" />}
                {editing ? 'Save changes' : status === 'resubmit' ? 'Resubmit · +20 XP' : 'Submit · +20 XP'}
              </button>
            </div>
          </div>
        </form>
      )}
    </article>
  );
}
