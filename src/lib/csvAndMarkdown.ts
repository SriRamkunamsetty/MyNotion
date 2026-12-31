import type {
  CellValue,
  DatabaseProperty,
  DatabaseRowRecord,
  ProseMirrorNode,
} from '../types/workspace';
import { cellToString, getRowPropertyValue } from './databaseLogic';

/* ---------------------- RFC-4180 CSV EXPORT / IMPORT ---------------------- */

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportDatabaseToCsv(
  rows: DatabaseRowRecord[],
  properties: DatabaseProperty[],
): string {
  const header = properties.map((p) => escapeCsvCell(p.name)).join(',');
  const lines = rows.map((row) =>
    properties
      .map((prop) => escapeCsvCell(cellToString(getRowPropertyValue(row, prop))))
      .join(','),
  );
  return [header, ...lines].join('\r\n');
}

function parseCsvMatrix(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && csv[i + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export function parseCsvToRowInputs(
  csv: string,
  properties: DatabaseProperty[],
): Array<{ title: string; values: Record<string, CellValue> }> {
  const matrix = parseCsvMatrix(csv.trim());
  if (matrix.length < 2) return [];

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const propByIndex = new Map<number, DatabaseProperty>();
  for (let col = 0; col < headers.length; col++) {
    const matched = properties.find((p) => p.name.trim().toLowerCase() === headers[col]);
    if (matched) propByIndex.set(col, matched);
  }

  const parsed: Array<{ title: string; values: Record<string, CellValue> }> = [];
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r];
    let title = '';
    const values: Record<string, CellValue> = {};

    for (let col = 0; col < line.length; col++) {
      const prop = propByIndex.get(col);
      const raw = (line[col] ?? '').trim();
      if (!prop) {
        if (col === 0 && !title) title = raw;
        continue;
      }
      if (prop.type === 'title') {
        title = raw;
      } else if (prop.type === 'number') {
        const n = Number(raw);
        values[prop.id] = raw !== '' && Number.isFinite(n) ? n : null;
      } else if (prop.type === 'checkbox') {
        values[prop.id] = ['true', 'yes', '1', 'checked', 'x'].includes(raw.toLowerCase());
      } else if (prop.type === 'multi_select' || prop.type === 'relation') {
        values[prop.id] = raw
          ? raw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
      } else {
        values[prop.id] = raw || null;
      }
    }

    parsed.push({ title: title || 'Untitled item', values });
  }
  return parsed;
}

/* ---------------------- PROSEMIRROR <-> MARKDOWN ---------------------- */

function renderInlineMarks(node: ProseMirrorNode): string {
  if (node.type === 'hardBreak') return '\n';
  if (node.type !== 'text' || typeof node.text !== 'string') {
    return (node.content ?? []).map(renderInlineMarks).join('');
  }
  let text = node.text;
  const marks = node.marks ?? [];
  for (const mark of marks) {
    if (mark.type === 'code') text = `\`${text}\``;
    else if (mark.type === 'bold') text = `**${text}**`;
    else if (mark.type === 'italic') text = `*${text}*`;
    else if (mark.type === 'strike') text = `~~${text}~~`;
    else if (mark.type === 'link' && typeof mark.attrs?.href === 'string') {
      text = `[${text}](${mark.attrs.href})`;
    }
  }
  return text;
}

