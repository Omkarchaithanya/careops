import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowUpRight,
  BookOpenText,
  BriefcaseBusiness,
  Check,
  Command as CommandIcon,
  Globe2,
  History,
  LayoutList,
  Layers3,
  Menu,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useTheme } from "@/contexts/ThemeContext";
import type { ResearchAnswer } from "@shared/research";
import type { WorkspacePage } from "./workspace-types";

const sections = [
  { page: "research", href: "/", label: "Research", icon: Search },
  {
    page: "industries",
    href: "/industries",
    label: "Service playbooks",
    icon: Layers3,
  },
  {
    page: "work",
    href: "/work",
    label: "Planning queue",
    icon: BriefcaseBusiness,
  },
  { page: "history", href: "/history", label: "This session", icon: History },
  {
    page: "sources",
    href: "/sources",
    label: "Source policy",
    icon: BookOpenText,
  },
  { page: "setup", href: "/setup", label: "Sign-in & setup", icon: ShieldCheck },
] as const;

export default function WorkspaceShell({
  page,
  history,
  savedCount,
  pending,
  onOpen,
  onNew,
  density,
  toggleDensity,
  signedIn,
  onSignIn,
  children,
}: {
  page: WorkspacePage;
  history: ResearchAnswer[];
  savedCount: number;
  pending: boolean;
  onOpen: (answer: ResearchAnswer) => void;
  onNew: () => void;
  density: "comfortable" | "compact";
  toggleDensity: () => void;
  signedIn: boolean;
  onSignIn: () => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [, navigate] = useLocation();
  const { theme, toggleTheme } = useTheme();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(v => !v);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    setMobileOpen(false);
  }, [page]);
  const goto = (href: string) => {
    navigate(href);
    setPaletteOpen(false);
    setMobileOpen(false);
  };
  const sidebar = (
    <>
      <Link
        href="/"
        className="desk-brand"
        onClick={() => setMobileOpen(false)}
      >
        <span className="brand-symbol">
          <img src="/careops-mark.svg" alt="" />
        </span>
        <span>
          careops<span className="brand-period">.</span>
          <small>THE BPO WORKSPACE</small>
        </span>
      </Link>
      <button
        type="button"
        className="new-research"
        onClick={() => {
          onNew();
          goto("/");
        }}
        disabled={pending}
      >
        <Plus size={18} /> New research
      </button>
      <div className="nav-eyebrow">WORKSPACE</div>
      <nav aria-label="Workspace navigation">
        {sections.map(({ page: key, href, label, icon: Icon }) => (
          <Link
            key={key}
            href={href}
            className={`desk-nav-link ${page === key ? "active" : ""}`}
            aria-current={page === key ? "page" : undefined}
            onClick={() => setMobileOpen(false)}
          >
            <Icon size={18} />
            <span>{label}</span>
            {key === "history" && history.length > 0 && (
              <span className="nav-counter">{history.length}</span>
            )}
            {page === key && <span className="nav-indicator" />}
          </Link>
        ))}
      </nav>
      <div className="sidebar-collection">
        <span className="nav-eyebrow">YOUR RESEARCH</span>
        <div>
          <span className="small-square" />
          <span>Saved this session</span>
          <strong>{savedCount}</strong>
        </div>
        <p>
          Keep the evidence.
          <br />
          Not the guesswork.
        </p>
      </div>
      <div className="sidebar-bottom">
        <div className="sidebar-source-note">
          <ShieldCheck size={20} />
          <strong>Evidence, not invention.</strong>
          <p>Freshly retrieved public sources. No dummy findings.</p>
          <Link href="/sources" onClick={() => setMobileOpen(false)}>
            How verification works <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="workspace-identity">
          <span className="workspace-icon">
            <Globe2 size={18} />
          </span>
          <span>
            <strong>Public workspace</strong>
            <small>United States + India</small>
          </span>
          <Check size={15} />
        </div>
      </div>
    </>
  );
  return (
    <div className={`research-app density-${density}`}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <aside className="desk-sidebar" aria-label="CareOps">
        {sidebar}
      </aside>
      <div className="desk-body">
        <header className="desk-header">
          <div className="header-location">
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  className="icon-button mobile-menu-button"
                  aria-label="Open workspace navigation"
                >
                  <Menu size={20} />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="drawer-overlay" />
                <Dialog.Content className="mobile-sidebar">
                  <Dialog.Title className="sr-only">
                    Workspace navigation
                  </Dialog.Title>
                  <Dialog.Description className="sr-only">
                    Navigate public-source research and authenticated durable planning.
                  </Dialog.Description>
                  <Dialog.Close asChild>
                    <button
                      className="drawer-close"
                      aria-label="Close navigation"
                    >
                      <X size={20} />
                    </button>
                  </Dialog.Close>
                  {sidebar}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{sections.find(s => s.page === page)?.label}</strong>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="workspace-search"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search workspace or navigate, Control or Command K"
            >
              <Search size={16} />
              <span>Search workspace</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              type="button"
              className="icon-button density-toggle"
              onClick={toggleDensity}
              aria-label={`Switch to ${density === "comfortable" ? "compact" : "comfortable"} evidence density`}
              title={`Evidence density: ${density}`}
            >
              <LayoutList size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} appearance`}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            {signedIn ? (
              <span className="header-access">Manus account connected</span>
            ) : (
              <button
                type="button"
                className="secondary-button header-sign-in"
                onClick={onSignIn}
              >
                Sign in with Manus
              </button>
            )}
          </div>
        </header>
        <main id="main-content" className="desk-main" tabIndex={-1}>
          {children}
        </main>
        <footer className="desk-footer">
          <span>
            <img src="/careops-mark.svg" alt="" /> Built around evidence.
            Designed for better handoffs.
          </span>
          <Link href="/sources">
            Public-source limits apply <ArrowUpRight size={12} />
          </Link>
        </footer>
      </div>
      <Dialog.Root open={paletteOpen} onOpenChange={setPaletteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="palette-overlay" />
          <Dialog.Content className="palette-content">
            <Dialog.Title className="sr-only">
              Search your workspace
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              Navigate sections or open actual research from this session. This
              does not search the web.
            </Dialog.Description>
            <Command>
              <CommandInput placeholder="Find a page or a recent research question…" />
              <CommandList>
                <CommandEmpty>
                  No matching page or session research.
                </CommandEmpty>
                <CommandGroup heading="Navigate">
                  {sections.map(({ label, href, icon: Icon }) => (
                    <CommandItem
                      key={href}
                      value={label}
                      onSelect={() => goto(href)}
                    >
                      <Icon size={17} />
                      {label}
                      <ArrowUpRight size={14} className="palette-arrow" />
                    </CommandItem>
                  ))}
                </CommandGroup>
                {history.length > 0 && (
                  <CommandGroup heading="Actual results · this session">
                    {history.map(answer => (
                      <CommandItem
                        key={answer.id}
                        value={`${answer.question} ${answer.country} ${answer.id}`}
                        onSelect={() => {
                          onOpen(answer);
                          goto("/history");
                        }}
                      >
                        <History size={16} />
                        <span className="palette-question">
                          {answer.question}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </CommandList>
              <div className="palette-footer">
                <CommandIcon size={13} /> Workspace navigation only. No paid
                search.
                <Dialog.Close asChild>
                  <button type="button">Esc</button>
                </Dialog.Close>
              </div>
            </Command>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
