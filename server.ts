import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { createInitialState } from './src/server/store';
import {
  runBosscoderGeminiChat,
  type ChatPersonaId,
  type GeminiRouteMode,
} from './src/server/geminiChat';
import type {
  AssignmentSubmission,
  ClassroomState,
  DoubtItem,
  LivePoll,
  PulseSignalType,
  RewardResult,
  ServerEvent,
} from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const state: ClassroomState = createInitialState();

function recomputePaceScore() {
  const values = Object.values(state.liveSession.signalsByStudent);
  if (values.length === 0) {
    state.liveSession.paceScore = 100;
    return;
  }
  const weights: Record<PulseSignalType, number> = {
    'got-it': 100,
    'need-example': 62,
    'slow-down': 45,
    lost: 18,
  };
  const sum = values.reduce((acc, s) => acc + weights[s], 0);
  state.liveSession.paceScore = Math.round(sum / values.length);
}

recomputePaceScore();

const app = express();
app.use(express.json({ limit: '1mb' }));

const httpServer = http.createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

function broadcast(event: ServerEvent) {
  const payload = JSON.stringify(event);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

function updateConnectedCount() {
  let openCount = 0;
  wss.clients.forEach((c) => {
    if (c.readyState === WebSocket.OPEN) openCount++;
  });
  state.connectedCount = Math.max(1, openCount);
  broadcast({
    type: 'presence:updated',
    payload: { connectedCount: state.connectedCount },
  });
}

// ---------------------------------------------------------------------------
// Learning rewards
// Every learning action (lesson, quiz, submission, doubt) goes through
// grantReward so coins, XP, streaks, the activity log and achievements stay
// consistent, and unlocking an achievement actually pays out its reward.
// ---------------------------------------------------------------------------
const todayKey = () => new Date().toISOString().slice(0, 10);

function unlockAchievement(id: string, uid: string, result: RewardResult) {
  const ach = state.achievements.find((a) => a.id === id);
  if (!ach || ach.unlocked) return;
  ach.progress = ach.target;
  ach.unlocked = true;
  ach.unlockedAt = new Date().toISOString();
  const account = state.accounts.find((a) => a.id === uid);
  const student = state.students.find((s) => s.id === uid);
  if (account) {
    account.coins += ach.rewardCoins;
    account.xp += ach.rewardXp;
  }
  if (student) student.coins += ach.rewardCoins;
  result.coins += ach.rewardCoins;
  result.xp += ach.rewardXp;
  result.unlocked.push(ach.title);
}

function progressAchievement(id: string, uid: string, value: number, result: RewardResult) {
  const ach = state.achievements.find((a) => a.id === id);
  if (!ach || ach.unlocked) return;
  ach.progress = Math.min(ach.target, Math.max(ach.progress, value));
  if (ach.progress >= ach.target) unlockAchievement(id, uid, result);
}

function grantReward(uid: string, coins: number, xp: number): RewardResult {
  const result: RewardResult = { coins, xp, unlocked: [] };
  const account = state.accounts.find((a) => a.id === uid);
  const student = state.students.find((s) => s.id === uid);
  if (account) {
    account.coins += coins;
    account.xp += xp;
    if (!account.activeToday) {
      account.streak += 1;
      account.activeToday = true;
    }
    progressAchievement('ach-2', uid, account.streak, result);
  }
  if (student) {
    student.coins += coins;
    student.streak = account?.streak ?? student.streak;
  }
  const lastAct = state.activityDays[state.activityDays.length - 1];
  if (lastAct) lastAct.count += 1;
  return result;
}

function broadcastProgress() {
  broadcast({ type: 'accounts:updated', payload: { accounts: state.accounts } });
  broadcast({ type: 'students:updated', payload: { students: state.students } });
  broadcast({
    type: 'achievements:updated',
    payload: { achievements: state.achievements, activityDays: state.activityDays },
  });
}

function isStudentAccount(uid: string) {
  return state.accounts.some((a) => a.id === uid && a.role === 'student');
}

wss.on('connection', (ws) => {
  updateConnectedCount();
  ws.send(JSON.stringify({ type: 'state:sync', payload: state } satisfies ServerEvent));

  ws.on('close', () => {
    updateConnectedCount();
  });
});

// Health & Full State
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, connectedCount: state.connectedCount });
});

app.get('/api/state', (_req, res) => {
  res.json(state);
});

// Auth / Demo Login
// Self-registered accounts keep a salted scrypt hash here, never in the broadcast state.
const credentials = new Map<string, { salt: string; hash: string }>();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
}

