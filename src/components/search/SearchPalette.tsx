import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownLeft,
  Database,
  FilePlus2,
  FileText,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { buildSearchSnippet, formatRelativeTime } from '../../lib/editorText';
import { useWorkspace } from '../../stores/WorkspaceContext';

interface SearchEntry {
  id: string;
  kind: 'page' | 'row' | 'action';
  title: string;
  subtitle: string;
  icon?: string;
  onSelect: () => void;
}

export function SearchPalette() {
  const {
    searchOpen,
    setSearchOpen,
    activePages,
    rows,
    recentPageIds,
    openPage,
    createPage,
    openSettings,
    resolvedTheme,
    setTheme,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  const entries = useMemo<SearchEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchEntry[] = [];

    if (!q) {
      // Recent pages first
      const byId = new Map(activePages.map((p) => [p.id, p]));
      const recents = recentPageIds
        .map((id) => byId.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      const others = activePages.filter((p) => !recentPageIds.includes(p.id));
      for (const p of [...recents, ...others].slice(0, 6)) {
        list.push({
          id: `p_${p.id}`,
          kind: 'page',
          title: p.title || 'Untitled',
          subtitle: `${p.pageType === 'database' ? 'Database' : 'Page'} · ${formatRelativeTime(p.updatedAt)}`,
          icon: p.icon,
          onSelect: () => {
            openPage(p.id);
            setSearchOpen(false);
          },
        });
      }
    } else {
      // Title matches ranked ahead of body matches
      const titleMatches = activePages.filter((p) => p.title.toLowerCase().includes(q));
      const bodyMatches = activePages.filter(
        (p) => !p.title.toLowerCase().includes(q) && p.plainText.toLowerCase().includes(q),
      );
      for (const p of [...titleMatches, ...bodyMatches].slice(0, 8)) {
        list.push({
          id: `p_${p.id}`,
          kind: 'page',
          title: p.title || 'Untitled',
          subtitle: p.plainText.toLowerCase().includes(q)
            ? buildSearchSnippet(p.plainText, q, 38)
            : `${p.section} · ${formatRelativeTime(p.updatedAt)}`,
          icon: p.icon,
          onSelect: () => {
            openPage(p.id);
            setSearchOpen(false);
          },
        });
      }

      // Database row matches
      const dbMap = new Map(activePages.map((p) => [p.id, p]));
      const matchingRows = rows
        .filter(
          (r) =>
            dbMap.has(r.databaseId) &&
            (r.title.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q)),
        )
        .slice(0, 5);
      for (const r of matchingRows) {
        const parentDb = dbMap.get(r.databaseId)!;
        list.push({
          id: `r_${r.id}`,
          kind: 'row',
          title: r.title || 'Untitled item',
          subtitle: `In ${parentDb.title || 'Database'}`,
          icon: '◆',
          onSelect: () => {
            openPage(parentDb.id);
            setSearchOpen(false);
          },
        });
      }
    }

    // Quick actions
    const actions: SearchEntry[] = [
      {
        id: 'act_new_page',
        kind: 'action',
        title: 'New page',
        subtitle: 'Create a blank document in Private',
        onSelect: () => {
          createPage({ pageType: 'doc', section: 'private' });
          setSearchOpen(false);
        },
      },
      {
        id: 'act_new_db',
        kind: 'action',
        title: 'New database',
        subtitle: 'Create a table, board, gallery & calendar',
        onSelect: () => {
          createPage({ pageType: 'database', title: 'Untitled Database', section: 'private' });
          setSearchOpen(false);
        },
      },
      {
        id: 'act_theme',
        kind: 'action',
        title: resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        subtitle: 'Toggle workspace color appearance',
        onSelect: () => {
          setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
          setSearchOpen(false);
        },
      },
      {
        id: 'act_settings',
        kind: 'action',
        title: 'Open settings',
        subtitle: 'Account, appearance, workspace & trash',
        onSelect: () => {
          openSettings('account');
          setSearchOpen(false);
        },
      },
    ];

    const matchedActions = q
      ? actions.filter(
          (a) => a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q),
        )
      : actions;

    return [...list, ...matchedActions];
  }, [
    activePages,
    createPage,
    openPage,
    openSettings,
    query,
    recentPageIds,
    resolvedTheme,
    rows,
    setSearchOpen,
    setTheme,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!searchOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (entries.length === 0 ? 0 : (i + 1) % entries.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) =>
        entries.length === 0 ? 0 : (i - 1 + entries.length) % entries.length,
      );
    } else if (e.key === 'Enter' && entries[selectedIndex]) {
      e.preventDefault();
      entries[selectedIndex].onSelect();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4 bg-black/35"
      role="dialog"
      aria-modal="true"
      aria-label="Search workspace"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="notion-menu-surface w-full max-w-[600px] border border-[var(--border-hairline)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-hairline)]">
          <Search size={17} className="text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, database items, or actions…"
            aria-label="Search query"
            className="flex-1 min-w-0 bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="text-[11.5px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 rounded border border-[var(--border-hairline)] cursor-pointer"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-2">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">
              No results found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            entries.map((entry, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={entry.onSelect}
                  className={`w-full px-3 py-2 rounded-md flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="w-6 h-6 flex items-center justify-center shrink-0 text-[var(--text-muted)] text-[15px]">
                    {entry.kind === 'page' ? (
                      entry.icon || <FileText size={15} />
                    ) : entry.kind === 'row' ? (
                      <Database size={14} />
                    ) : entry.id === 'act_new_page' ? (
                      <FilePlus2 size={15} />
                    ) : entry.id === 'act_new_db' ? (
                      <Database size={15} />
                    ) : entry.id === 'act_theme' ? (
                      resolvedTheme === 'dark' ? (
                        <Sun size={15} />
                      ) : (
                        <Moon size={15} />
                      )
                    ) : (
                      <Settings size={15} />
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] font-medium truncate">
                      {entry.title}
                    </span>
                    <span className="block text-[12px] text-[var(--text-muted)] truncate">
                      {entry.subtitle}
                    </span>
                  </span>
                  {isSelected && (
                    <CornerDownLeft size={13} className="text-[var(--text-muted)] shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
