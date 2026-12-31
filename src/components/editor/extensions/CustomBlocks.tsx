import { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from '@tiptap/react';
import katex from 'katex';
import {
  ChevronRight,
  ExternalLink,
  FileUp,
  Globe,
  Link2,
  Paperclip,
  RefreshCw,
  Sigma,
  Video,
} from 'lucide-react';
import { isValidSafeUrl } from '../../../constants/assets';
import { extractHeadings, formatEmbedVideoUrl } from '../../../lib/editorText';
import { getBreadcrumbs } from '../../../lib/hierarchy';
import { useWorkspace } from '../../../stores/WorkspaceContext';
import type { ProseMirrorNode } from '../../../types/workspace';

/* ---------------------- CALLOUT BLOCK ---------------------- */
const CALLOUT_EMOJIS = ['📘', '💡', '⚠️', '✅', '📌', '🔥', '🌿', '🧭'];
const CALLOUT_TONES: Record<string, string> = {
  default: 'bg-[var(--bg-callout)] border-[var(--border-hairline)]',
  blue: 'bg-[var(--accent-blue-soft)] border-[var(--accent-blue)]/25',
  amber: 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)]/25',
  green: 'bg-[var(--accent-green-soft)] border-[var(--accent-green)]/25',
  red: 'bg-[var(--accent-red-soft)] border-[var(--accent-red)]/25',
};