function passwordMatches(password: string, stored: { salt: string; hash: string }) {
  const candidate = Buffer.from(hashPassword(password, stored.salt).hash, 'hex');
  return timingSafeEqual(candidate, Buffer.from(stored.hash, 'hex'));
}

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const account = state.accounts.find((a) => a.email.toLowerCase() === normalizedEmail);
  if (!account) {
    return res.status(401).json({ error: 'No account uses that email. Create one, or try a demo account.' });
  }
  const stored = credentials.get(account.id);
  const ok = typeof password === 'string' && (stored ? passwordMatches(password, stored) : password === 'demo1234');
  if (!ok) {
    return res.status(401).json({
      error: stored ? 'That password is incorrect.' : 'That password is incorrect. Demo accounts use demo1234.',
    });
  }
  return res.json({ user: account });
});

// Student self-registration: creates a Class 10A student account and roster record.
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanName) return res.status(400).json({ error: 'Enter your name.' });
  if (!EMAIL_RE.test(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Use at least 8 characters for your password.' });
  }
  if (state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'An account with that email already exists. Sign in instead.' });
  }

  const id = `u-${Date.now().toString(36)}`;
  const rollNumber = state.students.length + 1;
  const roll = `${state.classId}-${String(rollNumber).padStart(2, '0')}`;
  const account = {
    id,
    name: cleanName,
    email: cleanEmail,
    role: 'student' as const,
    roll,
    classId: state.classId,
    coins: 0,
    xp: 0,
    streak: 0,
    activeToday: false,
  };
  state.accounts.push(account);
  state.students.push({
    id,
    name: cleanName,
    roll,
    email: cleanEmail,
    attendance: 100,
    todayStatus: 'present',
    average: 0,
    coins: 0,
    streak: 0,
    submissionsCount: 0,
    flags: [],
    subjectScores: {},
    subjectTrends: {},
  });
  credentials.set(id, hashPassword(password));

  broadcast({ type: 'accounts:updated', payload: { accounts: state.accounts } });
  broadcast({ type: 'students:updated', payload: { students: state.students } });
  res.status(201).json({ user: account });
});

// Real-time Student Comprehension Signal
app.post('/api/pulse/signal', (req, res) => {
  const { studentId, signal, note, topic } = req.body ?? {};
  const validSignals: PulseSignalType[] = ['got-it', 'need-example', 'slow-down', 'lost'];
  if (!validSignals.includes(signal)) {
    return res.status(400).json({ error: 'Invalid pulse signal type.' });
  }

  const student =
    state.students.find((s) => s.id === studentId) ??
    state.students[0];

  state.liveSession.signalsByStudent[student.id] = signal;
  recomputePaceScore();

  const event = {
    id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    studentId: student.id,
    studentName: student.name,
    roll: student.roll,
    signal: signal as PulseSignalType,
    topic: typeof topic === 'string' && topic.trim() ? topic.trim() : state.liveSession.topic,
    note: typeof note === 'string' && note.trim() ? note.trim().slice(0, 220) : undefined,
    createdAt: new Date().toISOString(),
  };

  state.liveSession.recentEvents = [event, ...state.liveSession.recentEvents].slice(0, 25);

  const lastTrend = state.trend[state.trend.length - 1];
  if (lastTrend) {
    lastTrend.pulseCount += 1;
  }

  broadcast({
    type: 'pulse:updated',
    payload: {
      liveSession: state.liveSession,
      connectedCount: state.connectedCount,
    },
  });

  res.json({ liveSession: state.liveSession });
});

// Teacher updates active live session topic/status
app.post('/api/pulse/session', (req, res) => {
  const { title, topic, subjectId, active } = req.body ?? {};
  if (typeof title === 'string' && title.trim()) state.liveSession.title = title.trim();
  if (typeof topic === 'string' && topic.trim()) state.liveSession.topic = topic.trim();
  if (typeof subjectId === 'string' && subjectId.trim()) state.liveSession.subjectId = subjectId.trim();
  if (typeof active === 'boolean') state.liveSession.active = active;

  broadcast({
    type: 'pulse:updated',
    payload: {
      liveSession: state.liveSession,
      connectedCount: state.connectedCount,
    },
  });

  res.json({ liveSession: state.liveSession });
});

