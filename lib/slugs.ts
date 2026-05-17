const CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const READABLE = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateSlug(length: number = 6, readable: boolean = false): string {
  const charset = readable ? READABLE : CHARS;
  return Array.from({ length }, () => charset[Math.floor(Math.random() * charset.length)]).join('');
}

export function slugFromUrl(url: string): string[] {
  const suggestions: string[] = [];
  try {
    const u = new URL(url);
    const host = u.hostname.replace('www.', '').split('.')[0].slice(0, 8);
    if (host.length > 1) suggestions.push(host);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length > 0) {
      const last = parts[parts.length - 1]
        .replace(/[^a-zA-Z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 10);
      if (last.length > 1) suggestions.push(last);
    }
  } catch (_) {}
  suggestions.push(generateSlug(5, true));
  suggestions.push(generateSlug(6));
  return [...new Set(suggestions)].slice(0, 4);
}