function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const emoji = String(node.attrs.emoji || '📘');
  const tone = String(node.attrs.tone || 'default');
  const toneCls = CALLOUT_TONES[tone] || CALLOUT_TONES.default;

  return (
    <NodeViewWrapper
      className={`relative my-2.5 flex items-start gap-3 rounded-[5px] border px-4 py-3 ${toneCls}`}
      data-block-type="callout"
    >
      <div className="relative shrink-0" contentEditable={false}>
        <button
          type="button"
          disabled={!editor.isEditable}
          onClick={() => setPickerOpen((p) => !p)}
          aria-label="Change callout icon"
          className="text-[19px] leading-none p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          {emoji}
        </button>
        {pickerOpen && (
          <div
            className="notion-menu-surface absolute left-0 top-full mt-1 z-30 p-2 border border-[var(--border-hairline)] w-52"
            onMouseLeave={() => setPickerOpen(false)}
          >
            <div className="grid grid-cols-4 gap-1 mb-2">
              {CALLOUT_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    updateAttributes({ emoji: em });
                    setPickerOpen(false);
                  }}
                  className="h-7 rounded hover:bg-[var(--bg-hover)] text-[16px] cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 pt-2 border-t border-[var(--border-hairline)]">
              {Object.keys(CALLOUT_TONES).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    updateAttributes({ tone: t });
                    setPickerOpen(false);
                  }}
                  className={`px-1.5 py-0.5 text-[11px] rounded border capitalize cursor-pointer ${
                    tone === t ? 'border-[var(--accent-blue)] font-medium' : 'border-[var(--border-hairline)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <NodeViewContent className="outline-none [&>p]:m-0" />
      </div>
    </NodeViewWrapper>
  );
}

export const CalloutNode = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      emoji: { default: '📘' },
      tone: { default: 'default' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="callout"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'callout' }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

/* ---------------------- TOGGLE BLOCK ---------------------- */
function ToggleView({ node, updateAttributes, editor }: NodeViewProps) {
  const isOpen = Boolean(node.attrs.open);
  const summary = String(node.attrs.summary || 'Toggle heading');

  return (
    <NodeViewWrapper
      className="my-2 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2"
      data-block-type="toggle"
    >
      <div className="flex items-center gap-2" contentEditable={false}>
        <button
          type="button"
          onClick={() => updateAttributes({ open: !isOpen })}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Collapse toggle' : 'Expand toggle'}
          className="w-6 h-6 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] shrink-0 cursor-pointer"
        >
          <ChevronRight
            size={15}
            className={`transition-transform duration-150 ${isOpen ? 'rotate-90' : ''}`}
          />
        </button>
        <input
          type="text"
          value={summary}
          readOnly={!editor.isEditable}
          onChange={(e) => updateAttributes({ summary: e.target.value })}
          placeholder="Toggle title…"
          aria-label="Toggle title"
          className="flex-1 min-w-0 bg-transparent text-[15px] font-medium text-[var(--text-primary)] outline-none placeholder:text-[var(--text-placeholder)]"
        />
      </div>
      <div className={isOpen ? 'pl-8 pt-2 pb-1' : 'hidden'}>
        <NodeViewContent className="outline-none [&>p]:m-0" />
      </div>
    </NodeViewWrapper>
  );
}

export const ToggleNode = Node.create({
  name: 'toggle',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      summary: { default: 'Toggle section' },
      open: { default: true },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="toggle"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'toggle' }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ToggleView);
  },
});

/* ---------------------- EQUATION BLOCK ---------------------- */
function EquationView({ node, updateAttributes, editor }: NodeViewProps) {
  const [editing, setEditing] = useState(!node.attrs.latex);
  const latex = String(node.attrs.latex || '');
  const renderRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (editing || !latex || !renderRef.current) return;
    try {
      katex.render(latex, renderRef.current, {
        displayMode: true,
        throwOnError: false,
        trust: false,
        strict: false,
      });
    } catch {
      if (renderRef.current) {
        renderRef.current.textContent = latex;
      }
    }
  }, [editing, latex]);

  return (
    <NodeViewWrapper
      className="my-2.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3"
      contentEditable={false}
      data-block-type="equation"
    >
      {editing && editor.isEditable ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            autoFocus
            value={latex}
            onChange={(e) => updateAttributes({ latex: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditing(false);
            }}
            placeholder="Write LaTeX, e.g. \int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}"
            aria-label="Equation expression"
            className="flex-1 px-2.5 py-1.5 text-[13.5px] font-mono rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
          />
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="px-3 py-1.5 text-[12.5px] font-medium rounded bg-[var(--accent-blue)] text-white hover:opacity-90 cursor-pointer"
          >
            Done
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => editor.isEditable && setEditing(true)}
          title={editor.isEditable ? 'Click to edit LaTeX equation' : undefined}
          className="w-full flex items-center justify-center gap-3 py-2 text-center text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer overflow-x-auto"
        >
          {latex ? (
            <span ref={renderRef} className="block w-full text-center" />
          ) : (
            <span className="inline-flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
              <Sigma size={16} />
              Click to add a LaTeX equation
            </span>
          )}
        </button>
      )}
    </NodeViewWrapper>
  );
}

export const EquationNode = Node.create({
  name: 'equation',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      latex: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="equation"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'equation' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(EquationView);
  },
});

/* ---------------------- BOOKMARK / LINK PREVIEW BLOCK ---------------------- */
function BookmarkView({ node, updateAttributes, editor }: NodeViewProps) {
  const [editing, setEditing] = useState(!node.attrs.url);
  const url = String(node.attrs.url || '');
  const title = String(node.attrs.title || '');
  const description = String(node.attrs.description || '');
  const safeHref = isValidSafeUrl(url) ? url : '';

  return (
    <NodeViewWrapper
      className="my-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
      contentEditable={false}
      data-block-type="bookmark"
    >
      {editing && editor.isEditable ? (
        <div className="p-3.5 space-y-2 bg-[var(--bg-elevated)]">
          <input
            type="url"
            value={url}
            onChange={(e) => updateAttributes({ url: e.target.value })}
            placeholder="https://example.com"
            aria-label="Bookmark URL"
            className="w-full px-2.5 py-1.5 text-[13px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => updateAttributes({ title: e.target.value })}
              placeholder="Title"
              aria-label="Bookmark title"
              className="px-2.5 py-1.5 text-[13px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => updateAttributes({ description: e.target.value })}
              placeholder="Short description"
              aria-label="Bookmark description"
              className="px-2.5 py-1.5 text-[13px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3 py-1 text-[12px] font-medium rounded bg-[var(--accent-blue)] text-white cursor-pointer"
            >
              Save bookmark
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-stretch justify-between gap-4 p-3.5 hover:bg-[var(--bg-hover)] transition-colors">
          <a
            href={safeHref || undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-0 no-underline"
          >
            <div className="text-[14px] font-medium text-[var(--text-primary)] truncate">
              {title || url || 'Web bookmark'}
            </div>
            {description && (
              <div className="text-[12.5px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                {description}
              </div>
            )}
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] mt-1.5 truncate">
              <Globe size={12} />
              <span className="truncate">{url || 'No URL set'}</span>
            </div>
          </a>
          <div className="flex flex-col items-end justify-between shrink-0">
            <ExternalLink size={14} className="text-[var(--text-muted)]" />
            {editor.isEditable && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Edit
              </button>
            )}
          </div>
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const BookmarkNode = Node.create({
  name: 'bookmark',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      url: { default: '' },
      title: { default: '' },
      description: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="bookmark"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'bookmark' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(BookmarkView);
  },
});

/* ---------------------- VIDEO EMBED BLOCK ---------------------- */
function VideoEmbedView({ node, updateAttributes, editor }: NodeViewProps) {
  const [draft, setDraft] = useState(String(node.attrs.url || ''));
  const url = String(node.attrs.url || '');
  const embedSrc = formatEmbedVideoUrl(url);

  return (
    <NodeViewWrapper
      className="my-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden"
      contentEditable={false}
      data-block-type="videoEmbed"
    >
      {embedSrc ? (
        <div className="aspect-video w-full bg-black">
          <iframe
            src={embedSrc}
            title="Embedded video"
            className="w-full h-full border-0"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)] shrink-0">
            <Video size={16} />
            <span>Video embed</span>
          </div>
          <input
            type="url"
            value={draft}
            readOnly={!editor.isEditable}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste YouTube or Vimeo URL…"
            aria-label="Video URL"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-[13px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
          />
          {editor.isEditable && (
            <button
              type="button"
              onClick={() => updateAttributes({ url: draft.trim() })}
              className="px-3 py-1.5 text-[12.5px] font-medium rounded bg-[var(--accent-blue)] text-white cursor-pointer"
            >
              Embed
            </button>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const VideoEmbedNode = Node.create({
  name: 'videoEmbed',
  group: 'block',
  atom: true,
  addAttributes() {
    return { url: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="videoEmbed"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'videoEmbed' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(VideoEmbedView);
  },
});

/* ---------------------- FILE ATTACHMENT BLOCK ---------------------- */
function FileAttachmentView({ node, updateAttributes, editor }: NodeViewProps) {
  const fileName = String(node.attrs.fileName || '');
  const fileSize = String(node.attrs.fileSize || '');

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const kb = file.size / 1024;
    const formatted = kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`;
    updateAttributes({ fileName: file.name, fileSize: formatted });
  };

  return (
    <NodeViewWrapper
      className="my-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3"
      contentEditable={false}
      data-block-type="fileAttachment"
    >
      {fileName ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Paperclip size={15} className="text-[var(--text-secondary)] shrink-0" />
            <span className="text-[13.5px] font-medium truncate">{fileName}</span>
            <span className="text-[12px] text-[var(--text-muted)] tabular-nums shrink-0">
              {fileSize}
            </span>
          </div>
          {editor.isEditable && (
            <label className="text-[12px] text-[var(--accent-blue)] hover:underline cursor-pointer shrink-0">
              Replace
              <input type="file" onChange={handleFilePick} className="hidden" />
            </label>
          )}
        </div>
      ) : (
        <label className="flex items-center justify-center gap-2 py-2 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">
          <FileUp size={16} />
          <span>Choose a file to attach</span>
          <input type="file" disabled={!editor.isEditable} onChange={handleFilePick} className="hidden" />
        </label>
      )}
    </NodeViewWrapper>
  );
}