// Teacher clears/resets live pulse signals for a fresh check-in
app.post('/api/pulse/reset', (_req, res) => {
  state.liveSession.signalsByStudent = {};
  state.liveSession.recentEvents = [];
  recomputePaceScore();

  broadcast({
    type: 'pulse:updated',
    payload: {
      liveSession: state.liveSession,
      connectedCount: state.connectedCount,
    },
  });

  res.json({ liveSession: state.liveSession });
});

// Teacher launches or closes a Live Poll
app.post('/api/pulse/poll', (req, res) => {
  const { action, question, topic, subjectId, options } = req.body ?? {};
  if (action === 'close') {
    if (state.livePoll) {
      const closed: LivePoll = { ...state.livePoll, active: false };
      state.pollHistory = [closed, ...state.pollHistory].slice(0, 10);
      state.livePoll = closed;
    }
  } else {
    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Poll question is required.' });
    }
    const cleanOptions = Array.isArray(options)
      ? options.map((o) => String(o).trim()).filter(Boolean).slice(0, 5)
      : [];
    if (cleanOptions.length < 2) {
      return res.status(400).json({ error: 'Provide at least 2 poll options.' });
    }
    if (state.livePoll) {
      state.pollHistory = [{ ...state.livePoll, active: false }, ...state.pollHistory].slice(0, 10);
    }
    state.livePoll = {
      id: `poll-${Date.now()}`,
      question: question.trim(),
      topic: typeof topic === 'string' && topic.trim() ? topic.trim() : state.liveSession.topic,
      subjectId: typeof subjectId === 'string' && subjectId.trim() ? subjectId.trim() : state.liveSession.subjectId,
      options: cleanOptions,
      votes: {},
      active: true,
      createdAt: new Date().toISOString(),
    };
  }

  broadcast({
    type: 'poll:updated',
    payload: {
      livePoll: state.livePoll,
      pollHistory: state.pollHistory,
    },
  });

  res.json({ livePoll: state.livePoll, pollHistory: state.pollHistory });
});

// Student votes in active poll
app.post('/api/pulse/vote', (req, res) => {
  const { studentId, optionIndex } = req.body ?? {};
  if (!state.livePoll || !state.livePoll.active) {
    return res.status(400).json({ error: 'No active live poll right now.' });
  }
  if (
    typeof optionIndex !== 'number' ||
    optionIndex < 0 ||
    optionIndex >= state.livePoll.options.length
  ) {
    return res.status(400).json({ error: 'Invalid poll option.' });
  }
  const voterId = typeof studentId === 'string' && studentId ? studentId : 'u1';
  state.livePoll.votes[voterId] = optionIndex;

  broadcast({
    type: 'poll:updated',
    payload: {
      livePoll: state.livePoll,
      pollHistory: state.pollHistory,
    },
  });

  res.json({ livePoll: state.livePoll });
});

// Doubt Lab: submit a new doubt
app.post('/api/doubts', (req, res) => {
  const { title, body, topic, subjectId, priority, studentId, studentName } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Doubt title is required.' });
  }
  const subjectObj = state.subjects.find((s) => s.id === subjectId) ?? state.subjects[0];
  const newDoubt: DoubtItem = {
    id: `d-${Date.now()}`,
    title: title.trim().slice(0, 140),
    body: typeof body === 'string' ? body.trim().slice(0, 600) : '',
    topic: typeof topic === 'string' && topic.trim() ? topic.trim() : state.liveSession.topic,
    subjectId: subjectObj.id,
    subject: subjectObj.name,
    studentId: typeof studentId === 'string' && studentId ? studentId : 'u1',
    student: typeof studentName === 'string' && studentName ? studentName : 'Aarav Sharma',
    status: 'pending',
    priority: priority === 'exam-soon' ? 'exam-soon' : 'normal',
    createdAt: new Date().toISOString(),
    helpful: 1,
    upvotedBy: [typeof studentId === 'string' && studentId ? studentId : 'u1'],
    replies: [],
  };

  state.doubts = [newDoubt, ...state.doubts];

  broadcast({
    type: 'doubts:updated',
    payload: { doubts: state.doubts, faq: state.faq },
  });

  let reward: RewardResult | null = null;
  if (isStudentAccount(newDoubt.studentId)) {
    reward = grantReward(newDoubt.studentId, 0, 10);
    const community = state.achievements.find((a) => a.id === 'ach-6');
    if (community) progressAchievement('ach-6', newDoubt.studentId, community.progress + 1, reward);
    broadcastProgress();
  }

  res.status(201).json({ doubt: newDoubt, reward });
});

