import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Compass,
  Cpu,
  GraduationCap,
  Layers,
  Presentation,
  RotateCcw,
  Send,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import { useClassPulse } from '../context/ClassPulseContext';

export type GeminiRouteMode =
  | 'auto'
  | 'gemini-4-carbon'
  | 'gemini-4-neon'
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite';

export type ChatPersonaId = 'tutor' | 'copilot' | 'campus' | 'advisor';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  routingReason?: string;
  createdAt: string;
}

const PERSONAS: Array<{
  id: ChatPersonaId;
  label: string;
  tagline: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
  starters: string[];
}> = [
  {
    id: 'tutor',
    label: 'Academic Tutor',
    tagline: 'Step-by-step STEM & CS guidance',
    Icon: GraduationCap,
    starters: [
      'Explain why matrix multiplication AB differs from BA with a 2×3 and 3×2 example.',
      'Give me a 3-step interactive quiz on Binary Search time complexity.',
      'What are the key takeaways from Kinematics projectile motion?',
    ],
  },
  {
    id: 'copilot',
    label: 'Faculty Co-Pilot',
    tagline: 'Polls, pacing & confusion analysis',
    Icon: Presentation,
    starters: [
      'Analyze our current Class 10A live pace score and open doubts — what should we reteach?',
      'Design a 4-option interactive exit-ticket poll on Matrix Multiplication.',
      'Create a differentiated 15-minute lab activity for students struggling with recursion.',
    ],
  },
  {
    id: 'campus',
    label: 'Campus & 3D Guide',
    tagline: '8-floor building & lab directory',
    Icon: Compass,
    starters: [
      'List all 8 levels of the Bosscoder School of Technology building and what each floor holds.',
      'Where are the Physics, Chemistry, and Computer labs located?',
      'What is currently under construction on the 4th and 5th floors?',
    ],
  },
  {
    id: 'advisor',
    label: 'Progress Advisor',
    tagline: 'Study habits, notices & attendance',
    Icon: Layers,
    starters: [
      'Summarize the latest Class 10A notices and upcoming priorities.',
      'Build a weekly 45-minute daily study schedule to lift Mathematics above 85%.',
      'How can a student keep their learning streak consistent this week?',
    ],
  },
];

const MODEL_MODES: Array<{
  id: GeminiRouteMode;
  label: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'auto',
    label: 'Smart Auto-Route',
    badge: 'Adaptive',
    desc: 'Selects Carbon, Neon, Hydrogen, or Flash-Lite per task',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    badge: 'Deep Reasoning',
    desc: 'Proofs, debugging, architecture & diagnostics',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    badge: 'Complex Interactive',
    desc: 'Socratic labs, multi-part plans & walkthroughs',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    badge: 'General Tasks',
    desc: 'Balanced summaries, explanations & guidance',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite',
    badge: 'Fast & Light',
    desc: 'Instant definitions, quick room lookups & recaps',
  },
];

function defaultPersonaForRole(role: string): ChatPersonaId {
  if (role === 'teacher' || role === 'admin') return 'copilot';
  if (role === 'parent') return 'advisor';
  return 'tutor';
}

function formatMessageTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function GeminiChatView() {
  const { currentUser, state } = useClassPulse();
  const [persona, setPersona] = useState<ChatPersonaId>(() => defaultPersonaForRole(currentUser.role));
  const [mode, setMode] = useState<GeminiRouteMode>('auto');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const activePersona = useMemo(
    () => PERSONAS.find((p) => p.id === persona) ?? PERSONAS[0],
    [persona]
  );

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const historySnapshot = messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot,
          mode,
          persona,
          userRole: currentUser.role,
          userName: currentUser.name,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed with status ${res.status}`);
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply,
        modelUsed: data.modelUsed,
        routingReason: data.routingReason,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(input);
  };

  const handleClearChat = () => {
    setMessages([]);
    setErrorMsg(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-cp-primary">
            Bosscoder School of Technology · Multi-Turn Assistant
          </p>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cp-ink mt-1">
            Campus &amp; Academic AI Studio
          </h1>
          <p className="text-sm text-cp-muted mt-1">
            Role-aware conversation history synced with Class 10A live metrics and the 8-floor campus directory.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleClearChat}
            disabled={messages.length === 0 && !errorMsg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-surface hover:bg-cp-raised disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <RotateCcw size={14} aria-hidden="true" />
            New Conversation
          </button>
        </div>
      </div>

      {/* Main Split Shell: Role/Model Controls + Scrollable Multi-Turn Thread */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left Configuration Column */}
        <div className="lg:col-span-4 space-y-4">
          {/* Role Persona Selector */}
          <div className="cp-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-cp-muted">
                Assistant Persona
              </span>
              <span className="text-[11px] font-mono text-cp-primary">
                {messages.length} turns
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {PERSONAS.map((p) => {
                const Icon = p.Icon;
                const active = persona === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPersona(p.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-cp-line bg-cp-raised ring-1 ring-current text-cp-primary'
                        : 'border-cp-line bg-cp-surface hover:bg-cp-raised text-cp-ink'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon
                        size={16}
                        className={active ? 'text-cp-primary shrink-0' : 'text-cp-muted shrink-0'}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-cp-ink truncate">{p.label}</div>
                        <div className="text-[11px] text-cp-muted truncate">{p.tagline}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Model Routing Selector */}
          <div className="cp-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Cpu size={14} className="text-cp-primary" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-wider text-cp-muted">
                Model Routing
              </span>
            </div>

            <div className="space-y-1.5">
              {MODEL_MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`w-full px-3 py-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-cp-primary border-transparent'
                        : 'border-cp-line bg-cp-surface hover:bg-cp-raised text-cp-ink'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{m.label}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          active ? 'bg-black/15' : 'bg-cp-raised text-cp-muted border border-cp-line'
                        }`}
                      >
                        {m.badge}
                      </span>
                    </div>
                    <p className={`text-[11px] mt-0.5 ${active ? 'opacity-90' : 'text-cp-muted'}`}>
                      {m.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Scrollable Multi-Turn Conversation Thread */}
        <div className="lg:col-span-8 cp-card flex flex-col h-[640px] max-h-[75dvh] overflow-hidden">
          {/* Thread Header */}
          <div className="px-5 py-3.5 border-b border-cp-line bg-cp-raised flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg cp-accent-bar grid place-items-center shrink-0">
                <Sparkles size={16} aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm font-bold text-cp-ink">{activePersona.label}</div>
                <div className="text-[11px] text-cp-muted">
                  Context: {state?.liveSession.topic ?? 'Class 10A'} · Pace {state?.liveSession.paceScore ?? 0}%
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-cp-muted">
              <Zap size={12} className="text-cp-primary" aria-hidden="true" />
              <span>{MODEL_MODES.find((m) => m.id === mode)?.label}</span>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-5 py-6">
                <div className="space-y-1.5">
                  <div className="h-11 w-11 mx-auto rounded-2xl cp-accent-bar grid place-items-center">
                    <Bot size={22} aria-hidden="true" />
                  </div>
                  <h2 className="text-base font-bold text-cp-ink">
                    Start a multi-turn session with {activePersona.label}
                  </h2>
                  <p className="text-xs text-cp-muted">
                    Ask follow-up questions freely — full conversation history is preserved across turns.
                  </p>
                </div>

                <div className="w-full space-y-2 text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-cp-muted text-center">
                    Suggested Prompts
                  </p>
                  {activePersona.starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full p-3 rounded-xl border border-cp-line bg-cp-raised hover:border-cp-ink/30 text-xs font-medium text-cp-ink text-left transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="h-8 w-8 rounded-lg cp-accent-bar grid place-items-center shrink-0 mt-0.5">
                        <Bot size={16} aria-hidden="true" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-1.5 ${
                        isUser
                          ? 'bg-cp-primary'
                          : 'bg-cp-raised border border-cp-line text-cp-ink'
                      }`}
                    >
                      <div className="whitespace-pre-wrap break-words leading-relaxed">
                        {msg.text}
                      </div>

                      <div
                        className={`flex flex-wrap items-center gap-2 text-[10px] font-mono ${
                          isUser ? 'opacity-80 justify-end' : 'text-cp-muted'
                        }`}
                      >
                        <span>{formatMessageTime(msg.createdAt)}</span>
                        {msg.modelUsed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-cp-primary">{msg.modelUsed}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {isUser && (
                      <div className="h-8 w-8 rounded-lg bg-cp-raised border border-cp-line grid place-items-center shrink-0 mt-0.5 text-cp-ink">
                        <User size={15} aria-hidden="true" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex gap-3 justify-start">
                <div className="h-8 w-8 rounded-lg cp-accent-bar grid place-items-center shrink-0">
                  <Bot size={16} aria-hidden="true" />
                </div>
                <div className="rounded-2xl px-4 py-3 bg-cp-raised border border-cp-line text-xs text-cp-muted">
                  Thinking with {MODEL_MODES.find((m) => m.id === mode)?.label}...
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold">Unable to complete response</p>
                  <p className="mt-0.5 break-words">{errorMsg}</p>
                </div>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Message Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3.5 border-t border-cp-line bg-cp-raised flex items-end gap-2.5 shrink-0"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              placeholder={`Ask ${activePersona.label}... (Enter to send, Shift+Enter for new line)`}
              className="flex-1 resize-none px-3.5 py-2.5 text-sm rounded-xl border border-cp-line bg-cp-surface text-cp-ink focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-bold rounded-xl bg-cp-primary hover:opacity-95 disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Send size={14} aria-hidden="true" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
