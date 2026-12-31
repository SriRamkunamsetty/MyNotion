import type { Editor } from '@tiptap/react';
import {
  AlertCircle,
  Bookmark,
  CheckSquare,
  ChevronRight,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Minus,
  Paperclip,
  Quote,
  RefreshCw,
  Sigma,
  Table2,
  Type,
  Video,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { GENERATED_COVERS } from '../../constants/assets';

export interface SlashCommandItem {
  id: string;
  group: 'Basic blocks' | 'Media & embeds' | 'Advanced blocks';
  label: string;
  description: string;
  keywords: string[];
  icon: ComponentType<{ size?: number; className?: string }>;
  run: (editor: Editor) => void;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'text',
    group: 'Basic blocks',
    label: 'Text',
    description: 'Plain paragraph writing block.',
    keywords: ['paragraph', 'plain', 'p'],
    icon: Type,
    run: (editor) => editor.chain().focus().setParagraph().run(),
  },
  {
    id: 'h1',
    group: 'Basic blocks',
    label: 'Heading 1',
    description: 'Big section heading.',
    keywords: ['h1', 'title', 'large'],
    icon: Heading1,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    group: 'Basic blocks',
    label: 'Heading 2',
    description: 'Medium section heading.',
    keywords: ['h2', 'subtitle'],
    icon: Heading2,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    group: 'Basic blocks',
    label: 'Heading 3',
    description: 'Small section heading.',
    keywords: ['h3', 'subheading'],
    icon: Heading3,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'bullet',
    group: 'Basic blocks',
    label: 'Bulleted list',
    description: 'Create a simple bulleted list.',
    keywords: ['ul', 'unordered', 'list', 'dots'],
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'numbered',
    group: 'Basic blocks',
    label: 'Numbered list',
    description: 'Create a list with numbering.',
    keywords: ['ol', 'ordered', 'list', 'numbers'],
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'todo',
    group: 'Basic blocks',
    label: 'To-do list',
    description: 'Track tasks with checkboxes.',
    keywords: ['checkbox', 'task', 'check'],
    icon: CheckSquare,
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'toggle',
    group: 'Basic blocks',
    label: 'Toggle list',
    description: 'Expand and hide nested content.',
    keywords: ['collapse', 'disclosure', 'dropdown', 'accordion'],
    icon: ChevronRight,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'toggle',
          attrs: { summary: 'Toggle section', open: true },
          content: [{ type: 'paragraph' }],
        })
        .run(),
  },
  {
    id: 'quote',
    group: 'Basic blocks',
    label: 'Quote',
    description: 'Capture a pull quote or citation.',
    keywords: ['blockquote', 'cite'],
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'divider',
    group: 'Basic blocks',
    label: 'Divider',
    description: 'Visually divide sections.',
    keywords: ['hr', 'line', 'separator'],
    icon: Minus,
    run: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'callout',
    group: 'Basic blocks',
    label: 'Callout',
    description: 'Make key notes stand out.',
    keywords: ['note', 'info', 'highlight', 'alert'],
    icon: AlertCircle,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'callout',
          attrs: { emoji: '💡', tone: 'default' },
          content: [{ type: 'paragraph' }],
        })
        .run(),
  },
  {
    id: 'code',
    group: 'Advanced blocks',
    label: 'Code block',
    description: 'Capture a formatted code snippet.',
    keywords: ['pre', 'snippet', 'typescript', 'js'],
    icon: Code2,
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'table',
    group: 'Advanced blocks',
    label: 'Table',
    description: 'Insert a 3×3 inline table.',
    keywords: ['grid', 'rows', 'columns'],
    icon: Table2,
    run: (editor) =>
      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: 'equation',
    group: 'Advanced blocks',
    label: 'Block equation',
    description: 'Display a math expression.',
    keywords: ['math', 'latex', 'formula'],
    icon: Sigma,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({ type: 'equation', attrs: { latex: '' } })
        .run(),
  },
  {
    id: 'toc',
    group: 'Advanced blocks',
    label: 'Table of contents',
    description: 'Live outline of page headings.',
    keywords: ['outline', 'headings', 'toc'],
    icon: ListTree,
    run: (editor) =>
      editor.chain().focus().insertContent({ type: 'tableOfContents' }).run(),
  },
  {
    id: 'synced',
    group: 'Advanced blocks',
    label: 'Synced block',
    description: 'Reusable content container.',
    keywords: ['sync', 'reuse', 'shared'],
    icon: RefreshCw,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'syncedBlock',
          attrs: { sourceLabel: 'Synced block' },
          content: [{ type: 'paragraph' }],
        })
        .run(),
  },
  {
    id: 'breadcrumb',
    group: 'Advanced blocks',
    label: 'Breadcrumb',
    description: 'Show current page hierarchy.',
    keywords: ['path', 'nav'],
    icon: Link2,
    run: (editor) =>
      editor.chain().focus().insertContent({ type: 'breadcrumbBlock' }).run(),
  },
  {
    id: 'image',
    group: 'Media & embeds',
    label: 'Image',
    description: 'Insert an editorial image block.',
    keywords: ['photo', 'picture', 'media'],
    icon: ImageIcon,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .setImage({
          src: GENERATED_COVERS.studio,
          alt: 'Minimalist architect desk',
        })
        .run(),
  },
  {
    id: 'bookmark',
    group: 'Media & embeds',
    label: 'Web bookmark',
    description: 'Save a link preview card.',
    keywords: ['link', 'url', 'embed', 'preview'],
    icon: Bookmark,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'bookmark',
          attrs: { url: '', title: '', description: '' },
        })
        .run(),
  },
  {
    id: 'video',
    group: 'Media & embeds',
    label: 'Video embed',
    description: 'Embed YouTube or Vimeo.',
    keywords: ['youtube', 'vimeo', 'movie'],
    icon: Video,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({ type: 'videoEmbed', attrs: { url: '' } })
        .run(),
  },
  {
    id: 'file',
    group: 'Media & embeds',
    label: 'File attachment',
    description: 'Attach a document reference.',
    keywords: ['upload', 'pdf', 'attachment'],
    icon: Paperclip,
    run: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({ type: 'fileAttachment', attrs: { fileName: '', fileSize: '' } })
        .run(),
  },
];
