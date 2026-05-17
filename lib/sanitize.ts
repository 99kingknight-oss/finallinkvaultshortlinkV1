// Strip any potentially dangerous content from user inputs
export function sanitizeString(input: string, maxLength = 500): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/<[^>]*>/g, '') // strip HTML tags
    .replace(/[<>]/g, '');   // strip remaining angle brackets
}

export function sanitizeUrl(input: string): string {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim().slice(0, 2000);
  // Block dangerous protocols
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }
  return trimmed;
}

export function sanitizeTags(tags: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .slice(0, 10) // max 10 tags
    .map(t => sanitizeString(t, 30))
    .filter(Boolean);
}

export function sanitizeSlug(slug: string): string {
  if (!slug || typeof slug !== 'string') return '';
  return slug.trim().slice(0, 50).replace(/[^a-zA-Z0-9-_]/g, '');
}
