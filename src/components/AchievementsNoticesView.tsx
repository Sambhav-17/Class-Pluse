import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Coins,
  Flame,
  Lock,
  Pin,
  Plus,
  Send,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { useClassPulse, type NavSection } from '../context/ClassPulseContext';
import { levelInfo } from '../lib/learning';
import type { AchievementItem, NoticeCategory } from '../types';

type HowTo = { hint: string; cta: string; section: NavSection };

const HOW_BY_CATEGORY: Record<AchievementItem['category'], HowTo> = {
  Engagement: { hint: 'take part in live classes', cta: 'Open Live Pulse', section: 'pulse' },
  Streak: { hint: 'one activity a day keeps it growing', cta: 'Do today’s challenge', section: 'arcade' },
  Mastery: { hint: 'practise and finish lessons', cta: 'Go to Practice', section: 'arcade' },
  Community: { hint: 'ask or upvote questions', cta: 'Open Doubt Lab', section: 'doubts' },
};

const HOW_TO_PROGRESS: Record<string, HowTo> = {
  'ach-2': { hint: 'any lesson, quiz or submission counts for the day', cta: 'Do today’s challenge', section: 'arcade' },
  'ach-6': { hint: 'each question you ask counts', cta: 'Ask in Doubt Lab', section: 'doubts' },
  'ach-8': { hint: 'finish today’s 3 questions', cta: 'Start challenge', section: 'arcade' },
};

