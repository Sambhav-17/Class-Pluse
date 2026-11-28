import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';
import type { StudentRecord } from '../types';

export function StudentsAttendanceView({ mode }: { mode: 'students' | 'attendance' }) {
  const { state, currentUser, markAttendance } = useClassPulse();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'attention' | 'on-track'>('all');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);

  const filteredStudents = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    return state.students.filter((st) => {
      if (filter === 'attention' && st.flags.length === 0) return false;
      if (filter === 'on-track' && st.flags.length > 0) return false;
      if (q) {
        if (!`${st.name} ${st.roll} ${st.email}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [state, search, filter]);

  if (!state) return null;

  const isTeacher = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const presentCount = state.students.filter((s) => s.todayStatus === 'present').length;
  const lateCount = state.students.filter((s) => s.todayStatus === 'late').length;
  const absentCount = state.students.filter((s) => s.todayStatus === 'absent').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-cp-muted">{state.className}</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            {mode === 'attendance' ? 'Live Attendance Roll Call' : 'Students & Progress Roster'}
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            {mode === 'attendance'
              ? 'Mark present, late, or absent — attendance metrics sync immediately across dashboards.'
              : 'Monitor 25 students in Class 10A with automated early-warning flags and subject averages.'}
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-cp-raised border border-cp-line">
            <span className="text-cp-muted">Present: </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">{presentCount}</span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-cp-raised border border-cp-line">
            <span className="text-cp-muted">Late: </span>
            <span className="font-bold text-amber-700 dark:text-amber-300">{lateCount}</span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-cp-raised border border-cp-line">
            <span className="text-cp-muted">Absent: </span>
            <span className="font-bold text-rose-700 dark:text-rose-300">{absentCount}</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="cp-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${state.students.length})` },
              {
                id: 'attention',
                label: `Needs Attention (${state.students.filter((s) => s.flags.length > 0).length})`,
              },
              {
                id: 'on-track',
                label: `On Track (${state.students.filter((s) => s.flags.length === 0).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-cp-primary'
                  : 'text-cp-muted hover:text-cp-ink hover:bg-cp-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cp-muted" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or roll..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-cp-line bg-cp-surface text-cp-ink"
          />
        </div>
      </div>

      {/* Main Table + Detail Drawer */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className={`cp-card overflow-hidden ${selectedStudent ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-cp-line text-xs text-cp-muted bg-cp-surface">
                  <th className="py-3 px-4 font-semibold">Student</th>
                  <th className="py-3 px-3 font-semibold">Roll</th>
                  <th className="py-3 px-3 font-semibold text-right">Attendance</th>
                  <th className="py-3 px-3 font-semibold text-right">Average</th>
                  <th className="py-3 px-3 font-semibold text-right">Streak</th>
                  <th className="py-3 px-4 font-semibold text-right">
                    {mode === 'attendance' ? "Today's Roll" : 'Status'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cp-line text-sm">
                {filteredStudents.map((st) => {
                  const isSelected = selectedStudent?.id === st.id;
                  return (
                    <tr
                      key={st.id}
                      onClick={() => setSelectedStudent(st)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-cp-surface' : 'hover:bg-cp-surface/60'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-cp-ink">{st.name}</div>
                        {st.flags.length > 0 && (
                          <div className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1 mt-0.5">
                            <AlertTriangle size={12} aria-hidden="true" />
                            <span>{st.flags[0].label}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-cp-muted">{st.roll}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                        <span
                          className={
                            st.attendance < 75
                              ? 'text-rose-700 dark:text-rose-300 font-bold'
                              : 'text-cp-ink'
                          }
                        >
                          {st.attendance}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                        <span
                          className={
                            st.average < 50
                              ? 'text-rose-700 dark:text-rose-300 font-bold'
                              : 'text-cp-ink'
                          }
                        >
                          {st.average}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-cp-muted">
                        {st.streak}d
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => {
                          if (mode === 'attendance') e.stopPropagation();
                        }}
                      >
                        {mode === 'attendance' && isTeacher ? (
                          <div className="inline-flex items-center gap-1">
                            {(
                              [
                                { val: 'present', label: 'Present', Icon: UserCheck },
                                { val: 'late', label: 'Late', Icon: Clock },
                                { val: 'absent', label: 'Absent', Icon: UserX },
                              ] as const
                            ).map(({ val, label, Icon }) => {
                              const active = st.todayStatus === val;
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => markAttendance(st.id, val)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                                    active
                                      ? val === 'present'
                                        ? 'border-emerald-600/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : val === 'late'
                                          ? 'border-amber-600/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                          : 'border-rose-600/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      : 'border-cp-line bg-cp-surface text-cp-muted hover:text-cp-ink'
                                  }`}
                                >
                                  <Icon size={12} aria-hidden="true" />
                                  <span className="hidden sm:inline">{label}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                              st.todayStatus === 'present'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : st.todayStatus === 'late'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {st.todayStatus === 'present' && <CheckCircle2 size={13} aria-hidden="true" />}
                            {st.todayStatus}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Student Detail Panel */}
        {selectedStudent && (
          <aside className="cp-card p-5 lg:col-span-4 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-cp-line">
              <div>
                <p className="text-xs font-mono text-cp-muted">{selectedStudent.roll}</p>
                <h2 className="text-lg font-bold text-cp-ink">{selectedStudent.name}</h2>
                <p className="text-xs text-cp-muted">{selectedStudent.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="text-xs font-semibold text-cp-muted hover:text-cp-ink"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-cp-surface border border-cp-line">
                <div className="text-[11px] text-cp-muted">Avg</div>
                <div className="text-base font-bold font-mono tabular-nums text-cp-ink">
                  {selectedStudent.average}%
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-cp-surface border border-cp-line">
                <div className="text-[11px] text-cp-muted">Attendance</div>
                <div className="text-base font-bold font-mono tabular-nums text-cp-ink">
                  {selectedStudent.attendance}%
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-cp-surface border border-cp-line">
                <div className="text-[11px] text-cp-muted">Coins</div>
                <div className="text-base font-bold font-mono tabular-nums text-cp-ink">
                  {selectedStudent.coins}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-cp-muted">Subject Breakdown</h3>
              {state.subjects.map((subj) => {
                const score = selectedStudent.subjectScores[subj.id] ?? 0;
                const delta = selectedStudent.subjectTrends[subj.id] ?? 0;
                return (
                  <div key={subj.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-cp-ink">{subj.name}</span>
                      <span className="font-mono tabular-nums text-cp-ink">
                        {score}%{' '}
                        <span className={delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                          ({delta >= 0 ? `+${delta}` : delta})
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-cp-surface overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${score}%`, backgroundColor: subj.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedStudent.flags.length > 0 && (
              <div className="pt-3 border-t border-cp-line space-y-2">
                <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Early-Warning Flags
                </h3>
                {selectedStudent.flags.map((f, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-cp-surface border border-cp-line text-xs">
                    <div className="font-semibold text-cp-ink">{f.label}</div>
                    <div className="text-cp-muted mt-0.5">{f.rule}</div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
