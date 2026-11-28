import type { AssignmentItem, ClassroomState, LibraryLesson, UserAccount } from '../types';
import type { NavSection } from '../context/ClassPulseContext';

export const XP_PER_LEVEL = 200;

export function levelInfo(xp: number) {
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const into = xp % XP_PER_LEVEL;
  return {
    level,
    into,
    toNext: XP_PER_LEVEL - into,
    pct: Math.round((into / XP_PER_LEVEL) * 100),
  };
}

export const todayKey = () => new Date().toISOString().slice(0, 10);

export function challengeDoneToday(user: UserAccount) {
  return user.lastChallengeDate === todayKey();
}

export type AssignmentStatus = 'resubmit' | 'overdue' | 'todo' | 'submitted' | 'graded';

export function daysUntil(iso: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const due = new Date(iso);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - start.getTime()) / 86_400_000);
}

export function formatDue(iso: string) {
  const d = daysUntil(iso);
  if (d < -1) return `${Math.abs(d)} days overdue`;
  if (d === -1) return 'Due yesterday';
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `Due in ${d} days`;
}

export function assignmentStatus(a: AssignmentItem, studentId: string): AssignmentStatus {
  const sub = a.submissions.find((s) => s.studentId === studentId);
  if (sub?.status === 'graded') return 'graded';
  if (sub?.status === 'resubmit') return 'resubmit';
  if (sub) return 'submitted';
  return daysUntil(a.due) < 0 ? 'overdue' : 'todo';
}

/** Lessons ordered so the student's weakest subjects come first. */
export function lessonsByNeed(state: ClassroomState, studentId: string): LibraryLesson[] {
  const record = state.students.find((s) => s.id === studentId);
  const score = (subjectId: string) =>
    record?.subjectScores[subjectId] ??
    state.subjects.find((s) => s.id === subjectId)?.classAvg ??
    75;
  return [...state.library].sort((a, b) => score(a.subjectId) - score(b.subjectId));
}

export function nextLesson(state: ClassroomState, studentId: string, excludeId?: string) {
  return lessonsByNeed(state, studentId).find(
    (l) => l.id !== excludeId && !l.completedBy.includes(studentId)
  );
}

export interface NextStep {
  id: string;
  kind: 'assignment' | 'challenge' | 'lesson' | 'done';
  title: string;
  detail: string;
  cta: string;
  tone: 'urgent' | 'normal' | 'calm';
  section: NavSection;
  lessonId?: string;
  reward?: string;
}

/** The ordered list of what a student should do next, most important first. */
export function studentNextSteps(state: ClassroomState, user: UserAccount): NextStep[] {
  const steps: NextStep[] = [];
  const uid = user.id;
  const withStatus = state.assignments
    .map((a) => ({ a, status: assignmentStatus(a, uid) }))
    .sort((x, y) => new Date(x.a.due).getTime() - new Date(y.a.due).getTime());

  for (const { a, status } of withStatus) {
    if (status === 'resubmit') {
      const fb = a.submissions.find((s) => s.studentId === uid)?.feedback;
      steps.push({
        id: `as-${a.id}`,
        kind: 'assignment',
        title: `Revise and resubmit: ${a.title}`,
        detail: fb ? `Teacher asked: “${fb}”` : 'Your teacher asked for another attempt.',
        cta: 'Resubmit',
        tone: 'urgent',
        section: 'assignments',
        reward: '+20 XP',
      });
    }
  }
  for (const { a, status } of withStatus) {
    if (status === 'overdue' || (status === 'todo' && daysUntil(a.due) <= 2)) {
      steps.push({
        id: `as-${a.id}`,
        kind: 'assignment',
        title: a.title,
        detail: `${a.subject} · ${formatDue(a.due)} · ${a.maxMarks} marks`,
        cta: 'Start assignment',
        tone: status === 'overdue' || daysUntil(a.due) <= 0 ? 'urgent' : 'normal',
        section: 'assignments',
        reward: '+20 XP',
      });
    }
  }

  if (!challengeDoneToday(user)) {
    steps.push({
      id: 'challenge',
      kind: 'challenge',
      title: 'Daily 3-question challenge',
      detail: `About 2 minutes · ${user.activeToday ? 'Earn coins and XP' : `Keeps your ${user.streak}-day streak alive`}`,
      cta: 'Start challenge',
      tone: user.activeToday ? 'normal' : 'urgent',
      section: 'arcade',
      reward: 'Up to 40 coins',
    });
  }

  const lesson = nextLesson(state, uid);
  if (lesson) {
    steps.push({
      id: `ls-${lesson.id}`,
      kind: 'lesson',
      title: lesson.title,
      detail: `${lesson.subject} · ${lesson.durationMin} min lesson`,
      cta: 'Start lesson',
      tone: 'normal',
      section: 'library',
      lessonId: lesson.id,
      reward: '+15 XP',
    });
  }

  for (const { a, status } of withStatus) {
    if (status === 'todo' && daysUntil(a.due) > 2) {
      steps.push({
        id: `as-${a.id}`,
        kind: 'assignment',
        title: a.title,
        detail: `${a.subject} · ${formatDue(a.due)}`,
        cta: 'Start assignment',
        tone: 'calm',
        section: 'assignments',
        reward: '+20 XP',
      });
    }
  }

  if (steps.length === 0) {
    steps.push({
      id: 'done',
      kind: 'done',
      title: "You're all caught up",
      detail: 'Every assignment is in and today’s challenge is done. Ask the AI Tutor to quiz you on a weak topic.',
      cta: 'Open AI Tutor',
      tone: 'calm',
      section: 'assistant',
    });
  }
  return steps;
}

/** Opens a lesson in the Library viewer (Back closes it). */
export function openLesson(lessonId: string) {
  window.location.hash = `#/library/${lessonId}`;
}

/** Reads the lesson id from "#/library/<id>". */
export function readLessonFromHash() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/');
  return parts[0] === 'library' && parts[1] ? parts[1] : null;
}
