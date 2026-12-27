import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
// @ts-ignore -- mammoth ships its own types; this keeps the build safe either way
import mammoth from 'mammoth';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// ---------------------------------------------------------------- what we ask the AI to do
const RULES = `The paper includes the answers, either printed beside each question or in an answer key or marking scheme.

Rules:
- Include every question, in the order they appear.
- kind "mcq": a multiple choice question. Give the options with their labels (A, B, C, D) and set "correct" to the label of the right option, using the answer key.
- kind "short": a fill-in-the-blank or one-word or number answer. Put every acceptable answer in "accepted".
- kind "theory": an essay, explain, describe, solve-in-full or structured question. Put the marking guide or model answer in "model_answer" if the paper gives one.
- Copy question text exactly. Do not include headings, instructions or section titles as questions.
- Write maths in plain text: use ^ for powers, / for fractions and sqrt() for roots.
- Use the marks printed in the paper when they are given. If they are not given, leave "marks" out.
- Never invent an answer. If the answer is missing or unclear, leave "correct" or "accepted" empty and say so in "note".`;

const ANTHROPIC_TOOL = {
  name: 'save_questions',
  description: 'Save every question found in the exam paper together with its answer.',
  input_schema: {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['mcq', 'short', 'theory'] },
            text: { type: 'string' },
            options: {
              type: 'array',
              items: {
                type: 'object',
                properties: { label: { type: 'string' }, text: { type: 'string' } },
                required: ['label', 'text'],
              },
            },
            correct: { type: 'string' },
            accepted: { type: 'array', items: { type: 'string' } },
            model_answer: { type: 'string' },
            marks: { type: 'number' },
            note: { type: 'string' },
          },
          required: ['kind', 'text'],
        },
      },
    },
    required: ['questions'],
  },
};

const GEMINI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: ['mcq', 'short', 'theory'] },
          text: { type: 'STRING' },
          options: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { label: { type: 'STRING' }, text: { type: 'STRING' } },
              required: ['label', 'text'],
            },
          },
          correct: { type: 'STRING' },
          accepted: { type: 'ARRAY', items: { type: 'STRING' } },
          model_answer: { type: 'STRING' },
          marks: { type: 'NUMBER' },
          note: { type: 'STRING' },
        },
        required: ['kind', 'text'],
      },
    },
  },
  required: ['questions'],
};

type AiResult = { ok: true; questions: any[] } | { ok: false; error: string; status: number };

// ---------------------------------------------------------------- Gemini (free tier available)
async function pickGeminiModel(apiKey: string): Promise<string | null> {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': apiKey },
    });
    const j: any = await r.json();
    const version = (n: string) => {
      const m = n.match(/(\d+(?:\.\d+)?)/);
      return m ? parseFloat(m[1]) : 0;
    };
    const names: string[] = (j.models || [])
      .filter((m: any) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m: any) => String(m.name || '').replace(/^models\//, ''))
      .filter(
        (n: string) =>
          /flash/i.test(n) && !/(lite|image|live|tts|audio|embed|thinking|exp|vision|robotics|computer)/i.test(n)
      )
      .sort((a: string, b: string) => {
        const pa = /preview/i.test(a) ? 0 : 1;
        const pb = /preview/i.test(b) ? 0 : 1;
        return pb - pa || version(b) - version(a);
      });
    return names[0] || null;
  } catch {
    return null;
  }
}

