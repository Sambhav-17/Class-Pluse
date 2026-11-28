import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';

export function DoubtLabView() {
  const {
    state,
    currentUser,
    submitDoubt,
    replyToDoubt,
    updateDoubtStatus,
    upvoteDoubt,
    promoteDoubtToFaq,
    upvoteFaq,
  } = useClassPulse();

  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showNewDoubt, setShowNewDoubt] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newSubjectId, setNewSubjectId] = useState('math');
  const [newTopic, setNewTopic] = useState('Matrices');
  const [newPriority, setNewPriority] = useState<'normal' | 'exam-soon'>('normal');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const filteredDoubts = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    return state.doubts.filter((d) => {
      if (subjectFilter !== 'all' && d.subjectId !== subjectFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q) {
        const hay = `${d.title} ${d.body} ${d.topic} ${d.subject} ${d.student}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state, subjectFilter, statusFilter, search]);

  const heatmap = useMemo(() => {
    if (!state) return [];
    const map = new Map<
      string,
      { topic: string; subject: string; subjectId: string; total: number; open: number }
    >();
    state.doubts.forEach((d) => {
      const key = `${d.subjectId}:${d.topic}`;
      const cur = map.get(key) ?? {
        topic: d.topic,
        subject: d.subject,
        subjectId: d.subjectId,
        total: 0,
        open: 0,
      };
      cur.total += 1;
      if (d.status !== 'answered') cur.open += 1;
      map.set(key, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.open - a.open || b.total - a.total);
  }, [state]);

  if (!state) return null;

  const isTeacher = currentUser.role === 'teacher' || currentUser.role === 'admin';

  const handleCreateDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const ok = await submitDoubt({
      title: newTitle.trim(),
      body: newBody.trim(),
      subjectId: newSubjectId,
      topic: newTopic.trim() || 'General',
      priority: newPriority,
    });
    if (!ok) return; // keep the draft so nothing typed is lost
    setNewTitle('');
    setNewBody('');
    setShowNewDoubt(false);
  };

  const handleSendReply = async (doubtId: string) => {
    const text = (replyDrafts[doubtId] || '').trim();
    if (!text) return;
    if (!(await replyToDoubt(doubtId, text))) return;
    setReplyDrafts((prev) => ({ ...prev, [doubtId]: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="cp-page-header">
        <div>
          <p className="text-xs font-medium text-cp-muted">Class 10A · Collaborative Q&A</p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Doubt Lab, Topic Heatmap & FAQ
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Ask questions in real time, upvote common blockers, and promote verified answers to the class FAQ.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewDoubt((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-95 whitespace-nowrap shrink-0"
        >
          <Plus size={15} aria-hidden="true" />
          {showNewDoubt ? 'Close form' : 'Ask a doubt'}
        </button>
      </div>

      {/* New Doubt Composer */}
      {showNewDoubt && (
        <form onSubmit={handleCreateDoubt} className="cp-card p-5 space-y-4">
          <h2 className="text-base font-bold text-cp-ink">Post a Question to Doubt Lab</h2>
          <div className="grid md:grid-cols-3 gap-3">
            <label className="md:col-span-2 block text-xs font-semibold text-cp-muted">
              Question title
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Why is BA undefined when A is 2×3 and B is 3×4?"
                className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-cp-muted">
                Subject
                <select
                  value={newSubjectId}
                  onChange={(e) => setNewSubjectId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
                >
                  {state.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-cp-muted">
                Topic
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
                />
              </label>
            </div>
          </div>

          <label className="block text-xs font-semibold text-cp-muted">
            Details or what you tried so far
            <textarea
              rows={3}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Explain where you got stuck..."
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink font-normal"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-cp-ink cursor-pointer">
              <input
                type="checkbox"
                checked={newPriority === 'exam-soon'}
                onChange={(e) => setNewPriority(e.target.checked ? 'exam-soon' : 'normal')}
              />
              Mark as Exam-Soon priority
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewDoubt(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-cp-line text-cp-muted"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary">
                Publish Doubt
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="cp-card p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'pending', 'reviewing', 'answered'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors capitalize whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-cp-primary'
                  : 'text-cp-muted hover:text-cp-ink hover:bg-cp-surface'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-cp-line bg-cp-surface text-cp-ink"
          >
            <option value="all">All subjects</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cp-muted" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic or keyword..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-cp-line bg-cp-surface text-cp-ink"
            />
          </div>
        </div>
      </div>

      {/* Main Split: Doubts Feed + Heatmap & FAQ */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Doubts Thread List */}
        <div className="lg:col-span-7 space-y-4">
          {filteredDoubts.length === 0 ? (
            <div className="cp-card p-8 text-center">
              <HelpCircle size={24} className="mx-auto text-cp-muted mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-cp-ink">No matching doubts found</p>
              <p className="text-xs text-cp-muted mt-1">
                Try clearing filters or ask a new question for Class 10A.
              </p>
            </div>
          ) : (
            filteredDoubts.map((doubt) => {
              const hasUpvoted = doubt.upvotedBy.includes(currentUser.id);
              const statusColor =
                doubt.status === 'answered'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : doubt.status === 'reviewing'
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-amber-700 dark:text-amber-300';

              return (
                <article key={doubt.id} className="cp-card p-5 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-cp-muted">
                        <span className="font-medium text-cp-ink">{doubt.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{doubt.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span>Asked by {doubt.student}</span>
                        {doubt.priority === 'exam-soon' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                              <Flame size={12} aria-hidden="true" />
                              Exam soon
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-cp-ink">{doubt.title}</h3>
                    </div>

                    <span className={`inline-flex items-center gap-1 text-xs font-semibold capitalize shrink-0 ${statusColor}`}>
                      {doubt.status === 'answered' ? (
                        <CheckCircle2 size={14} aria-hidden="true" />
                      ) : (
                        <Clock size={14} aria-hidden="true" />
                      )}
                      {doubt.status}
                    </span>
                  </div>

                  {doubt.body && <p className="text-sm text-cp-muted">{doubt.body}</p>}

                  {/* Replies */}
                  {doubt.replies.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-cp-line">
                      {doubt.replies.map((rep) => (
                        <div key={rep.id} className="p-3 rounded-xl bg-cp-surface border border-cp-line text-sm">
                          <div className="flex items-center justify-between text-xs text-cp-muted mb-1">
                            <span className="font-semibold text-cp-ink">
                              {rep.authorName} · {rep.authorRole === 'teacher' ? 'Teacher' : 'Student'}
                            </span>
                          </div>
                          <p className="text-cp-ink">{rep.text}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actions & Reply Input */}
                  <div className="pt-2 border-t border-cp-line flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => upvoteDoubt(doubt.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          hasUpvoted
                            ? 'border-cp-ink/40 bg-cp-surface text-cp-primary'
                            : 'border-cp-line bg-cp-surface text-cp-muted hover:text-cp-ink'
                        }`}
                      >
                        <ThumbsUp size={13} aria-hidden="true" />
                        <span className="font-mono tabular-nums">{doubt.helpful}</span>
                        Me too
                      </button>

                      {isTeacher && doubt.status !== 'answered' && (
                        <button
                          type="button"
                          onClick={() => updateDoubtStatus(doubt.id, 'reviewing')}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-cp-line bg-cp-surface text-cp-ink hover:bg-cp-bg"
                        >
                          Mark reviewing
                        </button>
                      )}

                      {isTeacher && !doubt.promotedToFaq && (
                        <button
                          type="button"
                          onClick={() => promoteDoubtToFaq(doubt.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-cp-line bg-cp-surface text-cp-primary hover:bg-cp-bg"
                        >
                          <Sparkles size={13} aria-hidden="true" />
                          Promote to FAQ
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyDrafts[doubt.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [doubt.id]: e.target.value }))
                      }
                      placeholder={
                        isTeacher ? 'Write explanation & resolve...' : 'Share a hint or follow-up...'
                      }
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-cp-line bg-cp-surface text-cp-ink"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendReply(doubt.id)}
                      disabled={!(replyDrafts[doubt.id] || '').trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-cp-primary disabled:opacity-45 whitespace-nowrap"
                    >
                      <Send size={13} aria-hidden="true" />
                      Reply
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Right Column: Topic Confusion Heatmap + Class FAQ */}
        <div className="lg:col-span-5 space-y-5">
          <div className="cp-card p-5 space-y-3">
            <h2 className="text-base font-bold text-cp-ink">Topic Confusion Heatmap</h2>
            <p className="text-xs text-cp-muted">
              Topics with the highest concentration of open student questions.
            </p>
            <div className="space-y-2.5 pt-1">
              {heatmap.map((h) => {
                const ratio = Math.min(100, Math.round((h.total / Math.max(1, state.doubts.length)) * 100 * 2.5));
                return (
                  <button
                    key={`${h.subjectId}-${h.topic}`}
                    type="button"
                    onClick={() => setSubjectFilter(h.subjectId)}
                    className="w-full text-left p-3 rounded-xl bg-cp-surface border border-cp-line hover:border-cp-ink/30 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cp-ink">
                        {h.topic} · <span className="font-normal text-cp-muted">{h.subject}</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold text-cp-ink">
                        {h.open} open / {h.total}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-cp-bg overflow-hidden">
                      <div
                        style={{ width: `${ratio}%` }}
                        className="h-full rounded-full bg-amber-600 dark:bg-amber-400"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cp-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-cp-ink">Verified Class FAQ</h2>
              <span className="text-xs font-mono text-cp-muted">{state.faq.length} items</span>
            </div>
            <div className="divide-y divide-cp-line">
              {state.faq.map((f) => (
                <div key={f.id} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-cp-muted">
                    <span>
                      {f.subject} · {f.topic}
                    </span>
                    <button
                      type="button"
                      onClick={() => upvoteFaq(f.id)}
                      className="inline-flex items-center gap-1 font-mono tabular-nums text-cp-ink hover:text-cp-primary"
                    >
                      <ThumbsUp size={12} aria-hidden="true" />
                      {f.helpful}
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-cp-ink">{f.q}</p>
                  <p className="text-xs text-cp-muted leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
