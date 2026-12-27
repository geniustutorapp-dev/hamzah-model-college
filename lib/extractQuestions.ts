import { supabase } from '@/lib/supabase';

// Asks the server to read the uploaded paper with AI and turn it into questions
export async function runExtract(assessmentId: string): Promise<{ ok: boolean; message: string; count?: number }> {
  try {
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/assessments/extract', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.session?.access_token || ''}`,
      },
      body: JSON.stringify({ assessment_id: assessmentId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, message: json.error || 'The AI could not read the paper.' };
    return { ok: true, message: `Found ${json.count} questions.`, count: json.count };
  } catch {
    return { ok: false, message: 'Could not reach the server. Check your internet connection and try again.' };
  }
}