// Doubt Lab: reply, update status, upvote, or promote to FAQ
app.patch('/api/doubts/:id', (req, res) => {
  const doubt = state.doubts.find((d) => d.id === req.params.id);
  if (!doubt) {
    return res.status(404).json({ error: 'Doubt not found.' });
  }
  const { action, status, replyText, authorId, authorName, authorRole, userId } = req.body ?? {};

  if (action === 'upvote') {
    const uid = typeof userId === 'string' && userId ? userId : 'u1';
    if (doubt.upvotedBy.includes(uid)) {
      doubt.upvotedBy = doubt.upvotedBy.filter((id) => id !== uid);
      doubt.helpful = Math.max(0, doubt.helpful - 1);
    } else {
      doubt.upvotedBy.push(uid);
      doubt.helpful += 1;
    }
  }

  if (action === 'reply' && typeof replyText === 'string' && replyText.trim()) {
    doubt.replies.push({
      id: `rep-${Date.now()}`,
      authorId: typeof authorId === 'string' ? authorId : 'u26',
      authorName: typeof authorName === 'string' ? authorName : 'Ananya Rao',
      authorRole: authorRole || 'teacher',
      text: replyText.trim(),
      createdAt: new Date().toISOString(),
    });
    if (authorRole === 'teacher' && doubt.status === 'pending') {
      doubt.status = 'answered';
    }
  }

  if (status && ['pending', 'reviewing', 'answered'].includes(status)) {
    doubt.status = status;
  }

  if (action === 'promote-faq' && !doubt.promotedToFaq) {
    const answerText =
      doubt.replies.find((r) => r.authorRole === 'teacher')?.text ||
      doubt.replies[0]?.text ||
      doubt.body ||
      'Discussed and verified during live class.';
    doubt.promotedToFaq = true;
    doubt.status = 'answered';
    state.faq = [
      {
        id: `f-${Date.now()}`,
        subjectId: doubt.subjectId,
        subject: doubt.subject,
        topic: doubt.topic,
        q: doubt.title,
        a: answerText,
        helpful: Math.max(1, doubt.helpful),
        upvotedBy: [...doubt.upvotedBy],
      },
      ...state.faq,
    ];
  }

  broadcast({
    type: 'doubts:updated',
    payload: { doubts: state.doubts, faq: state.faq },
  });

  res.json({ doubt, faq: state.faq });
});

// FAQ Upvote
app.post('/api/faq/:id/helpful', (req, res) => {
  const item = state.faq.find((f) => f.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'FAQ item not found.' });
  const uid = typeof req.body?.userId === 'string' ? req.body.userId : 'u1';
  if (item.upvotedBy.includes(uid)) {
    item.upvotedBy = item.upvotedBy.filter((id) => id !== uid);
    item.helpful = Math.max(0, item.helpful - 1);
  } else {
    item.upvotedBy.push(uid);
    item.helpful += 1;
  }
  broadcast({
    type: 'doubts:updated',
    payload: { doubts: state.doubts, faq: state.faq },
  });
  res.json({ item });
});

// Assignments: create, submit, grade
app.post('/api/assignments', (req, res) => {
  const { title, description, subjectId, maxMarks, dueDays } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Assignment title is required.' });
  }
  const subj = state.subjects.find((s) => s.id === subjectId) ?? state.subjects[0];
  const item = {
    id: `a-${Date.now()}`,
    subjectId: subj.id,
    subject: subj.name,
    title: title.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    due: new Date(Date.now() + (Number(dueDays) || 3) * 86_400_000).toISOString(),
    maxMarks: Number(maxMarks) || 20,
    createdAt: new Date().toISOString(),
    submissions: [],
  };
  state.assignments = [item, ...state.assignments];
  broadcast({ type: 'assignments:updated', payload: { assignments: state.assignments } });
  res.status(201).json({ assignment: item });
});

