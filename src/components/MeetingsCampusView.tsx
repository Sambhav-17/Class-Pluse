import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  FileCheck2,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Radio,
  Users,
  Video,
} from 'lucide-react';
import { useClassPulse, type NavSection } from '../context/ClassPulseContext';

const CAMPUS_ROOMS: Array<{
  id: string;
  title: string;
  subtitle: string;
  section: NavSection;
  color: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: 'teacher',
    title: "Teacher's Lounge",
    subtitle: 'Class health · Live poll controls',
    section: 'dashboard',
    color: '#c98a54',
    Icon: Users,
  },
  {
    id: 'student',
    title: 'Student Classroom 10A',
    subtitle: 'Live comprehension pulse · Check-ins',
    section: 'pulse',
    color: '#4a66c4',
    Icon: GraduationCap,
  },
  {
    id: 'doubt',
    title: 'Doubt Solving Lab',
    subtitle: 'Ask anything · Topic heatmap · FAQ',
    section: 'doubts',
    color: '#4fa38a',
    Icon: HelpCircle,
  },
  {
    id: 'library',
    title: 'Library & Notes',
    subtitle: 'Concept guides · Revision check',
    section: 'library',
    color: '#b46ab8',
    Icon: BookOpen,
  },
  {
    id: 'exam',
    title: 'Assignments & Grading',
    subtitle: 'Worksheets · Instant feedback',
    section: 'assignments',
    color: '#b85a5a',
    Icon: FileCheck2,
  },
  {
    id: 'meeting',
    title: 'Meeting Room',
    subtitle: 'Live classes · Parent-teacher sync',
    section: 'meetings',
    color: '#c9a54a',
    Icon: Video,
  },
  {
    id: 'arcade',
    title: 'Learning Arcade',
    subtitle: 'Daily quiz · Binary search trace',
    section: 'arcade',
    color: '#7c5cff',
    Icon: Gamepad2,
  },
];

export function MeetingsCampusView({ mode }: { mode: 'meetings' | 'campus' }) {
  const { state, currentUser, toggleMeetingLive, setActiveSection } = useClassPulse();

  if (!state) return null;
  const isTeacher = currentUser.role === 'teacher' || currentUser.role === 'admin';

  if (mode === 'campus') {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-cp-muted">Bosscoder School of Technology · Interactive Map</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Campus Rooms Directory
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Every room in Bosscoder School of Technology is one tap away — designed for fast navigation on desktop and mobile.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CAMPUS_ROOMS.map((room) => {
            const Icon = room.Icon;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => setActiveSection(room.section)}
                className="cp-card p-5 text-left hover:border-cp-ink/30 transition-all group flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="h-2 w-12 rounded-full"
                      style={{ backgroundColor: room.color }}
                      aria-hidden="true"
                    />
                    <Icon size={18} className="text-cp-muted group-hover:text-cp-ink transition-colors" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-cp-ink">{room.title}</h2>
                    <p className="text-xs text-cp-muted mt-1">{room.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-cp-primary">
                  Enter room
                  <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-cp-muted">{state.className}</p>
        <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
          Live Classes & Scheduled Meetings
        </h1>
        <p className="text-sm text-cp-muted mt-1">
          Join active revision sessions with real-time comprehension feedback or review upcoming PTM slots.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {state.meetings.map((m) => (
          <div key={m.id} className="cp-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-cp-muted">
                <span className="capitalize">{m.kind.replace('-', ' ')}</span>
                {m.isLive ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                    <Radio size={12} aria-hidden="true" />
                    Live now
                  </span>
                ) : (
                  <span className="font-mono tabular-nums">{m.minutes} min</span>
                )}
              </div>
              <h2 className="text-base font-bold text-cp-ink">{m.title}</h2>
              <p className="text-xs text-cp-muted flex items-center gap-1.5">
                <Calendar size={12} aria-hidden="true" />
                {new Date(m.at).toLocaleString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
              <p className="text-xs font-mono text-cp-muted">Room: {m.room}</p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-cp-line">
              <button
                type="button"
                onClick={() => setActiveSection('pulse')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-cp-primary whitespace-nowrap"
              >
                <Video size={13} aria-hidden="true" />
                {m.isLive ? 'Join Live Pulse' : 'Open Room'}
              </button>
              {isTeacher && (
                <button
                  type="button"
                  onClick={() => toggleMeetingLive(m.id)}
                  className="px-3 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:bg-cp-bg whitespace-nowrap"
                >
                  {m.isLive ? 'End live' : 'Go live'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
