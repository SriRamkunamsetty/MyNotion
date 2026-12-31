import type { ProseMirrorNode } from '../types/workspace';

/**
 * Extracts searchable plain text from a structured ProseMirror/TipTap JSON doc.
 */
export function extractPlainText(node: ProseMirrorNode | undefined): string {
  if (!node) return '';
  const parts: string[] = [];

  function walk(current: ProseMirrorNode) {
    if (typeof current.text === 'string') {
      parts.push(current.text);
    }
    if (current.attrs) {
      if (typeof current.attrs.title === 'string') parts.push(current.attrs.title);
      if (typeof current.attrs.caption === 'string') parts.push(current.attrs.caption);
      if (typeof current.attrs.latex === 'string') parts.push(current.attrs.latex);
      if (typeof current.attrs.url === 'string') parts.push(current.attrs.url);
    }
    if (Array.isArray(current.content)) {
      for (const child of current.content) walk(child);
      if (
        ['paragraph', 'heading', 'listItem', 'taskItem', 'blockquote', 'callout', 'codeBlock'].includes(
          current.type,
        )
      ) {
        parts.push(' ');
      }
    }
  }

  walk(node);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

export interface HeadingTocItem {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

/**
 * Extracts heading outline for Table of Contents blocks.
 */
export function extractHeadings(doc: ProseMirrorNode | undefined): HeadingTocItem[] {
  if (!doc || !Array.isArray(doc.content)) return [];
  const items: HeadingTocItem[] = [];
  let index = 0;

  for (const node of doc.content) {
    if (node.type === 'heading' && node.attrs) {
      const level = Number(node.attrs.level) as 1 | 2 | 3;
      if (level >= 1 && level <= 3) {
        const text = extractPlainText(node);
        if (text) {
          items.push({ id: `toc-${index++}`, level, text });
        }
      }
    }
  }

  return items;
}

/**
 * Produces a short highlighted snippet around the first occurrence of query.
 */
export function buildSearchSnippet(text: string, query: string, radius = 48): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const needle = query.trim().toLowerCase();
  if (!needle) return clean.slice(0, radius * 2);

  const idx = clean.toLowerCase().indexOf(needle);
  if (idx === -1) return clean.slice(0, radius * 2);

  const start = Math.max(0, idx - radius);
  const end = Math.min(clean.length, idx + needle.length + radius);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

export function generateId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${rand}`;
}

/**
 * Recursively removes undefined values from objects/arrays before writing to Firestore.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function formatRelativeTime(iso: string): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 'Just now';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatEmbedVideoUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
    }
    if (parsed.hostname.includes('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}
