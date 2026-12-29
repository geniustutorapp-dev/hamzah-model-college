import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

// Two small lookups happen on every page: "what is my role" and "what is the school logo".
// Their answers are remembered for a few minutes, and identical requests that are already
// on their way are shared, so moving between pages does not wait on the network each time.
// Every other request is sent fresh and never reused, so lists and results are always current.
const TTL = 5 * 60 * 1000;

type Entry = { at: number; status: number; statusText: string; headers: [string, string][]; body: string };
const answers = new Map<string, Entry>();
const waiting = new Map<string, Promise<Entry>>();

const remember = (u: string) =>
  /\/rest\/v1\/profiles\?select=role&id=eq\./.test(u) || /\/rest\/v1\/school_settings\?select=logo_url/.test(u);

const fastFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const isReq = typeof Request !== 'undefined' && input instanceof Request;
  const u = typeof input === 'string' ? input : input instanceof URL ? input.toString() : (input as Request).url;
  const method = String(init?.method || (isReq ? (input as Request).method : 'GET')).toUpperCase();

  if (typeof window === 'undefined' || method !== 'GET' || !remember(u)) {
    return fetch(input, { ...init, cache: 'no-store' });
  }

  const accept = new Headers(init?.headers).get('accept') || '';
  const k = `${u}|${accept}`;
  const hit = answers.get(k);
  if (hit && Date.now() - hit.at < TTL) {
    return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: hit.headers });
  }

  let p = waiting.get(k);
  if (!p) {
    p = (async () => {
      const res = await fetch(input, { ...init, cache: 'no-store' });
      const body = await res.text();
      const entry: Entry = {
        at: Date.now(),
        status: res.status,
        statusText: res.statusText,
        headers: Array.from(res.headers.entries()),
        body,
      };
      if (res.ok) answers.set(k, entry);
      return entry;
    })().finally(() => {
      waiting.delete(k);
    });
    waiting.set(k, p);
  }
  const e = await p;
  return new Response(e.body, { status: e.status, statusText: e.statusText, headers: e.headers });
};

export const supabase = createClient(url, key, { global: { fetch: fastFetch } });