export function AchievementsView() {
  const { state, currentUser, setActiveSection } = useClassPulse();
  const [catFilter, setCatFilter] = useState<string>('All');

  const stats = useMemo(() => {
    if (!state) return { unlockedCount: 0, activeDays: 0, totalCoins: 0 };
    const unlockedCount = state.achievements.filter((a) => a.unlocked).length;
    const activeDays = state.activityDays.filter((d) => d.count > 0).length;
    const totalCoins = state.achievements
      .filter((a) => a.unlocked)
      .reduce((acc, a) => acc + a.rewardCoins, 0);
    return { unlockedCount, activeDays, totalCoins };
  }, [state]);

  if (!state) return null;

  const lvl = levelInfo(currentUser.xp);
  const pctOf = (a: { progress: number; target: number }) => a.progress / Math.max(1, a.target);
  // In-progress badges first (closest to unlocking at the top), unlocked ones after.
  const filtered = state.achievements
    .filter((a) => (catFilter === 'All' ? true : a.category === catFilter))
    .sort((a, b) => Number(a.unlocked) - Number(b.unlocked) || pctOf(b) - pctOf(a));
  const closest = state.achievements
    .filter((a) => !a.unlocked)
    .sort((a, b) => pctOf(b) - pctOf(a))
    .slice(0, 2);
  const canEarn = currentUser.role === 'student';

  return (
    <div className="space-y-6">
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">
            {currentUser.name} · Class {currentUser.classId}
          </p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Achievements & Learning Milestones
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Lessons, practice, submitted work and questions all earn XP. Unlocking a badge pays its bonus straight into your wallet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('arcade')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 whitespace-nowrap shrink-0"
        >
          <Trophy size={15} aria-hidden="true" />
          Earn XP in Practice
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="cp-card p-4">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Unlocked Badges</span>
            <Award size={15} className="text-cp-primary" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {stats.unlockedCount}
            <span className="text-sm font-normal text-cp-muted">/{state.achievements.length}</span>
          </div>
          <p className="text-xs text-cp-muted mt-1">ClassPulse milestones</p>
        </div>

        <div className="cp-card p-4">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Active Days (12w)</span>
            <Flame size={15} className="text-orange-600 dark:text-orange-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {stats.activeDays}
          </div>
          <p className="text-xs text-cp-muted mt-1">Current streak: {currentUser.streak}d</p>
        </div>

        <div className="cp-card p-4">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Milestone Coins</span>
            <Coins size={15} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            {stats.totalCoins}
          </div>
          <p className="text-xs text-cp-muted mt-1">Total wallet: {currentUser.coins}</p>
        </div>

        <div className="cp-card p-4">
          <div className="flex items-center justify-between text-xs text-cp-muted">
            <span>Your level</span>
            <Trophy size={15} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-cp-ink mt-2">
            Level {lvl.level}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-cp-raised overflow-hidden">
            <div className="h-full rounded-full bg-cp-primary transition-all duration-500" style={{ width: `${lvl.pct}%` }} />
          </div>
          <p className="text-xs text-cp-muted mt-1.5 font-mono tabular-nums">
            {currentUser.xp} XP · {lvl.toNext} to next
          </p>
        </div>
      </div>

      {canEarn && closest.length > 0 && (
        <section aria-labelledby="next-unlock-title" className="space-y-3">
          <h2 id="next-unlock-title" className="text-base font-bold text-cp-ink">
            Closest to unlocking
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {closest.map((ach) => {
              const how = HOW_TO_PROGRESS[ach.id] ?? HOW_BY_CATEGORY[ach.category];
              const remaining = ach.target - ach.progress;
              const pct = Math.round(pctOf(ach) * 100);
              return (
                <article key={ach.id} className="cp-card p-5 flex flex-col gap-3 border-cp-primary/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-cp-muted">{ach.category}</p>
                      <h3 className="text-base font-bold text-cp-ink">{ach.title}</h3>
                    </div>
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                      +{ach.rewardCoins} coins
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-cp-raised overflow-hidden">
                    <div className="h-full rounded-full bg-cp-primary transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-cp-muted">
                      <span className="font-semibold text-cp-ink">{remaining} more</span> to go · {how.hint}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveSection(how.section)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-90"
                    >
                      {how.cta}
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 84-Day Activity Grid (ClassPulse Signature Milestone Grid) */}
      <section className="cp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-cp-line">
          <div>
            <h2 className="text-base font-bold text-cp-ink">84-Day Learning Activity</h2>
            <p className="text-xs text-cp-muted">
              Every live pulse, assignment submission, or quiz updates your active day log.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-cp-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-cp-surface border border-cp-line" aria-hidden="true" />
              None
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-emerald-600 dark:bg-emerald-500" aria-hidden="true" />
              Active
            </span>
          </div>
        </div>

        <div className="grid grid-cols-12 sm:grid-cols-14 md:grid-cols-21 gap-1.5">
          {state.activityDays.map((day) => (
            <div
              key={day.date}
              title={`${day.date} · ${day.count} learning action${day.count === 1 ? '' : 's'}`}
              className={`h-4 rounded-[4px] border ${
                day.count >= 2
                  ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-700/30'
                  : day.count === 1
                    ? 'bg-emerald-500/55 border-emerald-600/30'
                    : 'bg-cp-surface border-cp-line'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-cp-muted">
          {[7, 30, 100].map((m) => {
            const reached = stats.activeDays >= m;
            return (
              <span
                key={m}
                className={`inline-flex items-center gap-1.5 font-medium ${
                  reached ? 'text-emerald-700 dark:text-emerald-300' : 'text-cp-muted'
                }`}
              >
                {reached ? <CheckCircle2 size={13} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
                {m}-day milestone
              </span>
            );
          })}
        </div>
      </section>

      {/* Filter & Achievement Cards */}
      <div className="flex flex-wrap items-center gap-1.5">
        {['All', 'Engagement', 'Streak', 'Mastery', 'Community'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              catFilter === cat
                ? 'bg-cp-primary'
                : 'text-cp-muted hover:text-cp-ink hover:bg-cp-surface'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((ach) => {
          const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100));
          return (
            <article
              key={ach.id}
              className={`cp-card p-5 flex flex-col justify-between gap-4 ${
                ach.unlocked ? '' : 'opacity-85'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-cp-muted">
                  <span>{ach.category}</span>
                  {ach.unlocked ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 size={13} aria-hidden="true" />
                      Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-cp-muted">
                      <Lock size={12} aria-hidden="true" />
                      In progress
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-cp-ink">{ach.title}</h3>
                <p className="text-xs text-cp-muted leading-relaxed">{ach.description}</p>
                {ach.unlocked && ach.unlockedAt && (
                  <p className="text-[11px] text-cp-muted">
                    Unlocked {new Date(ach.unlockedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-cp-line">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-cp-muted">
                    {ach.progress}/{ach.target}
                  </span>
                  <span className="text-amber-700 dark:text-amber-300 font-semibold">
                    +{ach.rewardCoins} coins · +{ach.rewardXp} XP
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-cp-surface overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${
                      ach.unlocked ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-cp-primary'
                    }`}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function NoticesView() {
  const { state, currentUser, postNotice, acknowledgeNotice } = useClassPulse();
  const [catFilter, setCatFilter] = useState<'All' | NoticeCategory>('All');
  const [showComposer, setShowComposer] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('Academic');
  const [urgent, setUrgent] = useState(false);
  const [pinned, setPinned] = useState(false);

  if (!state) return null;

  const isStaff = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const filtered = state.notices
    .filter((n) => (catFilter === 'All' ? true : n.category === catFilter))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await postNotice({
      title: title.trim(),
      body: body.trim(),
      category,
      urgent,
      pinned,
    });
    if (!ok) return;
    setTitle('');
    setBody('');
    setUrgent(false);
    setPinned(false);
    setShowComposer(false);
  };

  return (
    <div className="space-y-6">
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">{state.className} · Official Circulars</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            School & Class Notice Board
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Exam timetables, clinic schedules, and event notices synced live to students and parents.
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => setShowComposer((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 whitespace-nowrap shrink-0"
          >
            <Plus size={15} aria-hidden="true" />
            {showComposer ? 'Close composer' : 'Post official notice'}
          </button>
        )}
      </div>

      {isStaff && showComposer && (
        <form onSubmit={handleSubmit} className="cp-card p-5 space-y-4">
          <h2 className="text-base font-bold text-cp-ink">Publish Notice to Class 10A</h2>
          <div className="grid md:grid-cols-3 gap-3">
            <label className="md:col-span-2 block text-xs font-semibold text-cp-muted">
              Notice headline
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Physics Lab Practical Schedule — Group B"
                className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-cp-muted">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NoticeCategory)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
              >
                <option value="Exam Circular">Exam Circular</option>
                <option value="Academic">Academic</option>
                <option value="Schedule">Schedule</option>
                <option value="Event">Event</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-semibold text-cp-muted">
            Details
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write instructions, room numbers, or preparation notes..."
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs text-cp-ink">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={urgent}
                  onChange={(e) => setUrgent(e.target.checked)}
                />
                Mark Urgent
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                />
                Pin to top
              </label>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary"
            >
              <Send size={13} aria-hidden="true" />
              Publish Notice
            </button>
          </div>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['All', 'Exam Circular', 'Academic', 'Schedule', 'Event'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              catFilter === cat
                ? 'bg-cp-primary'
                : 'text-cp-muted hover:text-cp-ink hover:bg-cp-surface'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Notices Feed */}
      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((notice) => {
          const acked = notice.acknowledgedBy.includes(currentUser.id);
          return (
            <article key={notice.id} className="cp-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cp-muted">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-cp-ink">{notice.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} aria-hidden="true" />
                      {new Date(notice.effectiveDate).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {notice.urgent && (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                        <ShieldAlert size={13} aria-hidden="true" />
                        Urgent
                      </span>
                    )}
                    {notice.pinned && (
                      <span className="inline-flex items-center gap-1 font-semibold text-cp-primary">
                        <Pin size={12} aria-hidden="true" />
                        Pinned
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="text-lg font-bold text-cp-ink">{notice.title}</h2>
                <p className="text-sm text-cp-muted leading-relaxed">{notice.body}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-cp-line">
                <div className="text-xs text-cp-muted">
                  Issued by <span className="font-medium text-cp-ink">{notice.issuedBy}</span> ·{' '}
                  <span className="font-mono tabular-nums">
                    {notice.acknowledgedBy.length} acknowledged
                  </span>
                </div>

                <button
                  type="button"
                  disabled={acked}
                  onClick={() => acknowledgeNotice(notice.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    acked
                      ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-cp-line bg-cp-surface hover:border-cp-ink/30 text-cp-ink'
                  }`}
                >
                  {acked ? <CheckCircle2 size={13} aria-hidden="true" /> : <Bell size={13} aria-hidden="true" />}
                  {acked ? 'Acknowledged' : 'Acknowledge'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
