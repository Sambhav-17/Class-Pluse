export type UserRole = 'teacher' | 'student' | 'parent' | 'admin';

export type PulseSignalType = 'got-it' | 'need-example' | 'slow-down' | 'lost';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roll?: string;
  classId: string;
  goal?: string;
  coins: number;
  xp: number;
  streak: number;
  activeToday: boolean;
  childId?: string;
  /** YYYY-MM-DD of the last Daily Challenge that paid out rewards. */
  lastChallengeDate?: string;
  /** YYYY-MM-DD of the last lesson this student completed. */
  lastLessonDate?: string;
}

export interface SubjectInfo {
  id: string;
  name: string;
  shortName: string;
  color: string;
  classAvg: number;
}

export interface AttentionFlag {
  label: string;
  rule: string;
  level: 'high' | 'medium';
}

export interface StudentRecord {
  id: string;
  name: string;
  roll: string;
  email: string;
  attendance: number;
  todayStatus: 'present' | 'late' | 'absent';
  average: number;
  coins: number;
  streak: number;
  submissionsCount: number;
  flags: AttentionFlag[];
  subjectScores: Record<string, number>;
  subjectTrends: Record<string, number>;
}

export interface StudentPulseEvent {
  id: string;
  studentId: string;
  studentName: string;
  roll: string;
  signal: PulseSignalType;
  topic: string;
  note?: string;
  createdAt: string;
}

export interface LivePoll {
  id: string;
  question: string;
  topic: string;
  subjectId: string;
  options: string[];
  votes: Record<string, number>;
  active: boolean;
  createdAt: string;
}

export interface DoubtReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: string;
}

export interface DoubtItem {
  id: string;
  title: string;
  body: string;
  topic: string;
  subjectId: string;
  subject: string;
  studentId: string;
  student: string;
  status: 'pending' | 'reviewing' | 'answered';
  priority: 'normal' | 'exam-soon';
  createdAt: string;
  helpful: number;
  upvotedBy: string[];
  replies: DoubtReply[];
  promotedToFaq?: boolean;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  roll: string;
  text: string;
  submittedAt: string;
  status: 'submitted' | 'graded' | 'resubmit';
  marks?: number;
  feedback?: string;
}

export interface AssignmentItem {
  id: string;
  subjectId: string;
  subject: string;
  title: string;
  description: string;
  due: string;
  maxMarks: number;
  createdAt: string;
  submissions: AssignmentSubmission[];
}

export interface FaqItem {
  id: string;
  subjectId: string;
  subject: string;
  topic: string;
  q: string;
  a: string;
  helpful: number;
  upvotedBy: string[];
}

export interface LibraryLesson {
  id: string;
  subjectId: string;
  subject: string;
  title: string;
  summary: string;
  durationMin: number;
  keyPoints: string[];
  /** A worked example shown in the lesson viewer. */
  example?: string;
  /** A one-question understanding check at the end of the lesson. */
  check?: {
    q: string;
    options: string[];
    answer: number;
    explanation: string;
  };
  completedBy: string[];
}

/** What the server paid out for a learning action. */
export interface RewardResult {
  coins: number;
  xp: number;
  unlocked: string[];
}

export interface MeetingItem {
  id: string;
  title: string;
  kind: 'live-class' | 'parent-teacher' | 'faculty';
  at: string;
  minutes: number;
  room: string;
  isLive?: boolean;
}

export interface AnnouncementItem {
  id: string;
  text: string;
  pinned: boolean;
  author: string;
  at: string;
  readBy: string[];
}

export type NoticeCategory = 'Exam Circular' | 'Academic' | 'Event' | 'Schedule';

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
  urgent: boolean;
  pinned: boolean;
  issuedBy: string;
  issuedRole: string;
  effectiveDate: string;
  createdAt: string;
  acknowledgedBy: string[];
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  category: 'Engagement' | 'Streak' | 'Mastery' | 'Community';
  rewardCoins: number;
  rewardXp: number;
  target: number;
  progress: number;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface ActivityDay {
  date: string;
  count: number;
}

export interface DailyQuestion {
  id: string;
  subject: string;
  topic: string;
  q: string;
  options: string[];
  answer: number;
  hint: string;
  explanation: string;
}

export interface ClassroomState {
  classId: string;
  className: string;
  liveSession: {
    active: boolean;
    title: string;
    subjectId: string;
    topic: string;
    startedAt: string;
    signalsByStudent: Record<string, PulseSignalType>;
    recentEvents: StudentPulseEvent[];
    paceScore: number;
  };
  livePoll: LivePoll | null;
  pollHistory: LivePoll[];
  subjects: SubjectInfo[];
  students: StudentRecord[];
  accounts: UserAccount[];
  doubts: DoubtItem[];
  assignments: AssignmentItem[];
  faq: FaqItem[];
  library: LibraryLesson[];
  meetings: MeetingItem[];
  announcements: AnnouncementItem[];
  notices: NoticeItem[];
  achievements: AchievementItem[];
  activityDays: ActivityDay[];
  dailyQuestions: DailyQuestion[];
  trend: { day: string; active: number; pulseCount: number }[];
  connectedCount: number;
}

export type ServerEvent =
  | { type: 'state:sync'; payload: ClassroomState }
  | { type: 'pulse:updated'; payload: { liveSession: ClassroomState['liveSession']; connectedCount: number } }
  | { type: 'poll:updated'; payload: { livePoll: LivePoll | null; pollHistory: LivePoll[] } }
  | { type: 'doubts:updated'; payload: { doubts: DoubtItem[]; faq: FaqItem[] } }
  | { type: 'assignments:updated'; payload: { assignments: AssignmentItem[] } }
  | { type: 'students:updated'; payload: { students: StudentRecord[] } }
  | { type: 'announcements:updated'; payload: { announcements: AnnouncementItem[] } }
  | { type: 'notices:updated'; payload: { notices: NoticeItem[] } }
  | { type: 'achievements:updated'; payload: { achievements: AchievementItem[]; activityDays: ActivityDay[] } }
  | { type: 'accounts:updated'; payload: { accounts: UserAccount[] } }
  | { type: 'meetings:updated'; payload: { meetings: MeetingItem[] } }
  | { type: 'library:updated'; payload: { library: LibraryLesson[] } }
  | { type: 'presence:updated'; payload: { connectedCount: number } };
