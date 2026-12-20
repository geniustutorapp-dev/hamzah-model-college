// The classes offered at the school. Add or remove entries here and every screen follows.
export const CLASSES = [
  'SS1 Science',
  'SS1 Business',
  'SS1 Humanities',
  'SS2 Science',
  'SS2 Business',
  'SS2 Humanities',
  'SS3 Science',
  'SS3 Business',
  'SS3 Humanities',
];

// Accepts "ss1 science", "SS1  Science" and so on; returns the official name or null.
export function matchClass(input: string): string | null {
  const key = input.trim().toLowerCase().replace(/\s+/g, ' ');
  return CLASSES.find((c) => c.toLowerCase() === key) ?? null;
}