app.post('/api/assignments/:id/submit', (req, res) => {
  const assignment = state.assignments.find((a) => a.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  const { studentId, studentName, roll, text } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Submission answer cannot be empty.' });
  }
  const sid = typeof studentId === 'string' && studentId ? studentId : 'u1';
  const existing = assignment.submissions.find((s) => s.studentId === sid);
  if (existing?.status === 'graded') {
    return res.status(409).json({ error: 'This work has already been graded.' });
  }
  const earnsReward = !existing || existing.status === 'resubmit';
  if (existing) {
    existing.text = text.trim();
    existing.submittedAt = new Date().toISOString();
    existing.status = 'submitted';
  } else {
    const newSub: AssignmentSubmission = {
      id: `sub-${Date.now()}`,
      assignmentId: assignment.id,
      studentId: sid,
      studentName: studentName || 'Aarav Sharma',
      roll: roll || '10A-01',
      text: text.trim(),
      submittedAt: new Date().toISOString(),
      status: 'submitted',
    };
    assignment.submissions.push(newSub);
  }
  broadcast({ type: 'assignments:updated', payload: { assignments: state.assignments } });

  // First submission (or a requested resubmission) earns XP; editing a pending answer does not.
  let reward: RewardResult | null = null;
  if (earnsReward) {
    reward = grantReward(sid, 5, 20);
    const student = state.students.find((s) => s.id === sid);
    if (student && !existing) student.submissionsCount += 1;
    broadcastProgress();
  }
  res.json({ assignment, reward });
});

app.post('/api/assignments/:id/grade', (req, res) => {
  const assignment = state.assignments.find((a) => a.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  const { submissionId, marks, feedback, status } = req.body ?? {};
  const sub = assignment.submissions.find((s) => s.id === submissionId);
  if (!sub) return res.status(404).json({ error: 'Submission not found.' });

  sub.status = status === 'resubmit' ? 'resubmit' : 'graded';
  // A revision request carries feedback only; marks are given when the work is finally graded.
  sub.marks =
    sub.status === 'resubmit'
      ? undefined
      : typeof marks === 'number'
        ? Math.max(0, Math.min(assignment.maxMarks, marks))
        : sub.marks;
  sub.feedback = typeof feedback === 'string' ? feedback.trim() : sub.feedback;

  broadcast({ type: 'assignments:updated', payload: { assignments: state.assignments } });
  res.json({ assignment });
});

// Attendance marking
app.post('/api/attendance/mark', (req, res) => {
  const { studentId, status } = req.body ?? {};
  if (!['present', 'late', 'absent'].includes(status)) {
    return res.status(400).json({ error: 'Invalid attendance status.' });
  }
  const student = state.students.find((s) => s.id === studentId);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const prev = student.todayStatus;
  student.todayStatus = status;
  if (prev !== status) {
    if (status === 'present') student.attendance = Math.min(100, student.attendance + 1);
    if (status === 'absent') student.attendance = Math.max(0, student.attendance - 2);
  }

  broadcast({ type: 'students:updated', payload: { students: state.students } });
  res.json({ student });
});

// Announcements
app.post('/api/announcements', (req, res) => {
  const { text, pinned, author } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Announcement message is required.' });
  }
  const item = {
    id: `an-${Date.now()}`,
    text: text.trim(),
    pinned: Boolean(pinned),
    author: typeof author === 'string' && author ? author : 'Ananya Rao',
    at: new Date().toISOString(),
    readBy: [],
  };
  state.announcements = [item, ...state.announcements];
  broadcast({ type: 'announcements:updated', payload: { announcements: state.announcements } });
  res.status(201).json({ announcement: item });
});

// Library lesson completion
app.post('/api/library/:id/complete', (req, res) => {
  const lesson = state.library.find((l) => l.id === req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });
  const uid = typeof req.body?.userId === 'string' ? req.body.userId : 'u1';
  let reward: RewardResult | null = null;
  if (!lesson.completedBy.includes(uid)) {
    lesson.completedBy.push(uid);
    if (isStudentAccount(uid)) {
      const account = state.accounts.find((a) => a.id === uid);
      if (account) account.lastLessonDate = todayKey();
      reward = grantReward(uid, 5, 15);
      broadcastProgress();
    }
  }
  broadcast({ type: 'library:updated', payload: { library: state.library } });
  res.json({ lesson, reward });
});

// Daily Challenge: the server scores the answers, and rewards pay out once per day.
app.post('/api/arcade/complete', (req, res) => {
  const { userId, answers } = req.body ?? {};
  const uid = typeof userId === 'string' && userId ? userId : 'u1';
  const account = state.accounts.find((a) => a.id === uid);
  if (!Array.isArray(answers)) {
    return res.status(400).json({ error: 'Answers are required.' });
  }
  const total = state.dailyQuestions.length;
  const correct = state.dailyQuestions.reduce(
    (acc, q, idx) => acc + (Number(answers[idx]) === q.answer ? 1 : 0),
    0
  );
  const today = todayKey();
  const alreadyClaimed = account?.lastChallengeDate === today;

  if (!account || account.role !== 'student' || alreadyClaimed) {
    return res.json({ correct, total, practice: true, reward: null });
  }

  const coins = correct * 10 + (correct === total ? 10 : 0);
  const xp = correct * 20;
  account.lastChallengeDate = today;
  const reward = grantReward(uid, coins, xp);
  unlockAchievement('ach-8', uid, reward);
  broadcastProgress();
  res.json({ correct, total, practice: false, reward });
});

