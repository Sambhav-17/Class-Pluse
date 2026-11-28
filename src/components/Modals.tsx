import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Box,
  Clock,
  CornerDownLeft,
  HelpCircle,
  Keyboard,
  Moon,
  Search,
  User,
} from 'lucide-react';
import { useClassPulse, type NavSection } from '../context/ClassPulseContext';
import { Dialog } from './ui';




/* ------------------------------------------------------------------ */
/* Command palette                                                     */
/* ------------------------------------------------------------------ */

type PaletteGroup = 'Recent' | 'Actions' | 'Spaces' | 'Notices' | 'Doubts' | 'Students';

interface PaletteItem {
  id: string;
  label: string;
  sub: string;
  group: PaletteGroup;
  section?: NavSection;
  action?: () => void;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}

const RECENT_KEY = 'cp_recent_search';

function loadRecent(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecent(id: string) {
  try {
    const next = [id, ...loadRecent().filter((x) => x !== id)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable: recents are a convenience only
  }
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-cp-primary/20 text-cp-ink rounded-sm px-px">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export function CommandSearchModal({
  open,
  onClose,
  onOpen3DCampus,
  onOpenXRay,
  onOpenShortcuts,
  allowedSections,
}: {
  open: boolean;
  onClose: () => void;
  onOpen3DCampus?: () => void;
  onOpenXRay?: () => void;
  onOpenShortcuts?: () => void;
  allowedSections?: NavSection[];
}) {
  const { state, setActiveSection, toggleTheme, theme, switchRole, currentUser } = useClassPulse();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setRecentIds(loadRecent());
    } else {
      setQuery('');
      setActiveIdx(0);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    if (!state) return [];
    const canSee = (s: NavSection) => !allowedSections || allowedSections.includes(s);
    const spaces = ([
      { id: 'xray', label: '3D College X-Ray Model (8 Levels)', sub: 'Ghosted, Dollhouse & Cutout views', group: 'Spaces', action: onOpenXRay, Icon: Box },
      { id: '3d', label: '3D Campus & School Corridor', sub: 'Interactive 3D walk-in campus', group: 'Spaces', action: onOpen3DCampus, Icon: Box },
      { id: 's:assistant', label: 'Gemini AI Academic & Campus Chat', sub: 'Tutor, co-pilot & 3D guide', group: 'Spaces', section: 'assistant', Icon: ArrowRight },
      { id: 's:dashboard', label: 'Dashboard Overview', sub: 'Workspace home', group: 'Spaces', section: 'dashboard', Icon: ArrowRight },
      { id: 's:pulse', label: 'Live Pulse & Polls', sub: 'Real-time student understanding', group: 'Spaces', section: 'pulse', Icon: ArrowRight },
      { id: 's:doubts', label: 'Doubt Lab & FAQ', sub: 'Questions & confusion heatmap', group: 'Spaces', section: 'doubts', Icon: ArrowRight },
      { id: 's:achievements', label: 'Achievements & Milestones', sub: 'Badges, streak & 84-day grid', group: 'Spaces', section: 'achievements', Icon: ArrowRight },
      { id: 's:notices', label: 'Notice Board & Circulars', sub: 'Official school & class notices', group: 'Spaces', section: 'notices', Icon: ArrowRight },
      { id: 's:students', label: `Students Roster (${state.className})`, sub: `${state.students.length} students · progress & flags`, group: 'Spaces', section: 'students', Icon: ArrowRight },
      { id: 's:attendance', label: 'Attendance Roll Call', sub: 'Present, late & absent tracking', group: 'Spaces', section: 'attendance', Icon: ArrowRight },
      { id: 's:assignments', label: 'Assignments & Grading', sub: 'Worksheets & feedback', group: 'Spaces', section: 'assignments', Icon: ArrowRight },
      { id: 's:library', label: 'Library & Lecture Notes', sub: 'Concept guides', group: 'Spaces', section: 'library', Icon: ArrowRight },
      { id: 's:arcade', label: 'Learning Arcade', sub: 'Daily challenge & mini-games', group: 'Spaces', section: 'arcade', Icon: ArrowRight },
      { id: 's:meetings', label: 'Meetings & Live Classes', sub: 'Schedule & PTM rooms', group: 'Spaces', section: 'meetings', Icon: ArrowRight },
      { id: 's:campus', label: 'Campus Rooms Directory', sub: 'All ClassPulse spaces', group: 'Spaces', section: 'campus', Icon: ArrowRight },
    ] as PaletteItem[]).filter((i) => !i.section || canSee(i.section));

    const actions: PaletteItem[] = [
      {
        id: 'a:theme',
        label: theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode',
        sub: 'Appearance',
        group: 'Actions',
        action: toggleTheme,
        Icon: Moon,
      },
      { id: 'a:shortcuts', label: 'Keyboard shortcuts', sub: 'Press ?', group: 'Actions', action: onOpenShortcuts, Icon: Keyboard },
      ...(['teacher', 'student', 'parent', 'admin'] as const)
        .filter((r) => r !== currentUser.role)
        .map<PaletteItem>((r) => ({
          id: `a:role:${r}`,
          label: `Preview as ${r}`,
          sub: 'Switch role',
          group: 'Actions',
          action: () => switchRole(r),
          Icon: User,
        })),
    ];

    const notices: PaletteItem[] = canSee('notices')
      ? state.notices.map((n) => ({ id: `n:${n.id}`, label: n.title, sub: `Notice · ${n.category}`, group: 'Notices' as const, section: 'notices' as const, Icon: Bell }))
      : [];
    const doubts: PaletteItem[] = canSee('doubts')
      ? state.doubts.map((d) => ({ id: `d:${d.id}`, label: d.title, sub: `${d.subject} · ${d.topic}`, group: 'Doubts' as const, section: 'doubts' as const, Icon: HelpCircle }))
      : [];
    const students: PaletteItem[] = canSee('students')
      ? state.students.map((s) => ({ id: `st:${s.id}`, label: s.name, sub: `${s.roll} · ${s.average}% avg`, group: 'Students' as const, section: 'students' as const, Icon: User }))
      : [];

    return [...spaces, ...actions, ...notices, ...doubts, ...students];
  }, [state, theme, currentUser.role, allowedSections, onOpen3DCampus, onOpenXRay, onOpenShortcuts, toggleTheme, switchRole]);

  const results = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const byId = new Map(allItems.map((i) => [i.id, i]));
      const recent = recentIds
        .map((id) => byId.get(id))
        .filter((i): i is PaletteItem => Boolean(i))
        .map((i) => ({ ...i, group: 'Recent' as const, Icon: Clock }));
      const recentSet = new Set(recent.map((r) => r.id));
      const defaults = allItems.filter((i) => (i.group === 'Spaces' || i.group === 'Actions') && !recentSet.has(i.id));
      return [...recent, ...defaults].slice(0, 14);
    }
    // Rank: label prefix > label contains > sub contains
    return allItems
      .map((i) => {
        const label = i.label.toLowerCase();
        const sub = i.sub.toLowerCase();
        const score = label.startsWith(q) ? 3 : label.includes(q) ? 2 : sub.includes(q) ? 1 : 0;
        return { i, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map((x) => x.i);
  }, [allItems, query, recentIds]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);

  const run = (item: PaletteItem) => {
    saveRecent(item.id);
    onClose();
    // Defer so the dialog unmounts (and returns focus) before navigating.
    requestAnimationFrame(() => {
      if (item.action) item.action();
      else if (item.section) setActiveSection(item.section);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = results[activeIdx];
      if (item) run(item);
    }
  };

  const activeId = results[activeIdx] ? `cmd-opt-${activeIdx}` : undefined;
  let lastGroup: PaletteGroup | null = null;

  return (
    <Dialog open={open} onClose={onClose} title="Quick search" position="top" className="max-w-xl overflow-hidden" showClose={false}>
      <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-cp-line">
        <Search size={17} className="text-cp-muted shrink-0" aria-hidden="true" />
        <input
          type="text"
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-listbox"
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          aria-label="Search rooms, notices, doubts, students and actions"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search rooms, notices, students, actions…"
          className="flex-1 bg-transparent text-[15px] text-cp-ink outline-none border-0 shadow-none focus-visible:shadow-none"
          style={{ boxShadow: 'none' }}
        />
        <button type="button" onClick={onClose} className="cp-kbd hover:text-cp-ink" aria-label="Close search">
          Esc
        </button>
      </div>

      <div ref={listRef} id="cmd-listbox" role="listbox" aria-label="Results" className="max-h-[min(60dvh,420px)] overflow-y-auto p-2">
        {results.length === 0 ? (
          <div className="py-10 text-center">
            <Search size={20} className="mx-auto text-cp-muted mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-cp-ink">No results for “{query}”</p>
            <p className="text-xs text-cp-muted mt-1">Try a student name, a topic, or a room like “library”.</p>
          </div>
        ) : (
          results.map((item, idx) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.Icon;
            const active = idx === activeIdx;
            return (
              <React.Fragment key={`${item.group}-${item.id}`}>
                {header && (
                  <div role="presentation" className="px-3 pt-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-cp-muted">
                    {header}
                  </div>
                )}
                <div
                  id={`cmd-opt-${idx}`}
                  role="option"
                  aria-selected={active}
                  data-idx={idx}
                  onMouseMove={() => setActiveIdx(idx)}
                  onClick={() => run(item)}
                  className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center gap-3 cursor-pointer ${
                    active ? 'bg-cp-primary/10' : ''
                  }`}
                >
                  <span
                    className={`h-8 w-8 rounded-lg grid place-items-center shrink-0 border ${
                      active ? 'border-cp-primary/30 text-cp-primary bg-cp-surface' : 'border-cp-line text-cp-muted bg-cp-raised'
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-cp-ink truncate">
                      <Highlight text={item.label} query={query.trim()} />
                    </span>
                    <span className="block text-xs text-cp-muted truncate">{item.sub}</span>
                  </span>
                  {active && <CornerDownLeft size={14} className="text-cp-muted shrink-0" aria-hidden="true" />}
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>

      <div className="hidden sm:flex items-center gap-4 px-4 py-2.5 border-t border-cp-line text-[11px] text-cp-muted bg-cp-raised">
        <span className="inline-flex items-center gap-1.5">
          <span className="cp-kbd">↑</span>
          <span className="cp-kbd">↓</span> navigate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="cp-kbd">↵</span> open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="cp-kbd">esc</span> close
        </span>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Keyboard shortcuts sheet                                            */
/* ------------------------------------------------------------------ */

export function ShortcutsModal({
  open,
  onClose,
  navLabels,
}: {
  open: boolean;
  onClose: () => void;
  navLabels: string[];
}) {
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const mod = isMac ? '⌘' : 'Ctrl';
  const rows: Array<{ keys: string[]; label: string }> = [
    { keys: [mod, 'K'], label: 'Open quick search' },
    { keys: ['/'], label: 'Open quick search' },
    { keys: ['?'], label: 'Show this shortcuts sheet' },
    { keys: ['T'], label: 'Toggle light / dark theme' },
    { keys: ['['], label: 'Collapse / expand sidebar' },
    { keys: ['Esc'], label: 'Close dialogs and menus' },
  ];

  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts" className="max-w-lg">
      <div className="p-6 space-y-5">
        <div className="flex items-center gap-3 pr-8">
          <span className="h-10 w-10 rounded-xl bg-cp-primary/10 text-cp-primary grid place-items-center">
            <Keyboard size={19} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-cp-ink">Keyboard shortcuts</h2>
            <p className="text-xs text-cp-muted">Move around the workspace without the mouse.</p>
          </div>
        </div>

        <dl className="divide-y divide-cp-line border border-cp-line rounded-xl overflow-hidden">
          {rows.map((r) => (
            <div key={r.label + r.keys.join()} className="flex items-center justify-between gap-4 px-4 py-2.5 bg-cp-surface">
              <dt className="text-sm text-cp-ink">{r.label}</dt>
              <dd className="flex items-center gap-1 shrink-0">
                {r.keys.map((k) => (
                  <kbd key={k} className="cp-kbd">
                    {k}
                  </kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-cp-muted mb-2">Jump to section</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {navLabels.slice(0, 9).map((label, i) => (
              <div key={label} className="flex items-center gap-2.5 text-sm text-cp-ink px-3 py-1.5 rounded-lg bg-cp-raised border border-cp-line">
                <kbd className="cp-kbd">{i + 1}</kbd>
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