export const FileAttachmentNode = Node.create({
  name: 'fileAttachment',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      fileName: { default: '' },
      fileSize: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="fileAttachment"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'fileAttachment' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(FileAttachmentView);
  },
});

/* ---------------------- TABLE OF CONTENTS BLOCK ---------------------- */
function TocView({ editor }: NodeViewProps) {
  const headings = extractHeadings(editor.getJSON() as ProseMirrorNode);

  const jumpToHeading = (targetText: string, index: number) => {
    const root = editor.view.dom;
    const nodes = root.querySelectorAll('h1, h2, h3');
    const candidate =
      nodes[index] ||
      Array.from(nodes).find((el) => el.textContent?.trim() === targetText.trim());
    if (candidate instanceof HTMLElement) {
      candidate.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <NodeViewWrapper
      className="my-3 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3"
      contentEditable={false}
      data-block-type="tableOfContents"
    >
      <div className="text-[11.5px] font-semibold text-[var(--text-muted)] mb-2">
        Table of contents
      </div>
      {headings.length === 0 ? (
        <p className="text-[12.5px] text-[var(--text-muted)] m-0">
          Add Heading 1, 2, or 3 blocks to populate this outline.
        </p>
      ) : (
        <ul className="space-y-1 list-none p-0 m-0">
          {headings.map((h, idx) => (
            <li key={h.id} style={{ paddingLeft: `${(h.level - 1) * 14}px` }}>
              <button
                type="button"
                onClick={() => jumpToHeading(h.text, idx)}
                className="text-left text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline decoration-[var(--border-hairline)] underline-offset-2 cursor-pointer"
              >
                {h.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </NodeViewWrapper>
  );
}

export const TableOfContentsNode = Node.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,
  parseHTML() {
    return [{ tag: 'div[data-block-type="tableOfContents"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'tableOfContents' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(TocView);
  },
});

/* ---------------------- SYNCED BLOCK FOUNDATION ---------------------- */
function SyncedBlockView({ node }: NodeViewProps) {
  const label = String(node.attrs.sourceLabel || 'Synced block');

  return (
    <NodeViewWrapper
      className="my-2.5 rounded-[5px] border border-[var(--accent-red)]/35 bg-[var(--bg-surface)] px-4 py-3"
      data-block-type="syncedBlock"
    >
      <div
        className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--accent-red)] mb-2"
        contentEditable={false}
      >
        <RefreshCw size={12} />
        <span>{label}</span>
      </div>
      <NodeViewContent className="outline-none [&>p]:m-0" />
    </NodeViewWrapper>
  );
}

export const SyncedBlockNode = Node.create({
  name: 'syncedBlock',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      sourceLabel: { default: 'Synced block' },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-block-type="syncedBlock"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'syncedBlock' }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(SyncedBlockView);
  },
});

/* ---------------------- BREADCRUMB BLOCK ---------------------- */
function BreadcrumbBlockView() {
  const { pages, activePage, openPage } = useWorkspace();
  const trail = activePage ? getBreadcrumbs(pages, activePage.id) : [];

  return (
    <NodeViewWrapper
      className="my-1.5 inline-flex flex-wrap items-center gap-1 text-[12.5px] text-[var(--text-muted)]"
      contentEditable={false}
      data-block-type="breadcrumbBlock"
    >
      {trail.length === 0 ? (
        <>
          <Link2 size={12} />
          <span>Page breadcrumb</span>
        </>
      ) : (
        trail.map((crumb, idx) => (
          <span key={crumb.id} className="inline-flex items-center gap-1">
            {idx > 0 && <span className="opacity-60">/</span>}
            <button
              type="button"
              onClick={() => openPage(crumb.id)}
              className={`hover:text-[var(--text-primary)] hover:underline cursor-pointer ${
                idx === trail.length - 1 ? 'text-[var(--text-secondary)] font-medium' : ''
              }`}
            >
              {crumb.icon ? `${crumb.icon} ` : ''}
              {crumb.title || 'Untitled'}
            </button>
          </span>
        ))
      )}
    </NodeViewWrapper>
  );
}

export const BreadcrumbBlockNode = Node.create({
  name: 'breadcrumbBlock',
  group: 'block',
  atom: true,
  parseHTML() {
    return [{ tag: 'div[data-block-type="breadcrumbBlock"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'breadcrumbBlock' })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(BreadcrumbBlockView);
  },
});
