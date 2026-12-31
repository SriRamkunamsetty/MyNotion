import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import Placeholder from '@tiptap/extension-placeholder';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  CheckSquare,
  Code,
  Copy,
  Database,
  GripVertical,
  Highlighter,
  Italic,
  Link2,
  Plus,
  Strikethrough,
  Table2,
  Trash2,
  Underline as UnderlineIcon,
} from 'lucide-react';
import { isValidSafeUrl } from '../../constants/assets';
import { extractPlainText } from '../../lib/editorText';
import { createDefaultDatabaseConfig } from '../../data/seedWorkspace';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type { PageRecord, ProseMirrorNode } from '../../types/workspace';
import {
  BookmarkNode,
  BreadcrumbBlockNode,
  CalloutNode,
  EquationNode,
  FileAttachmentNode,
  SyncedBlockNode,
  TableOfContentsNode,
  ToggleNode,
  VideoEmbedNode,
} from './extensions/CustomBlocks';
import { SLASH_COMMANDS, type SlashCommandItem } from './slashCommands';

const TEXT_COLORS = [
  { label: 'Default', value: '' },
  { label: 'Gray', value: '#787774' },
  { label: 'Brown', value: '#9f6b53' },
  { label: 'Orange', value: '#d9730d' },
  { label: 'Green', value: '#448361' },
  { label: 'Blue', value: '#337ea9' },
  { label: 'Purple', value: '#9065b0' },
  { label: 'Red', value: '#d44c47' },
];

const HIGHLIGHT_COLORS = [
  { label: 'None', value: '' },
  { label: 'Gray', value: '#efefed' },
  { label: 'Yellow', value: '#fbf3db' },
  { label: 'Green', value: '#edf3ec' },
  { label: 'Blue', value: '#e7f3f8' },
  { label: 'Purple', value: '#f4f0f7' },
  { label: 'Red', value: '#fdebec' },
];

interface SlashState {
  open: boolean;
  query: string;
  rangeFrom: number;
  rangeTo: number;
  top: number;
  left: number;
  selectedIndex: number;
}

interface FloatingBarState {
  visible: boolean;
  top: number;
  left: number;
}

interface HoveredBlock {
  pos: number;
  top: number;
  height: number;
  nodeSize: number;
}

interface NotionEditorProps {
  page: PageRecord;
}