async function readWithGemini(apiKey: string, pdfBase64: string | null, paperText: string | null): Promise<AiResult> {
  const model = await pickGeminiModel(apiKey);
  if (!model) {
    return {
      ok: false,
      status: 500,
      error: 'No Gemini model could be chosen. Check the key, or set GEMINI_MODEL in Vercel to a model name from Google AI Studio.',
    };
  }
  const instruction = `You are turning a school exam paper into a computer-based test. Return a JSON object with a "questions" array.\n${RULES}`;
  const parts: any[] = [];
  if (pdfBase64) parts.push({ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } });
  parts.push({ text: paperText ? `Here is the exam paper:\n\n${paperText}\n\n${instruction}` : instruction });

  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: GEMINI_SCHEMA,
          temperature: 0,
          maxOutputTokens: 30000,
        },
      }),
    });
  } catch {
    return { ok: false, status: 502, error: 'Could not reach the AI service. Try again in a moment.' };
  }

  const j: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = String(j?.error?.message || `status ${res.status}`).slice(0, 300);
    return { ok: false, status: 502, error: `Gemini refused the request (model ${model}): ${m}` };
  }
  if (j?.promptFeedback?.blockReason) {
    return { ok: false, status: 422, error: 'Gemini declined to read this file.' };
  }
  const cand = j?.candidates?.[0];
  if (cand?.finishReason === 'MAX_TOKENS') {
    return { ok: false, status: 400, error: 'This paper is too long to convert in one go. Split it into two files and try each.' };
  }
  const text = (cand?.content?.parts || []).map((p: any) => p?.text || '').join('').trim();
  try {
    const data = JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''));
    const list = Array.isArray(data) ? data : data?.questions;
    return { ok: true, questions: Array.isArray(list) ? list : [] };
  } catch {
    return { ok: false, status: 502, error: 'The AI answered in a form that could not be read. Try again.' };
  }
}

// ---------------------------------------------------------------- Claude (paid)
async function readWithAnthropic(apiKey: string, pdfBase64: string | null, paperText: string | null): Promise<AiResult> {
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6';
  const instruction = `You are turning a school exam paper into a computer-based test. Call save_questions once.\n${RULES}`;
  const content: any[] = [];
  if (pdfBase64) {
    content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 } });
    content.push({ type: 'text', text: instruction });
  } else {
    content.push({ type: 'text', text: `Here is the exam paper:\n\n${paperText}\n\n${instruction}` });
  }

  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        max_tokens: 20000,
        tools: [ANTHROPIC_TOOL],
        tool_choice: { type: 'tool', name: 'save_questions' },
        messages: [{ role: 'user', content }],
      }),
    });
  } catch {
    return { ok: false, status: 502, error: 'Could not reach the AI service. Try again in a moment.' };
  }
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = String(j?.error?.message || `status ${res.status}`).slice(0, 300);
    return { ok: false, status: 502, error: `Claude refused the request: ${m}` };
  }
  if (j.stop_reason === 'max_tokens') {
    return { ok: false, status: 400, error: 'This paper is too long to convert in one go. Split it into two files and try each.' };
  }
  const block = (j.content || []).find((b: any) => b.type === 'tool_use');
  return { ok: true, questions: Array.isArray(block?.input?.questions) ? block.input.questions : [] };
}

// ---------------------------------------------------------------- tidy up what the AI returned
type Opt = { label: string; text: string };
type Clean = {
  kind: 'mcq' | 'short' | 'theory';
  text: string;
  options: Opt[] | null;
  correct: string;
  accepted: string[];
  model_answer: string | null;
  marks: number;
  note: string | null;
};

