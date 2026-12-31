import { useState } from 'react';
import {
  Bell,
  Building2,
  Database,
  Globe,
  Palette,
  RotateCcw,
  Shield,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../stores/WorkspaceContext';
import type { FontStyle, SettingsTab, ThemeMode } from '../../types/workspace';

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof User }> = [
  { id: 'account', label: 'My account', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'language', label: 'Language', icon: Globe },
  { id: 'workspace', label: 'Workspace', icon: Building2 },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'privacy', label: 'Data & privacy', icon: Database },
  { id: 'trash', label: 'Trash', icon: Trash2 },
];

export function SettingsModal() {
  const {
    settingsOpen,
    settingsTab,
    openSettings,
    closeSettings,
    authMode,
    profile,
    activeWorkspace,
    archivedPages,
    pages,
    rows,
    theme,
    setTheme,
    updateProfile,
    renameWorkspace,
    restorePage,
    deletePagePermanently,
    signOut,
    importWorkspaceJson,
    resetDemoData,
    notify,
  } = useWorkspace();

  const [displayNameDraft, setDisplayNameDraft] = useState(profile?.displayName || '');
  const [wsNameDraft, setWsNameDraft] = useState(activeWorkspace?.name || '');

  if (!settingsOpen || !profile) return null;

  const handleExportAll = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspace: activeWorkspace,
      pages,
      rows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'notion-mirror-export.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Workspace JSON exported', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importWorkspaceJson(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace settings"
      onClick={closeSettings}
    >
      <div
        className="notion-menu-surface w-full max-w-[820px] h-[560px] max-h-[86vh] flex flex-col sm:flex-row overflow-hidden border border-[var(--border-hairline)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left nav */}
        <nav
          aria-label="Settings sections"
          className="w-full sm:w-[210px] shrink-0 bg-[var(--bg-sidebar)] border-b sm:border-b-0 sm:border-r border-[var(--border-hairline)] p-3 overflow-x-auto sm:overflow-y-auto"
        >
          <div className="text-[11.5px] font-semibold text-[var(--text-muted)] px-2 mb-2 hidden sm:block">
            Settings
          </div>
          <div className="flex sm:flex-col gap-0.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => openSettings(tab.id)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-[13px] whitespace-nowrap text-left cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <Icon size={14} className="text-[var(--text-muted)] shrink-0" />
                  {tab.label}
                  {tab.id === 'trash' && archivedPages.length > 0 && (
                    <span className="ml-auto text-[11px] text-[var(--text-muted)] tabular-nums">
                      {archivedPages.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Content */}
        <div className="flex-1 flex flex-col min-w-0 bg-[var(--bg-canvas)]">
          <div className="h-[46px] px-5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <h2 className="text-[15px] font-semibold">
              {TABS.find((t) => t.id === settingsTab)?.label || 'Settings'}
            </h2>
            <button
              type="button"
              onClick={closeSettings}
              aria-label="Close settings"
              className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6 text-[13.5px]">
            {(settingsTab === 'account' || settingsTab === 'profile') && (
              <>
                <div className="space-y-2">
                  <div className="font-medium">Profile</div>
                  <div className="text-[12.5px] text-[var(--text-muted)]">
                    {authMode === 'firebase'
                      ? `Signed in with Google (${profile.email})`
                      : 'Local preview mode — changes persist in this browser'}
                  </div>
                  <div className="flex gap-2 max-w-md pt-1">
                    <input
                      type="text"
                      value={displayNameDraft}
                      onChange={(e) => setDisplayNameDraft(e.target.value)}
                      placeholder={profile.displayName}
                      aria-label="Display name"
                      className="flex-1 px-3 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!displayNameDraft.trim()) return;
                        updateProfile({ displayName: displayNameDraft.trim() });
                        notify('Profile updated', 'success');
                      }}
                      className="px-3.5 py-1.5 rounded bg-[var(--accent-blue)] text-white font-medium cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <div className="pt-4 border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => {
                      closeSettings();
                      void signOut();
                    }}
                    className="px-3.5 py-1.5 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[13px] cursor-pointer"
                  >
                    Log out
                  </button>
                </div>
              </>
            )}

            {settingsTab === 'appearance' && (
              <>
                <div>
                  <div className="font-medium mb-1">Theme</div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] mb-3">
                    Choose how Notion Mirror looks on this device.
                  </p>
                  <div className="grid grid-cols-3 gap-2 max-w-sm">
                    {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setTheme(mode);
                          updateProfile({ theme: mode });
                        }}
                        className={`py-2.5 px-3 rounded border text-[13px] capitalize transition-colors cursor-pointer ${
                          theme === mode
                            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-medium'
                            : 'border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-4 border-t border-[var(--border-hairline)]">
                  <div className="font-medium mb-1">Default page font</div>
                  <div className="grid grid-cols-3 gap-2 max-w-sm mt-2">
                    {(['sans', 'serif', 'mono'] as FontStyle[]).map((font) => (
                      <button
                        key={font}
                        type="button"
                        onClick={() => updateProfile({ defaultFont: font })}
                        className={`py-2.5 px-3 rounded border text-[13px] capitalize cursor-pointer ${
                          profile.defaultFont === font
                            ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-medium'
                            : 'border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {font === 'sans' ? 'Default' : font}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {settingsTab === 'notifications' && (
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <div className="font-medium">Activity notifications</div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                    Record new comments and updates inside your workspace Inbox.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={profile.notificationsEnabled}
                  onChange={(e) => updateProfile({ notificationsEnabled: e.target.checked })}
                />
              </label>
            )}

            {settingsTab === 'language' && (
              <div className="max-w-xs">
                <label htmlFor="pref-lang" className="block font-medium mb-1.5">
                  Display language
                </label>
                <select
                  id="pref-lang"
                  value={profile.language}
                  onChange={(e) => {
                    updateProfile({ language: e.target.value });
                    notify('Language preference saved', 'success');
                  }}
                  className="w-full px-3 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)]"
                >
                  <option value="English">English</option>
                  <option value="Español">Español</option>
                  <option value="Français">Français</option>
                  <option value="Deutsch">Deutsch</option>
                  <option value="日本語">日本語</option>
                </select>
              </div>
            )}

            {settingsTab === 'workspace' && (
              <div className="space-y-3 max-w-md">
                <label htmlFor="ws-name" className="block font-medium">
                  Workspace name
                </label>
                <div className="flex gap-2">
                  <input
                    id="ws-name"
                    type="text"
                    value={wsNameDraft}
                    onChange={(e) => setWsNameDraft(e.target.value)}
                    placeholder={activeWorkspace?.name}
                    className="flex-1 px-3 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-input)] outline-none focus:border-[var(--accent-blue)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!wsNameDraft.trim()) return;
                      renameWorkspace(wsNameDraft.trim());
                      notify('Workspace renamed', 'success');
                    }}
                    className="px-3.5 py-1.5 rounded bg-[var(--accent-blue)] text-white font-medium cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            {settingsTab === 'members' && (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-md">
                <div className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium">{profile.displayName}</div>
                    <div className="text-[12px] text-[var(--text-muted)]">{profile.email}</div>
                  </div>
                  <span className="text-[12px] text-[var(--text-secondary)]">Owner</span>
                </div>
              </div>
            )}

            {settingsTab === 'security' && (
              <div className="space-y-3">
                <div className="font-medium">Access &amp; isolation</div>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {authMode === 'firebase'
                    ? 'Cloud workspaces are protected by per-user security rules enforcing verified Google authentication and strict owner isolation on all pages, rows, comments, and activity.'
                    : 'Local preview mode stores data strictly inside your browser storage. Sign in with Google to enable private cloud sync.'}
                </p>
              </div>
            )}

            {settingsTab === 'privacy' && (
              <div className="space-y-4">
                <div>
                  <div className="font-medium mb-1">Export workspace</div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] mb-2.5">
                    Download all pages and database items as a structured JSON archive.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportAll}
                      className="px-3.5 py-1.5 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[13px] cursor-pointer"
                    >
                      Export JSON
                    </button>
                    <label className="px-3.5 py-1.5 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[13px] cursor-pointer inline-flex items-center">
                      Import JSON
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleImportJson}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                {authMode === 'demo' && (
                  <div className="pt-4 border-t border-[var(--border-hairline)]">
                    <div className="font-medium mb-1">Reset local preview</div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] mb-2.5">
                      Restore the starter pages and sample database items.
                    </p>
                    <button
                      type="button"
                      onClick={resetDemoData}
                      className="px-3.5 py-1.5 rounded border border-[var(--accent-red)]/40 text-[var(--accent-red)] hover:bg-[var(--accent-red-soft)] text-[13px] cursor-pointer"
                    >
                      Reset starter data
                    </button>
                  </div>
                )}
              </div>
            )}

            {settingsTab === 'trash' && (
              <div>
                {archivedPages.length === 0 ? (
                  <div className="py-12 text-center text-[var(--text-muted)]">
                    Trash is empty.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-md">
                    {archivedPages.map((p) => (
                      <div key={p.id} className="p-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 min-w-0">
                          <span>{p.icon || '📄'}</span>
                          <span className="truncate font-medium">{p.title || 'Untitled'}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => restorePage(p.id)}
                            className="px-2.5 py-1 text-[12px] rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw size={12} />
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePagePermanently(p.id)}
                            className="px-2.5 py-1 text-[12px] rounded text-[var(--accent-red)] hover:bg-[var(--accent-red-soft)] cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