export function NotionEditor({ page }: NotionEditorProps) {
  const { updatePage } = useWorkspace();
  const containerRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);

  const [slash, setSlash] = useState<SlashState>({
    open: false,
    query: '',
    rangeFrom: 0,
    rangeTo: 0,
    top: 0,
    left: 0,
    selectedIndex: 0,
  });
  const [floating, setFloating] = useState<FloatingBarState>({
    visible: false,
    top: 0,
    left: 0,
  });
  const [linkPopover, setLinkPopover] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [colorMenu, setColorMenu] = useState<'none' | 'text' | 'bg'>('none');
  const [hoveredBlock, setHoveredBlock] = useState<HoveredBlock | null>(null);
  const [blockMenuOpen, setBlockMenuOpen] = useState(false);
  const [draggedBlockPos, setDraggedBlockPos] = useState<number | null>(null);
  const [dropIndicatorTop, setDropIndicatorTop] = useState<number | null>(null);
  const dropTargetRef = useRef<{ pos: number; placeAfter: boolean } | null>(null);

  const pageIdRef = useRef(page.id);
  pageIdRef.current = page.id;

  const filteredCommands = useMemo(() => {
    const q = slash.query.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.keywords.some((k) => k.includes(q)),
    );
  }, [slash.query]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        underline: false,
        link: false,
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
        validate: (href) => isValidSafeUrl(href),
      }),
      Image.configure({ inline: false, allowBase64: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === 'heading'
            ? `Heading ${node.attrs.level}`
            : "Write something, or press '/' for commands…",
      }),
      CalloutNode,
      ToggleNode,
      EquationNode,
      BookmarkNode,
      VideoEmbedNode,
      FileAttachmentNode,
      TableOfContentsNode,
      SyncedBlockNode,
      BreadcrumbBlockNode,
    ],
    content: (page.contentDoc as unknown as Record<string, unknown>) || {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    },
    editable: !page.isLocked,
    editorProps: {
      attributes: {
        class: `notion-prose ${page.smallText ? 'small-text' : ''}`,
        'aria-label': 'Document editor',
        'data-testid': 'notion-editor-content',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON() as ProseMirrorNode;
      const plainText = extractPlainText(json);
      updatePage(pageIdRef.current, { contentDoc: json, plainText });
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to, empty } = ed.state.selection;
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();

      // Detect slash command token at cursor
      if (empty && ed.isEditable) {
        const $from = ed.state.selection.$from;
        const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
        const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
        if (match) {
          const coords = ed.view.coordsAtPos(from);
          const query = match[1];
          setSlash((prev) => ({
            open: true,
            query,
            rangeFrom: from - query.length - 1,
            rangeTo: from,
            top: Math.min(cRect.height - 20, coords.bottom - cRect.top + 8),
            left: Math.max(0, Math.min(cRect.width - 280, coords.left - cRect.left)),
            selectedIndex: prev.query === query ? prev.selectedIndex : 0,
          }));
        } else {
          setSlash((prev) => (prev.open ? { ...prev, open: false } : prev));
        }
      } else {
        setSlash((prev) => (prev.open ? { ...prev, open: false } : prev));
      }

      // Detect non-empty selection for floating formatting toolbar
      if (!empty && ed.isEditable) {
        const domSel = window.getSelection();
        if (domSel && domSel.rangeCount > 0) {
          const rect = domSel.getRangeAt(0).getBoundingClientRect();
          if (rect.width > 0) {
            const top = Math.max(0, rect.top - cRect.top - 48);
            const left = Math.max(
              0,
              Math.min(cRect.width - 330, rect.left - cRect.left + rect.width / 2 - 160),
            );
            setFloating({ visible: true, top, left });
            return;
          }
        }
      }
      setFloating((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      setLinkPopover(false);
      setColorMenu('none');
    },
  });

  // Sync content when switching pages
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!page.isLocked);
    const nextDoc = (page.contentDoc as unknown as Record<string, unknown>) || {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    };
    const current = JSON.stringify(editor.getJSON());
    const incoming = JSON.stringify(nextDoc);
    if (current !== incoming) {
      editor.commands.setContent(nextDoc, { emitUpdate: false });
    }
    setSlash((prev) => ({ ...prev, open: false }));
    setFloating((prev) => ({ ...prev, visible: false }));
    setBlockMenuOpen(false);
  }, [editor, page.id, page.isLocked]); // intentionally keyed on page switch & lock toggle

  // Sync small text class
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          class: `notion-prose ${page.smallText ? 'small-text' : ''}`,
          'aria-label': 'Document editor',
          'data-testid': 'notion-editor-content',
        },
      },
    });
  }, [editor, page.smallText]);

  const executeSlashCommand = useCallback(
    (cmd: SlashCommandItem) => {
      if (!editor) return;
      editor
        .chain()
        .focus()
        .deleteRange({ from: slash.rangeFrom, to: slash.rangeTo })
        .run();
      cmd.run(editor);
      setSlash((prev) => ({ ...prev, open: false, query: '', selectedIndex: 0 }));
    },
    [editor, slash.rangeFrom, slash.rangeTo],
  );

  // Keyboard navigation for slash command menu
  useEffect(() => {
    if (!slash.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlash((prev) => ({ ...prev, open: false }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlash((prev) => ({
          ...prev,
          selectedIndex:
            filteredCommands.length === 0 ? 0 : (prev.selectedIndex + 1) % filteredCommands.length,
        }));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlash((prev) => ({
          ...prev,
          selectedIndex:
            filteredCommands.length === 0
              ? 0
              : (prev.selectedIndex - 1 + filteredCommands.length) % filteredCommands.length,
        }));
      } else if (e.key === 'Enter') {
        const chosen = filteredCommands[slash.selectedIndex];
        if (chosen) {
          e.preventDefault();
          e.stopPropagation();
          executeSlashCommand(chosen);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [executeSlashCommand, filteredCommands, slash.open, slash.selectedIndex]);

  // Track hovered top-level block for handle positioning
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!editor || !containerRef.current || blockMenuOpen) return;
    if ((e.target as HTMLElement).closest('[data-editor-overlay="true"]')) return;
    const cRect = containerRef.current.getBoundingClientRect();
    const { doc } = editor.state;
    let found: HoveredBlock | null = null;
    doc.forEach((node, pos) => {
      const dom = editor.view.nodeDOM(pos);
      if (dom instanceof HTMLElement) {
        const rect = dom.getBoundingClientRect();
        if (e.clientY >= rect.top - 4 && e.clientY <= rect.bottom + 4) {
          found = {
            pos,
            top: rect.top - cRect.top,
            height: rect.height,
            nodeSize: node.nodeSize,
          };
        }
      }
    });
    if (found) setHoveredBlock(found);
  };

  // Block menu operations
  const insertBlockBelow = () => {
    if (!editor || !hoveredBlock) return;
    const insertPos = hoveredBlock.pos + hoveredBlock.nodeSize;
    editor
      .chain()
      .focus()
      .insertContentAt(insertPos, { type: 'paragraph', content: [{ type: 'text', text: '/' }] })
      .setTextSelection(insertPos + 2)
      .run();
    setBlockMenuOpen(false);
  };

  const duplicateHoveredBlock = () => {
    if (!editor || !hoveredBlock) return;
    const node = editor.state.doc.nodeAt(hoveredBlock.pos);
    if (!node) return;
    editor
      .chain()
      .focus()
      .insertContentAt(hoveredBlock.pos + node.nodeSize, node.toJSON())
      .run();
    setBlockMenuOpen(false);
  };

  const deleteHoveredBlock = () => {
    if (!editor || !hoveredBlock) return;
    editor
      .chain()
      .focus()
      .deleteRange({ from: hoveredBlock.pos, to: hoveredBlock.pos + hoveredBlock.nodeSize })
      .run();
    setBlockMenuOpen(false);
    setHoveredBlock(null);
  };

  const moveHoveredBlock = (direction: 'up' | 'down') => {
    if (!editor || !hoveredBlock) return;
    const { doc } = editor.state;
    const topBlocks: Array<{ pos: number; size: number; json: Record<string, unknown> }> = [];
    doc.forEach((node, pos) => {
      topBlocks.push({ pos, size: node.nodeSize, json: node.toJSON() });
    });
    const idx = topBlocks.findIndex((b) => b.pos === hoveredBlock.pos);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= topBlocks.length) return;

    const reordered = [...topBlocks];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    editor.commands.setContent({
      type: 'doc',
      content: reordered.map((b) => b.json),
    });
    setBlockMenuOpen(false);
  };

  const turnHoveredBlockInto = (type: string, attrs?: Record<string, unknown>) => {
    if (!editor || !hoveredBlock) return;
    const inside = hoveredBlock.pos + 1;
    editor.chain().focus().setTextSelection(inside).run();
    if (type === 'paragraph') editor.chain().focus().setParagraph().run();
    else if (type === 'heading') editor.chain().focus().setHeading({ level: (attrs?.level as 1 | 2 | 3) || 2 }).run();
    else if (type === 'bulletList') editor.chain().focus().toggleBulletList().run();
    else if (type === 'orderedList') editor.chain().focus().toggleOrderedList().run();
    else if (type === 'taskList') editor.chain().focus().toggleTaskList().run();
    else if (type === 'blockquote') editor.chain().focus().toggleBlockquote().run();
    else if (type === 'codeBlock') editor.chain().focus().toggleCodeBlock().run();
    else if (type === 'callout') {
      const node = editor.state.doc.nodeAt(hoveredBlock.pos);
      const text = node?.textContent || '';
      editor
        .chain()
        .focus()
        .deleteRange({ from: hoveredBlock.pos, to: hoveredBlock.pos + hoveredBlock.nodeSize })
        .insertContentAt(hoveredBlock.pos, {
          type: 'callout',
          attrs: { emoji: '💡', tone: 'default' },
          content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
        })
        .run();
    }
    setBlockMenuOpen(false);
  };

  // Drag-and-drop reorder of top-level blocks
  const handleContainerDragOver = (e: React.DragEvent) => {
    if (draggedBlockPos === null || !editor || !containerRef.current) return;
    e.preventDefault();
    const cRect = containerRef.current.getBoundingClientRect();
    let best: { pos: number; placeAfter: boolean; top: number } | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    editor.state.doc.forEach((_node, pos) => {
      const dom = editor.view.nodeDOM(pos);
      if (dom instanceof HTMLElement) {
        const rect = dom.getBoundingClientRect();
        const mid = rect.top + rect.height / 2;
        const dist = Math.abs(e.clientY - mid);
        if (dist < bestDist) {
          bestDist = dist;
          const placeAfter = e.clientY > mid;
          best = {
            pos,
            placeAfter,
            top: (placeAfter ? rect.bottom : rect.top) - cRect.top,
          };
        }
      }
    });

    if (best) {
      dropTargetRef.current = { pos: (best as { pos: number }).pos, placeAfter: (best as { placeAfter: boolean }).placeAfter };
      setDropIndicatorTop((best as { top: number }).top);
    }
  };

  const handleContainerDrop = (e: React.DragEvent) => {
    if (draggedBlockPos === null || !editor) return;
    e.preventDefault();
    const target = dropTargetRef.current;
    setDropIndicatorTop(null);
    const fromPos = draggedBlockPos;
    setDraggedBlockPos(null);
    if (!target || target.pos === fromPos) return;

    const topBlocks: Array<{ pos: number; json: Record<string, unknown> }> = [];
    editor.state.doc.forEach((node, pos) => {
      topBlocks.push({ pos, json: node.toJSON() });
    });
    const fromIdx = topBlocks.findIndex((b) => b.pos === fromPos);
    const toIdx = topBlocks.findIndex((b) => b.pos === target.pos);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = topBlocks.splice(fromIdx, 1);
    const adjustedTo = fromIdx < toIdx ? toIdx - 1 : toIdx;
    topBlocks.splice(target.placeAfter ? adjustedTo + 1 : adjustedTo, 0, moved);
    editor.commands.setContent({
      type: 'doc',
      content: topBlocks.map((b) => b.json),
    });
  };

  const isEmptyDoc = page.plainText.trim() === '';

  const groupedCommands = useMemo(() => {
    const map = new Map<string, SlashCommandItem[]>();
    for (const cmd of filteredCommands) {
      const list = map.get(cmd.group) ?? [];
      list.push(cmd);
      map.set(cmd.group, list);
    }
    return [...map.entries()];
  }, [filteredCommands]);

  if (!editor) return null;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onDragOver={handleContainerDragOver}
      onDrop={handleContainerDrop}
      onDragEnd={() => {
        setDraggedBlockPos(null);
        setDropIndicatorTop(null);
      }}
      style={
        {
          '--page-font':
            page.fontStyle === 'serif'
              ? 'var(--font-serif)'
              : page.fontStyle === 'mono'
                ? 'var(--font-mono)'
                : 'var(--font-body)',
        } as React.CSSProperties
      }
      className={`relative mx-auto px-6 md:px-14 pb-32 ${
        page.fullWidth ? 'max-w-full' : 'max-w-[820px]'
      }`}
    >
      {/* Left block drag & menu handle */}
      {hoveredBlock && editor.isEditable && (
        <div
          data-editor-overlay="true"
          style={{ top: `${Math.max(0, hoveredBlock.top)}px` }}
          className="hidden md:flex items-center gap-0.5 absolute left-2 z-20 transition-opacity"
        >
          <button
            type="button"
            onClick={insertBlockBelow}
            aria-label="Insert block below"
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            draggable
            onDragStart={(e) => {
              setDraggedBlockPos(hoveredBlock.pos);
              e.dataTransfer.setData('text/notion-block-pos', String(hoveredBlock.pos));
              e.dataTransfer.effectAllowed = 'move';
            }}
            onClick={() => setBlockMenuOpen((p) => !p)}
            aria-label="Drag to move or click for block menu"
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={14} />
          </button>

          {blockMenuOpen && (
            <div
              className="notion-menu-surface absolute left-0 top-full mt-1 w-52 py-1 z-40 border border-[var(--border-hairline)] text-[13px]"
              onMouseLeave={() => setBlockMenuOpen(false)}
            >
              <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                Turn into
              </div>
              {[
                { label: 'Text', action: () => turnHoveredBlockInto('paragraph') },
                { label: 'Heading 1', action: () => turnHoveredBlockInto('heading', { level: 1 }) },
                { label: 'Heading 2', action: () => turnHoveredBlockInto('heading', { level: 2 }) },
                { label: 'Bulleted list', action: () => turnHoveredBlockInto('bulletList') },
                { label: 'Numbered list', action: () => turnHoveredBlockInto('orderedList') },
                { label: 'To-do list', action: () => turnHoveredBlockInto('taskList') },
                { label: 'Callout', action: () => turnHoveredBlockInto('callout') },
                { label: 'Quote', action: () => turnHoveredBlockInto('blockquote') },
                { label: 'Code block', action: () => turnHoveredBlockInto('codeBlock') },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="w-full px-3 py-1 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                onClick={() => moveHoveredBlock('up')}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <ArrowUp size={13} className="text-[var(--text-muted)]" />
                Move up
              </button>
              <button
                type="button"
                onClick={() => moveHoveredBlock('down')}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <ArrowDown size={13} className="text-[var(--text-muted)]" />
                Move down
              </button>
              <button
                type="button"
                onClick={duplicateHoveredBlock}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--bg-hover)] text-left cursor-pointer"
              >
                <Copy size={13} className="text-[var(--text-muted)]" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={deleteHoveredBlock}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--accent-red-soft)] text-[var(--accent-red)] text-left cursor-pointer"
              >
                <Trash2 size={13} />
                Delete block
              </button>
            </div>
          )}
        </div>
      )}

      {/* Block drop indicator line */}
      {dropIndicatorTop !== null && (
        <div
          style={{ top: `${dropIndicatorTop}px` }}
          className="absolute left-6 right-6 md:left-14 md:right-14 h-[2px] bg-[var(--accent-blue)] rounded pointer-events-none z-30"
        />
      )}

      {/* Floating inline formatting toolbar */}
      {floating.visible && (
        <div
          data-editor-overlay="true"
          style={{ top: `${floating.top}px`, left: `${floating.left}px` }}
          className="notion-menu-surface absolute z-40 flex items-center gap-0.5 p-1 border border-[var(--border-hairline)]"
        >
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().toggleBold().run();
            }}
            aria-label="Bold"
            className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
              editor.isActive('bold') ? 'text-[var(--accent-blue)] bg-[var(--accent-blue-soft)]' : ''
            }`}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().toggleItalic().run();
            }}
            aria-label="Italic"
            className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
              editor.isActive('italic') ? 'text-[var(--accent-blue)] bg-[var(--accent-blue-soft)]' : ''
            }`}
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().toggleUnderline().run();
            }}
            aria-label="Underline"
            className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
              editor.isActive('underline') ? 'text-[var(--accent-blue)] bg-[var(--accent-blue-soft)]' : ''
            }`}
          >
            <UnderlineIcon size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().toggleStrike().run();
            }}
            aria-label="Strikethrough"
            className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
              editor.isActive('strike') ? 'text-[var(--accent-blue)] bg-[var(--accent-blue-soft)]' : ''
            }`}
          >
            <Strikethrough size={14} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().toggleCode().run();
            }}
            aria-label="Inline code"
            className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
              editor.isActive('code') ? 'text-[var(--accent-blue)] bg-[var(--accent-blue-soft)]' : ''
            }`}
          >
            <Code size={14} />
          </button>

          <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />

          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setColorMenu((p) => (p === 'text' ? 'none' : 'text'));
                setLinkPopover(false);
              }}
              aria-label="Text color"
              className="px-1.5 py-1 text-[12.5px] font-semibold rounded hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              A
            </button>
            {colorMenu === 'text' && (
              <div className="notion-menu-surface absolute left-0 top-full mt-1 p-2 border border-[var(--border-hairline)] w-36 z-50">
                <div className="text-[11px] text-[var(--text-muted)] mb-1 px-1">Text color</div>
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (c.value) editor.chain().focus().setColor(c.value).run();
                      else editor.chain().focus().unsetColor().run();
                      setColorMenu('none');
                    }}
                    className="w-full px-2 py-1 text-[12.5px] rounded hover:bg-[var(--bg-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <span className="font-semibold" style={{ color: c.value || 'var(--text-primary)' }}>
                      A
                    </span>
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setColorMenu((p) => (p === 'bg' ? 'none' : 'bg'));
                setLinkPopover(false);
              }}
              aria-label="Highlight color"
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <Highlighter size={14} />
            </button>
            {colorMenu === 'bg' && (
              <div className="notion-menu-surface absolute left-0 top-full mt-1 p-2 border border-[var(--border-hairline)] w-36 z-50">
                <div className="text-[11px] text-[var(--text-muted)] mb-1 px-1">Highlight</div>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (c.value) editor.chain().focus().setHighlight({ color: c.value }).run();
                      else editor.chain().focus().unsetHighlight().run();
                      setColorMenu('none');
                    }}
                    className="w-full px-2 py-1 text-[12.5px] rounded hover:bg-[var(--bg-hover)] flex items-center gap-2 text-left cursor-pointer"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-[var(--border-hairline)]"
                      style={{ backgroundColor: c.value || 'transparent' }}
                    />
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setLinkDraft(String(editor.getAttributes('link').href || ''));
                setLinkPopover((p) => !p);
                setColorMenu('none');
              }}
              aria-label="Insert link"
              className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
                editor.isActive('link') ? 'text-[var(--accent-blue)] bg-[var(--accent-blue-soft)]' : ''
              }`}
            >
              <Link2 size={14} />
            </button>
            {linkPopover && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = linkDraft.trim();
                  if (!trimmed) {
                    editor.chain().focus().unsetLink().run();
                  } else if (isValidSafeUrl(trimmed)) {
                    editor.chain().focus().setLink({ href: trimmed }).run();
                  }
                  setLinkPopover(false);
                }}
                className="notion-menu-surface absolute right-0 top-full mt-1 p-2 border border-[var(--border-hairline)] flex gap-1.5 w-64 z-50"
              >
                <input
                  type="url"
                  autoFocus
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="https://…"
                  aria-label="Link URL"
                  className="flex-1 min-w-0 px-2 py-1 text-[12px] rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-[12px] font-medium rounded bg-[var(--accent-blue)] text-white cursor-pointer"
                >
                  Apply
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Slash Command contextual menu */}
      {slash.open && (
        <div
          ref={slashMenuRef}
          data-editor-overlay="true"
          role="listbox"
          aria-label="Slash commands"
          style={{ top: `${slash.top}px`, left: `${slash.left}px` }}
          className="notion-menu-surface absolute z-50 w-[296px] max-h-[340px] overflow-y-auto p-1.5 border border-[var(--border-hairline)]"
        >
          {filteredCommands.length === 0 ? (
            <div className="px-3 py-4 text-[13px] text-[var(--text-muted)] text-center">
              No matching blocks for &ldquo;{slash.query}&rdquo;
            </div>
          ) : (
            (() => {
              let runningIdx = 0;
              return groupedCommands.map(([groupName, items]) => (
                <div key={groupName} className="mb-1.5 last:mb-0">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    {groupName}
                  </div>
                  {items.map((cmd) => {
                    const idx = runningIdx++;
                    const Icon = cmd.icon;
                    const active = idx === slash.selectedIndex;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeSlashCommand(cmd);
                        }}
                        onMouseEnter={() =>
                          setSlash((prev) => ({ ...prev, selectedIndex: idx }))
                        }
                        className={`w-full px-2.5 py-1.5 rounded flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                          active ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <span className="w-8 h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-center shrink-0 text-[var(--text-secondary)]">
                          <Icon size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-medium text-[var(--text-primary)] truncate">
                            {cmd.label}
                          </span>
                          <span className="block text-[11.5px] text-[var(--text-muted)] truncate">
                            {cmd.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ));
            })()
          )}
        </div>
      )}

      {/* TipTap editor content */}
      <EditorContent editor={editor} />

      {/* Subtle empty-page quick starters */}
      {isEmptyDoc && editor.isEditable && (
        <div className="mt-8 pt-4 border-t border-[var(--border-hairline)]">
          <div className="text-[12px] text-[var(--text-muted)] mb-2.5">Get started with</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <CheckSquare size={14} />
              To-do list
            </button>
            <button
              type="button"
              onClick={() =>
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <Table2 size={14} />
              Inline table
            </button>
            <button
              type="button"
              onClick={() =>
                updatePage(
                  page.id,
                  {
                    pageType: 'database',
                    fullWidth: true,
                    databaseConfig: createDefaultDatabaseConfig(page.title || 'Items'),
                  },
                  { immediate: true },
                )
              }
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
            >
              <Database size={14} />
              Turn into database
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
