import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
// @ts-ignore -- mammoth ships its own types; this keeps the build safe either way
import mammoth from 'mammoth';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

const TOOL = {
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
            text: { type: 'string', description: 'The question exactly as written.' },
            options: {
              type: 'array',
              description: 'Multiple choice only: the options in order.',
              items: {
                type: 'object',
                properties: { label: { type: 'string' }, text: { type: 'string' } },
                required: ['label', 'text'],
              },
            },
            correct: { type: 'string', description: 'Multiple choice only: the label of the correct option, for example B.' },
            accepted: {
              type: 'array',
              items: { type: 'string' },
              description: 'Short answer only: every answer that should be accepted as correct.',
            },
            model_answer: { type: 'string', description: 'Theory only: the marking guide or model answer from the paper.' },
            marks: { type: 'number', description: 'Marks for this question if the paper states them.' },
            note: { type: 'string', description: 'Anything the teacher should double check, for example a missing answer.' },
          },
          required: ['kind', 'text'],
        },
      },
    },
    required: ['questions'],
  },
};

const INSTRUCTION = `You are turning a school exam paper into a computer-based test.
The paper includes the answers, either printed beside each question or in an answer key or marking scheme.

Rules:
- Call save_questions once with every question, in the order they appear.
- kind "mcq": a multiple choice question. Give the options with their labels (A, B, C, D) and set "correct" to the label of the right option, using the answer key.
- kind "short": a fill-in-the-blank or one-word or number answer. Put every acceptable answer in "accepted".
- kind "theory": an essay, explain, describe, solve-in-full or structured question. Put the marking guide or model answer in "model_answer" if the paper gives one.
- Copy question text exactly. Do not include headings, instructions or section titles as questions.
- Write maths in plain text: use ^ for powers, / for fractions and sqrt() for roots.
- Use the marks printed in the paper when they are given. If they are not given, leave "marks" out.
- Never invent an answer. If the answer is missing or unclear, leave "correct" or "accepted" empty and say so in "note".`;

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
      const list: Opt[] = (Array.isArray(r.options) ? r.options : [])
        .map((o: any) => ({
          label: String(o?.label ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
          text: String(o?.text ?? '').trim(),
        }))
        .filter((o: Opt) => o.label && o.text);
      if (list.length < 2) {
        kind = 'theory';
        notes.push('Options could not be read, so this was saved as a theory question.');
      } else {
        options = list;
        correct = String(r.correct ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!list.some((o) => o.label === correct)) {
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

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!url || !serviceKey) return fail('The server is missing SUPABASE_SERVICE_ROLE_KEY.', 500);
  if (!apiKey) return fail('The AI is not set up yet. Add ANTHROPIC_API_KEY in Vercel and redeploy.', 500);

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

  let content: any[];
  if (a.pdf_path.toLowerCase().endsWith('.pdf')) {
    content = [
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buffer.toString('base64') } },
      { type: 'text', text: INSTRUCTION },
    ];
  } else {
    let text = '';
    try {
      const r = await mammoth.extractRawText({ buffer });
      text = String(r?.value || '').trim();
    } catch {
      return fail('That Word file could not be opened. Save it again as .docx and upload it.', 400);
    }
    if (text.length < 20) return fail('That Word file has no readable text.', 400);
    content = [{ type: 'text', text: `Here is the exam paper:\n\n${text}\n\n${INSTRUCTION}` }];
  }

  let ai: Response;
  try {
    ai = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 20000,
        tools: [TOOL],
        tool_choice: { type: 'tool', name: 'save_questions' },
        messages: [{ role: 'user', content }],
      }),
    });
  } catch {
    return fail('Could not reach the AI service. Try again in a moment.', 502);
  }

  const json: any = await ai.json().catch(() => ({}));
  if (!ai.ok) {
    const m = String(json?.error?.message || `status ${ai.status}`).slice(0, 300);
    return fail(`The AI service refused the request: ${m}`, 502);
  }
  if (json.stop_reason === 'max_tokens') {
    return fail('This paper is too long to convert in one go. Split it into two files and try each.', 400);
  }
  const block = (json.content || []).find((b: any) => b.type === 'tool_use');
  const questions = clean(Array.isArray(block?.input?.questions) ? block.input.questions : []);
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