function clean(raw: any[]): Clean[] {
  const out: Clean[] = [];
  for (const r of raw) {
    const text = String(r?.text ?? '').trim();
    if (!text) continue;
    let kind: Clean['kind'] = ['mcq', 'short', 'theory'].includes(r?.kind) ? r.kind : 'theory';
    const notes: string[] = [];
    if (r?.note) notes.push(String(r.note).trim());

    let options: Opt[] | null = null;
    let correct = '';
    if (kind === 'mcq') {
      options = (Array.isArray(r.options) ? r.options : [])
        .map((o: any) => ({
          label: String(o?.label ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
          text: String(o?.text ?? '').trim(),
        }))
        .filter((o: Opt) => o.label && o.text);
      if (options.length < 2) {
        kind = 'theory';
        options = null;
        notes.push('Options could not be read, so this was saved as a theory question.');
      } else {
        correct = String(r.correct ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!options.some((o) => o.label === correct)) {
          correct = '';
          notes.push('The correct option is missing. Please choose it.');
        }
      }
    }

    let accepted: string[] = [];
    if (kind === 'short') {
      accepted = (Array.isArray(r.accepted) ? r.accepted : []).map((x: any) => String(x).trim()).filter(Boolean);
      if (!accepted.length) notes.push('No accepted answer was found. Please add one.');
    }

    const stated = Number(r?.marks);
    const marks = stated > 0 ? stated : kind === 'theory' ? 5 : 1;

    out.push({
      kind,
      text,
      options,
      correct,
      accepted,
      model_answer: kind === 'theory' ? String(r?.model_answer ?? '').trim() || null : null,
      marks,
      note: notes.length ? notes.join(' ') : null,
    });
  }
  return out;
}

// ---------------------------------------------------------------- the route
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const claudeKey = process.env.ANTHROPIC_API_KEY;
  if (!url || !serviceKey) return fail('The server is missing SUPABASE_SERVICE_ROLE_KEY.', 500);

  const want = (process.env.AI_PROVIDER || '').toLowerCase();
  const provider: 'gemini' | 'anthropic' | null =
    want === 'anthropic' && claudeKey ? 'anthropic' : want === 'gemini' && geminiKey ? 'gemini' : geminiKey ? 'gemini' : claudeKey ? 'anthropic' : null;
  if (!provider) {
    return fail('The AI is not set up yet. Add GEMINI_API_KEY in Vercel (free) and redeploy.', 500);
  }

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return fail('Not signed in.', 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: uErr } = await admin.auth.getUser(token);
  if (uErr || !u.user) return fail('Session expired. Sign in again.', 401);

  const { data: me } = await admin.from('profiles').select('role, is_active').eq('id', u.user.id).maybeSingle();
  if (!me || me.is_active === false || !['teacher', 'admin', 'super_admin'].includes(me.role)) {
    return fail('You do not have permission to do this.', 403);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return fail('Invalid request.', 400);
  }
  const id = String(body?.assessment_id || '');
  if (!id) return fail('Missing the test to convert.', 400);

  const { data: a } = await admin.from('assessments').select('id, teacher_id, pdf_path').eq('id', id).maybeSingle();
  if (!a) return fail('That test was not found.', 404);
  if (me.role === 'teacher' && a.teacher_id !== u.user.id) return fail('This test belongs to another teacher.', 403);
  if (!a.pdf_path) return fail('Upload the question paper first.', 400);

  const { data: file, error: dErr } = await admin.storage.from('assessments').download(a.pdf_path);
  if (dErr || !file) return fail('The uploaded paper could not be read from storage.', 500);
  const buffer = Buffer.from(await file.arrayBuffer());

  let pdfBase64: string | null = null;
  let paperText: string | null = null;
  if (a.pdf_path.toLowerCase().endsWith('.pdf')) {
    pdfBase64 = buffer.toString('base64');
  } else {
    try {
      const r = await mammoth.extractRawText({ buffer });
      paperText = String(r?.value || '').trim();
    } catch {
      return fail('That Word file could not be opened. Save it again as .docx and upload it.', 400);
    }
    if (!paperText || paperText.length < 20) return fail('That Word file has no readable text.', 400);
  }

  const result =
    provider === 'gemini'
      ? await readWithGemini(geminiKey as string, pdfBase64, paperText)
      : await readWithAnthropic(claudeKey as string, pdfBase64, paperText);
  if (!result.ok) return fail(result.error, result.status);

  const questions = clean(result.questions);
  if (!questions.length) return fail('The AI did not find any questions in that file.', 422);

  await admin.from('assessment_questions').delete().eq('assessment_id', id);
  const { data: inserted, error: iErr } = await admin
    .from('assessment_questions')
    .insert(
      questions.map((q, i) => ({
        assessment_id: id,
        position: i + 1,
        kind: q.kind,
        text: q.text,
        options: q.options,
        marks: q.marks,
      }))
    )
    .select('id, position');
  if (iErr || !inserted) return fail(`Could not save the questions: ${iErr?.message || 'unknown error'}`, 500);

  const byPos = new Map<number, string>();
  inserted.forEach((r: any) => byPos.set(r.position, r.id));
  const { error: kErr } = await admin.from('assessment_answer_keys').insert(
    questions.map((q, i) => ({
      question_id: byPos.get(i + 1),
      correct: q.kind === 'mcq' ? q.correct || null : null,
      accepted: q.kind === 'short' ? q.accepted : [],
      model_answer: q.model_answer,
      note: q.note,
    }))
  );
  if (kErr) return fail(`Could not save the answers: ${kErr.message}`, 500);

  await admin.from('assessments').update({ mode: 'cbt' }).eq('id', id);
  return NextResponse.json({ count: questions.length });
}