function renderBlock(node: ProseMirrorNode, indent = ''): string {
  const children = node.content ?? [];
  switch (node.type) {
    case 'paragraph':
      return `${indent}${children.map(renderInlineMarks).join('')}`;
    case 'heading': {
      const level = Math.max(1, Math.min(6, Number(node.attrs?.level ?? 1)));
      return `${'#'.repeat(level)} ${children.map(renderInlineMarks).join('')}`;
    }
    case 'bulletList':
      return children
        .map((li) => `${indent}- ${renderBlockListItem(li, `${indent}  `)}`)
        .join('\n');
    case 'orderedList':
      return children
        .map((li, i) => `${indent}${i + 1}. ${renderBlockListItem(li, `${indent}   `)}`)
        .join('\n');
    case 'taskList':
      return children
        .map((ti) => {
          const checked = ti.attrs?.checked ? 'x' : ' ';
          return `${indent}- [${checked}] ${renderBlockListItem(ti, `${indent}  `)}`;
        })
        .join('\n');
    case 'blockquote':
      return children
        .map((c) => renderBlock(c))
        .join('\n')
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    case 'codeBlock': {
      const lang = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
      const code = children.map((c) => c.text ?? '').join('');
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case 'horizontalRule':
      return '---';
    case 'callout': {
      const emoji = String(node.attrs?.emoji ?? '💡');
      const body = children.map((c) => renderBlock(c)).join('\n');
      return `> ${emoji} ${body.replace(/\n/g, '\n> ')}`;
    }
    case 'toggle': {
      const summary = String(node.attrs?.summary ?? 'Toggle');
      const body = children.map((c) => renderBlock(c)).join('\n');
      return `<details><summary>${summary}</summary>\n\n${body}\n\n</details>`;
    }
    case 'equation':
      return `$$\n${String(node.attrs?.latex ?? '')}\n$$`;
    case 'bookmark': {
      const url = String(node.attrs?.url ?? '');
      const title = String(node.attrs?.title ?? url);
      return url ? `[${title}](${url})` : '';
    }
    case 'image': {
      const src = String(node.attrs?.src ?? '');
      const alt = String(node.attrs?.alt ?? '');
      return src ? `![${alt}](${src})` : '';
    }
    default:
      return children.map((c) => renderBlock(c, indent)).join('\n');
  }
}

function renderBlockListItem(li: ProseMirrorNode, subIndent: string): string {
  const parts = li.content ?? [];
  if (parts.length === 0) return '';
  const first = renderBlock(parts[0]);
  const rest = parts.slice(1).map((child) => renderBlock(child, subIndent));
  return [first, ...rest].filter(Boolean).join('\n');
}

export function proseMirrorToMarkdown(
  title: string,
  doc: ProseMirrorNode | undefined,
): string {
  const heading = `# ${title || 'Untitled'}`;
  if (!doc || !Array.isArray(doc.content) || doc.content.length === 0) {
    return heading;
  }
  const body = doc.content.map((b) => renderBlock(b)).filter(Boolean).join('\n\n');
  return body ? `${heading}\n\n${body}` : heading;
}

/**
 * Lightweight, safe Markdown -> ProseMirror JSON importer supporting headings,
 * paragraphs, bullets, numbered lists, task items, quotes, code fences, equations, and dividers.
 */
export function markdownToProseMirror(markdown: string): ProseMirrorNode {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const content: ProseMirrorNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    // Code fence
    const fenceMatch = line.match(/^```(\w*)\s*$/);
    if (fenceMatch) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i++]);
      }
      i++; // closing fence
      content.push({
        type: 'codeBlock',
        attrs: { language: fenceMatch[1] || null },
        content: codeLines.length ? [{ type: 'text', text: codeLines.join('\n') }] : [],
      });
      continue;
    }

    // Block equation $$ ... $$
    if (line.trim() === '$$') {
      const eqLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '$$') {
        eqLines.push(lines[i++]);
      }
      i++;
      content.push({
        type: 'equation',
        attrs: { latex: eqLines.join('\n').trim() },
      });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      content.push({ type: 'horizontalRule' });
      i++;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      content.push({
        type: 'heading',
        attrs: { level: headingMatch[1].length },
        content: [{ type: 'text', text: headingMatch[2].trim() }],
      });
      i++;
      continue;
    }

    // Task list
    if (/^[-*]\s+\[[ xX]\]\s+/.test(line)) {
      const items: ProseMirrorNode[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
        if (!m) break;
        items.push({
          type: 'taskItem',
          attrs: { checked: m[1].toLowerCase() === 'x' },
          content: [{ type: 'paragraph', content: m[2] ? [{ type: 'text', text: m[2] }] : [] }],
        });
        i++;
      }
      content.push({ type: 'taskList', content: items });
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(line)) {
      const items: ProseMirrorNode[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^[-*]\s+(.*)$/);
        if (!m) break;
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: m[1] ? [{ type: 'text', text: m[1] }] : [] }],
        });
        i++;
      }
      content.push({ type: 'bulletList', content: items });
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(line)) {
      const items: ProseMirrorNode[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\d+\.\s+(.*)$/);
        if (!m) break;
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: m[1] ? [{ type: 'text', text: m[1] }] : [] }],
        });
        i++;
      }
      content.push({ type: 'orderedList', content: items });
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      content.push({
        type: 'blockquote',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: quoteLines.join(' ') }] }],
      });
      continue;
    }

    // Default paragraph
    content.push({
      type: 'paragraph',
      content: [{ type: 'text', text: line }],
    });
    i++;
  }

  return {
    type: 'doc',
    content: content.length ? content : [{ type: 'paragraph' }],
  };
}
