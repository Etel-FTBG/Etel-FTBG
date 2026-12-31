// The rules of the chat of a trip and of the news. No React and no phone modules, so tests can load them.
export interface Msg { id: number | string; sender_role: string; body: string; sent_at?: string }

export const lastId = (list: Msg[]): number => list.reduce((n, m) => Math.max(n, Number(m.id) || 0), 0);
// Each message once, in the order of the server. Nothing new = the same list, so the page does not move.
export function addMessages(list: Msg[], more: Msg[]): Msg[] {
  const have = new Set(list.map((m) => Number(m.id)));
  const fresh = more.filter((m) => !have.has(Number(m.id)));
  return fresh.length ? [...list, ...fresh].sort((a, b) => Number(a.id) - Number(b.id)) : list;
}
// Is my message on the server? after = the last message before it was sent.
export const arrived = (list: Msg[], body: string, after: number): boolean =>
  list.some((m) => Number(m.id) > after && m.sender_role === 'driver' && m.body.trim() === body.trim());
// The short answers of the web Driver.
export const QUICK = ['On my way', 'I have arrived', '2 minutes', 'I am waiting', 'I can see you', 'Thank you!'];

export type NewsKind = 'news' | 'notification' | 'partner';
export interface NewsItem { id: number; category: string; title: string; body: string; created_at: string; is_read: unknown }
const isRead = (n: NewsItem): boolean => n.is_read === true || Number(n.is_read) === 1;
export const isNew = (n: NewsItem): boolean => !isRead(n);
export const newsOf = (list: NewsItem[] | null | undefined, kind: NewsKind): NewsItem[] => (list || []).filter((n) => n.category === kind);
export const unread = (list: NewsItem[] | null | undefined, kind: NewsKind): number => newsOf(list, kind).filter(isNew).length;
export const markRead = (list: NewsItem[], ids: number[]): NewsItem[] => list.map((n) => (ids.includes(Number(n.id)) ? { ...n, is_read: true } : n));
