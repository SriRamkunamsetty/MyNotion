import { ArrowRight, BookOpen, CheckSquare, Database, Lock, Moon, Sun } from 'lucide-react';
import { GENERATED_COVERS } from '../../constants/assets';
import { useWorkspace } from '../../stores/WorkspaceContext';

export function AuthScreen() {
  const { signInGoogle, isSigningIn, enterDemoMode, resolvedTheme, setTheme } = useWorkspace();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Minimal 3-zone top bar */}
      <header className="h-[56px] px-6 md:px-10 border-b border-[var(--border-hairline)] flex items-center justify-between gap-8">
        <span className="text-[16px] font-bold tracking-tight whitespace-nowrap shrink-0">
          Notion Mirror
        </span>
        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)]">
          <a href="#features" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
            Workspace
          </a>
          <a href="#features" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
            Block editor
          </a>
          <a href="#features" className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0">
            Databases
          </a>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="p-2 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] transition-colors cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={enterDemoMode}
            className="px-3.5 py-1.5 text-[13px] font-medium rounded bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open workspace
          </button>
        </div>
      </header>

      {/* Main editorial sign-in split */}
      <main className="flex-1 flex items-center justify-center px-6 py-12 md:py-16">
        <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-2 gap-12 items-stretch">
          <div className="flex flex-col justify-center">
            <p className="text-[13px] text-[var(--text-muted)] mb-3">
              Connected notes, structured docs, and flexible databases
            </p>
            <h1 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold tracking-tight leading-[1.12] text-balance mb-5">
              Think clearly in one calm workspace.
            </h1>
            <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed max-w-[46ch] mb-8">
              Organize hierarchical pages, write with a structured block editor and slash commands,
              and track work across Table, Board, Gallery, Calendar, and List views.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-md">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={signInGoogle}
                className="flex-1 flex items-center justify-center gap-2.5 px-4 py-2.5 text-[14px] font-medium rounded-md bg-[var(--accent-blue)] text-white hover:bg-[var(--accent-blue-hover)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock size={15} />
                {isSigningIn ? 'Signing in…' : 'Continue with Google'}
              </button>
              <button
                type="button"
                onClick={enterDemoMode}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-[14px] font-medium rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Try local preview
                <ArrowRight size={15} />
              </button>
            </div>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">
              Google sign-in enables private cloud persistence across sessions. Local preview saves directly in your browser.
            </p>
          </div>

          <div className="hidden lg:flex flex-col border border-[var(--border-hairline)] rounded-lg overflow-hidden bg-[var(--bg-surface)]">
            <div className="h-[190px] w-full overflow-hidden bg-[var(--bg-elevated)] relative">
              <img
                src={GENERATED_COVERS.architecture}
                alt="Minimalist travertine architectural corridor"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight mb-2">Getting Started</h2>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mb-4">
                  Type <code className="px-1.5 py-0.5 rounded bg-[var(--bg-code)] font-mono text-[12px]">/</code> for blocks, select text to format inline, and drag blocks to rearrange your thinking.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[var(--border-hairline)] text-[12px] text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <BookOpen size={14} className="text-[var(--text-muted)]" />
                  <span>Nested pages</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckSquare size={14} className="text-[var(--text-muted)]" />
                  <span>Rich blocks</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Database size={14} className="text-[var(--text-muted)]" />
                  <span>5 DB views</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer
        id="features"
        className="px-6 md:px-10 py-5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4 text-[12px] text-[var(--text-muted)]"
      >
        <span>Notion Mirror</span>
        <span>Light &amp; dark themes · Keyboard-first search · Real-time autosave</span>
      </footer>
    </div>
  );
}
