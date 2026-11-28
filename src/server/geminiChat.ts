import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import type { ClassroomState, UserRole } from '../types';

export type GeminiRouteMode =
  | 'auto'
  | 'gemini-4-carbon'
  | 'gemini-4-neon'
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite';

type ChatModelId = Exclude<GeminiRouteMode, 'auto'>;

export type ChatPersonaId = 'tutor' | 'copilot' | 'campus' | 'advisor';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface ChatRequestInput {
  message: string;
  history: ChatTurnInput[];
  mode: GeminiRouteMode;
  persona: ChatPersonaId;
  userRole: UserRole;
  userName: string;
  state: ClassroomState;
}

export interface ChatResponsePayload {
  reply: string;
  modelUsed: 'gemini-4-carbon' | 'gemini-4-neon' | 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  routingReason: string;
  persona: ChatPersonaId;
}

const VALID_MODELS = [
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

type ValidModelId = (typeof VALID_MODELS)[number];

const CAMPUS_ARCHITECTURE_FACTS = `
Bosscoder School of Technology — 8-Level Academic Building Directory:
- Basement (B1): Main student/staff parking area with entry ramp and an indoor Table Tennis court (2 tournament tables).
- Ground Floor (GF): Main Reception & Visitor Lounge plus 5 furnished classrooms (G-01 to G-05).
- 1st Floor (1F): 4 classrooms (101–104) and 3 specialized labs (Chemistry Wet Lab, Physics & Optics Lab, Computer Lab with server rack).
- 2nd Floor (2F): Faculty Staff Room with conference table/lockers and a big 6-aisle Library with study tables.
- 3rd Floor (3F): Grand Seminar Hall with a raised stage, wide presentation screen, and 5-tier auditorium seating.
- 4th Floor (4F): Currently under construction (brick walls, scaffolding, exposed column rebar, brick/cement pallets).
- 5th Floor (5F): Currently under construction (steelwork formwork, safety barriers, active jib crane, warning beacons).
- 6th Floor (6F): Big student dining Mess (8 table rows) and Canteen counter/kitchen with rooftop solar array.
`.trim();

function selectModelAndReason(
  mode: GeminiRouteMode,
  message: string,
  historyLen: number
): { model: ValidModelId; reason: string } {
  if (mode !== 'auto' && VALID_MODELS.includes(mode)) {
    const manualReasons: Record<ValidModelId, string> = {
      'gemini-4-carbon': 'Deep reasoning mode selected',
      'gemini-4-neon': 'Complex interactive mode selected',
      'gemini-4-hydrogen': 'General assistant mode selected',
      'gemini-3.1-flash-lite': 'Fast lightweight mode selected',
    };
    return { model: mode, reason: manualReasons[mode] };
  }

  const lower = message.toLowerCase();
  const isDeepReasoning =
    /\b(prove|proof|derive|derivation|diagnose|debug|complexity|big-o|analyze|architecture|matrix|matrices|eigen|calculus|theorem|why does|compare .* and .*|root cause)\b/i.test(
      lower
    ) || message.length > 260;

  if (isDeepReasoning) {
    return {
      model: 'gemini-4-carbon',
      reason: 'Auto-routed to Gemini 4 Carbon for deep multi-step reasoning',
    };
  }

  const isComplexInteractive =
    /\b(plan|lesson|quiz|practice|walkthrough|interactive|socratic|rubric|create|design|step-by-step|simulate|roleplay|workshop|poll)\b/i.test(
      lower
    ) || historyLen >= 6;

  if (isComplexInteractive) {
    return {
      model: 'gemini-4-neon',
      reason: 'Auto-routed to Gemini 4 Neon for complex interactive guidance',
    };
  }

  const isQuickLite =
    message.length < 72 &&
    /\b(what is|define|when|where|floor|room|list|quick|summary|tldr|formula|meaning|status|pace|notice)\b/i.test(
      lower
    );

  if (isQuickLite) {
    return {
      model: 'gemini-3.1-flash-lite',
      reason: 'Auto-routed to Gemini 3.1 Flash-Lite for fast response',
    };
  }

  return {
    model: 'gemini-4-hydrogen',
    reason: 'Auto-routed to Gemini 4 Hydrogen for balanced general assistance',
  };
}

function buildSystemInstruction(input: ChatRequestInput): string {
  const { persona, userRole, userName, state } = input;
  const openDoubts = state.doubts.filter((d) => d.status !== 'answered');
  const latestNotice = state.notices[0];
  const avgAttendance = Math.round(
    state.students.reduce((acc, s) => acc + s.attendance, 0) / Math.max(1, state.students.length)
  );
  const avgScore = Math.round(
    state.students.reduce((acc, s) => acc + s.average, 0) / Math.max(1, state.students.length)
  );

  const liveSnapshot = [
    `Institution: Bosscoder School of Technology (${state.className})`,
    `Signed-in user: ${userName} (role: ${userRole})`,
    `Active Live Session: "${state.liveSession.title}" · Topic: ${state.liveSession.topic} · Comprehension Index: ${state.liveSession.paceScore}%`,
    `Class Metrics: ${state.students.length} students · ${avgAttendance}% avg attendance · ${avgScore}% avg score · ${openDoubts.length} open doubts`,
    latestNotice ? `Latest Notice: "${latestNotice.title}" (${latestNotice.category})` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const personaDirectives: Record<ChatPersonaId, string> = {
    tutor:
      'You are the Bosscoder Academic Tutor. Help students understand Mathematics, Physics, Chemistry, Computer Science, and English clearly. Use crisp step-by-step explanations, worked examples, and Socratic check-in questions instead of bare answers.',
    copilot:
      'You are the Bosscoder Faculty Co-Pilot. Assist teachers and administrators with live lesson pacing, crafting instant MCQ check-in polls, diagnosing topic confusion from Doubt Lab trends, and designing differentiated worksheets.',
    campus:
      'You are the Bosscoder Campus & 3D Explorer Guide. Help visitors, students, and parents navigate the Bosscoder School of Technology 3D Campus, Corridor rooms, and the 8-level X-Ray building floors accurately.',
    advisor:
      'You are the Bosscoder Academic Progress Advisor. Provide constructive, clear summaries of attendance, subject strengths, study routines, upcoming notices, and actionable parent-student study habits.',
  };

  return `${personaDirectives[persona]}

Keep responses clear, structured, well-formatted with concise bullet points or numbered steps when helpful, and tailored to the user's question and prior conversation turns.

LIVE WORKSPACE CONTEXT:
${liveSnapshot}

${CAMPUS_ARCHITECTURE_FACTS}`;
}

export async function runBosscoderGeminiChat(input: ChatRequestInput): Promise<ChatResponsePayload> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { status?: number }).status = 500;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const cleanHistory: Content[] = input.history
    .filter(
      (turn): turn is ChatTurnInput =>
        (turn.role === 'user' || turn.role === 'model') &&
        typeof turn.text === 'string' &&
        turn.text.trim().length > 0
    )
    .slice(-24)
    .map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text.trim().slice(0, 4000) }],
    }));

  const picked = selectModelAndReason(input.mode, input.message, cleanHistory.length);
  const systemInstruction = buildSystemInstruction(input);

  // Some keys (for example the free tier) have no quota for the larger models.
  // When a model is rate-limited or unavailable, fall back to the next lighter one.
  const fallbackOrder: ChatModelId[] = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  const candidates: ChatModelId[] = [picked.model, ...fallbackOrder.filter((m) => m !== picked.model)];

  let model: ChatModelId = picked.model;
  let reason = picked.reason;
  let replyText = '';
  let lastError: unknown;

  for (const candidate of candidates) {
    const thinkingConfig =
      candidate === 'gemini-4-carbon' || candidate === 'gemini-4-neon'
        ? { thinkingLevel: ThinkingLevel.HIGH }
        : candidate === 'gemini-4-hydrogen'
          ? { thinkingLevel: ThinkingLevel.MEDIUM }
          : undefined;

    try {
      const chat = ai.chats.create({
        model: candidate,
        history: cleanHistory,
        config: {
          systemInstruction,
          ...(thinkingConfig ? { thinkingConfig } : {}),
        },
      });
      const response = await chat.sendMessage({ message: input.message.trim() });
      replyText = (response.text ?? '').trim();
      if (candidate !== picked.model) {
        reason = `${picked.reason} (fell back to ${candidate}: ${picked.model} is unavailable for this API key)`;
      }
      model = candidate;
      lastError = undefined;
      break;
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status !== 429 && status !== 404 && status !== 403) break;
    }
  }

  if (lastError) {
    const status = (lastError as { status?: number })?.status;
    const err = new Error(
      status === 429
        ? 'The AI is over its usage limit right now. Please try again in a little while.'
        : 'The AI service could not answer right now. Please try again.'
    );
    (err as Error & { status?: number }).status = typeof status === 'number' ? status : 502;
    throw err;
  }

  if (!replyText) {
    const err = new Error('Gemini returned an empty response. Please rephrase and try again.');
    (err as Error & { status?: number }).status = 502;
    throw err;
  }

  return {
    reply: replyText,
    modelUsed: model,
    routingReason: reason,
    persona: input.persona,
  };
}
