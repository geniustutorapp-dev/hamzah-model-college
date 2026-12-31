import { supabase } from '@/lib/supabase';

export type Result = { id: string; title: string; kind: string; mode: string; subject: string; score: number; max: number; percent: number; grade: string; comment: string };

const grade = (p: number) => (p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'D' : p >= 40 ? 'E' : 'F');

export async function fetchResults() {
  const empty = { uid: '', name: '', portalId: '', className: '', results: [] as Result[], waiting: 0 };
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return empty;
  const [me, att, subs] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('assessment_attempts').select('assessment_id, submitted_at, score, marked_at, teacher_comment').eq('student_id', uid),
    supabase.from('school_subjects').select('id, name'),
  ]);
  const done = (att.data || []).filter((a) => a.submitted_at || a.marked_at);
  const list = done.length
    ? await supabase.from('assessments').select('id, title, kind, mode, subject_id, max_marks, results_released').in('id', done.map((a) => a.assessment_id))
    : { data: [] };
  const results: Result[] = [];
  let waiting = 0;
  for (const t of list.data || []) {
    const a = done.find((x) => x.assessment_id === t.id);
    if (!a) continue;
    if (!t.results_released || !a.marked_at || a.score == null) {
      waiting++;
      continue;
    }
    const percent = t.max_marks ? Math.round((Number(a.score) / Number(t.max_marks)) * 100) : 0;
    results.push({
      id: t.id, title: t.title, kind: t.kind, mode: t.mode,
      subject: subs.data?.find((s) => s.id === t.subject_id)?.name || 'Subject',
      score: Number(a.score), max: Number(t.max_marks), percent, grade: grade(percent), comment: a.teacher_comment || '',
    });
  }
  return {
    uid, results, waiting,
    name: me.data?.full_name || '',
    portalId: me.data?.admission_number || me.data?.login_id || '',
    className: me.data?.class_name || '',
  };
}
