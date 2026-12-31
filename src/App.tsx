import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { AuthScreen } from './components/shell/AuthScreen';
import { HomeView } from './components/shell/HomeView';
import { InboxView } from './components/shell/InboxView';
import { TopBar } from './components/shell/TopBar';
import { Sidebar } from './components/sidebar/Sidebar';
import { PageHeader } from './components/page/PageHeader';
import { NotionEditor } from './components/editor/NotionEditor';
import { DatabaseWorkspace } from './components/database/DatabaseWorkspace';
import { CommentsPanel } from './components/comments/CommentsPanel';
import { SearchPalette } from './components/search/SearchPalette';
import { SettingsModal } from './components/settings/SettingsModal';
import { WorkspaceProvider, useWorkspace } from './stores/WorkspaceContext';

function WorkspaceShell() {
  const {
    authMode,
    route,
    activePage,
    sidebarOpen,
    mobileDrawerOpen,
    setMobileDrawerOpen,
  } = useWorkspace();

  if (authMode === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-muted)] text-[14px]">
        Loading workspace…
      </div>
    );
  }

  if (authMode === 'signed-out') {
    return <AuthScreen />;
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop sidebar */}
      {sidebarOpen && (
        <div className="hidden md:flex h-full shrink-0">
          <Sidebar />
        </div>
      )}

      {/* Mobile drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-black/40"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div className="w-[280px] max-w-[82vw] h-full" onClick={(e) => e.stopPropagation()}>
            <Sidebar onCloseMobile={() => setMobileDrawerOpen(false)} />
          </div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <TopBar />

        <div className="flex-1 min-h-0 flex overflow-hidden">
          <main className="flex-1 min-w-0 overflow-y-auto">
            {route.kind === 'home' && <HomeView />}
            {route.kind === 'inbox' && <InboxView />}
            {route.kind === 'page' && activePage && (
              <>
                <PageHeader page={activePage} />
                {activePage.pageType === 'database' ? (
                  <DatabaseWorkspace page={activePage} />
                ) : (
                  <NotionEditor page={activePage} />
                )}
              </>
            )}
            {route.kind === 'page' && !activePage && (
              <div className="py-24 text-center text-[14px] text-[var(--text-muted)]">
                This page could not be found or was moved to Trash.
              </div>
            )}
          </main>

          {activePage && <CommentsPanel pageId={activePage.id} />}
        </div>
      </div>

      <SearchPalette />
      <SettingsModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <WorkspaceShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