// Mini-game rewards (table tennis): capped per match and never unlock quiz achievements.
app.post('/api/games/reward', (req, res) => {
  const { userId, coinsEarned, xpEarned } = req.body ?? {};
  const uid = typeof userId === 'string' && userId ? userId : 'u1';
  const coins = Math.max(0, Math.min(100, Number(coinsEarned) || 0));
  const xp = Math.max(0, Math.min(200, Number(xpEarned) || 0));
  const reward = grantReward(uid, coins, xp);
  broadcastProgress();
  res.json({ reward });
});

// Notices Board
app.post('/api/notices', (req, res) => {
  const { title, body, category, urgent, pinned, issuedBy, issuedRole } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Notice title is required.' });
  }
  const validCategories = ['Exam Circular', 'Academic', 'Event', 'Schedule'];
  const cleanCat = validCategories.includes(category) ? category : 'Academic';
  const item = {
    id: `not-${Date.now()}`,
    title: title.trim().slice(0, 160),
    body: typeof body === 'string' ? body.trim().slice(0, 800) : '',
    category: cleanCat,
    urgent: Boolean(urgent),
    pinned: Boolean(pinned),
    issuedBy: typeof issuedBy === 'string' && issuedBy ? issuedBy : 'Ananya Rao',
    issuedRole: typeof issuedRole === 'string' && issuedRole ? issuedRole : 'Class Teacher · 10A',
    effectiveDate: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    createdAt: new Date().toISOString(),
    acknowledgedBy: [],
  };
  state.notices = [item, ...state.notices];
  broadcast({ type: 'notices:updated', payload: { notices: state.notices } });
  res.status(201).json({ notice: item });
});

app.post('/api/notices/:id/ack', (req, res) => {
  const notice = state.notices.find((n) => n.id === req.params.id);
  if (!notice) return res.status(404).json({ error: 'Notice not found.' });
  const uid = typeof req.body?.userId === 'string' && req.body.userId ? req.body.userId : 'u1';
  if (!notice.acknowledgedBy.includes(uid)) {
    notice.acknowledgedBy.push(uid);
  }
  broadcast({ type: 'notices:updated', payload: { notices: state.notices } });
  res.json({ notice });
});

// Meetings toggle live
app.post('/api/meetings/:id/toggle-live', (req, res) => {
  const meeting = state.meetings.find((m) => m.id === req.params.id);
  if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });
  meeting.isLive = !meeting.isLive;
  broadcast({ type: 'meetings:updated', payload: { meetings: state.meetings } });
  res.json({ meeting });
});

// Multi-turn Gemini AI Chat
app.post('/api/chat', async (req, res) => {
  const { message, history, mode, persona, userRole, userName } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  if (message.trim().length > 4000) {
    return res.status(400).json({ error: 'Message exceeds 4,000 character limit.' });
  }

  const validModes: GeminiRouteMode[] = [
    'auto',
    'gemini-4-carbon',
    'gemini-4-neon',
    'gemini-4-hydrogen',
    'gemini-3.1-flash-lite',
  ];
  const cleanMode: GeminiRouteMode = validModes.includes(mode) ? mode : 'auto';

  const validPersonas: ChatPersonaId[] = ['tutor', 'copilot', 'campus', 'advisor'];
  const cleanPersona: ChatPersonaId = validPersonas.includes(persona) ? persona : 'tutor';

  const validRoles = ['teacher', 'student', 'parent', 'admin'] as const;
  const cleanRole = validRoles.includes(userRole) ? userRole : 'student';

  try {
    const result = await runBosscoderGeminiChat({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      mode: cleanMode,
      persona: cleanPersona,
      userRole: cleanRole,
      userName: typeof userName === 'string' && userName.trim() ? userName.trim().slice(0, 80) : 'Campus User',
      state,
    });
    return res.json(result);
  } catch (err) {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status >= 400 && (err as { status: number }).status < 600
            ? (err as { status: number }).status
            : 500)
        : 500;
    const rawMsg = err instanceof Error ? err.message : 'Unable to reach Gemini API.';
    return res.status(status).json({ error: rawMsg });
  }
});

// Unknown API routes return JSON, never the SPA's index.html.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bosscoder School of Technology running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
