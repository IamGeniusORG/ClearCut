"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, History, ShieldCheck } from "lucide-react";
import { ClearCutLogo } from "@/components/ClearCutLogo";
import { useSession } from "@/components/SessionProvider";
import { ThemeToggle } from "@/components/ThemeToggle";

interface SiteHeaderProps {
  subtitle?: string;
  badge?: string;
  badgeAriaLabel?: string;
  onLogoClick?: () => void;
  desktopActions?: ReactNode;
  showPrivacyBadge?: boolean;
  onHistoryClick?: () => void;
  historyActive?: boolean;
}

function GitHubMark({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

export function SiteHeader({
  subtitle = "Image Suite",
  badge,
  badgeAriaLabel,
  onLogoClick,
  desktopActions,
  showPrivacyBadge = false,
  onHistoryClick,
  historyActive = false,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const { history, historyDrawerOpen, setHistoryDrawerOpen } = useSession();
  const isPdfSuite = pathname === "/pdf" || pathname.startsWith("/pdf/");
  const isImageHub = pathname === "/image";
  const isPdfHub = pathname === "/pdf";
  const isHub = pathname === "/" || isImageHub || isPdfHub;
  const homeHref = "/";
  const backHref = isPdfSuite ? "/pdf" : "/image";
  const backLabel = isPdfSuite ? "Back to PDF tools" : "Back to tools";

  const handleHistory = () => {
    if (onHistoryClick) {
      onHistoryClick();
    } else {
      setHistoryDrawerOpen(!historyDrawerOpen);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
      <div className="cc-container flex items-center justify-between gap-2 py-2.5 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {onLogoClick ? (
            <button
              type="button"
              onClick={onLogoClick}
              title="ClearCut Home"
              className="group shrink-0 cursor-pointer rounded-xl text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <ClearCutLogo
                size={34}
                subtitle={subtitle}
                subtitleClassName="hidden text-xs text-zinc-400 sm:block"
                badge={badge}
                badgeAriaLabel={badgeAriaLabel}
              />
            </button>
          ) : (
            <Link
              href={homeHref}
              title="ClearCut Tool Hub"
              className="group shrink-0 rounded-xl text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <ClearCutLogo
                size={34}
                subtitle={subtitle}
                subtitleClassName="hidden text-xs text-zinc-400 sm:block"
                badge={badge}
                badgeAriaLabel={badgeAriaLabel}
              />
            </Link>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <nav
            aria-label="Suite switcher"
            className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900/80 p-0.5 text-[11px] font-semibold"
          >
            <Link
              href="/"
              title="Back to ClearCut landing page"
              className={`hidden rounded-md px-2.5 py-1 transition sm:inline-flex ${
                pathname === "/"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Home
            </Link>
            <Link
              href="/image"
              className={`rounded-md px-2 py-1 transition sm:px-2.5 ${
                !isPdfSuite && pathname !== "/"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Image
            </Link>
            <Link
              href="/pdf"
              className={`rounded-md px-2 py-1 transition sm:px-2.5 ${
                isPdfSuite
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              PDF
            </Link>
          </nav>

          {desktopActions}

          {showPrivacyBadge && (
            <div className="hidden items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-300 lg:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Private • Runs in your browser
            </div>
          )}

          <a
            href="https://github.com/IamGeniusORG/ClearCut"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View ClearCut on GitHub"
            title="View ClearCut on GitHub"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:px-2.5"
          >
            <GitHubMark className="h-3.5 w-3.5" />
            <span className="hidden md:inline">GitHub</span>
          </a>

          {isHub && <ThemeToggle />}

          <button
            type="button"
            onClick={handleHistory}
            aria-label="Open Session History"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:px-3 ${
              historyActive || historyDrawerOpen
                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
            }`}
          >
            <History className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">History</span>
            {history.length > 0 && (
              <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                {history.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {isHub && pathname !== "/" && (
        <div className="border-t border-zinc-800/60 bg-zinc-950/70 sm:hidden">
          <div className="cc-container flex items-center py-1.5">
            <Link
              href="/"
              className="group inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              <ArrowLeft className="h-3 w-3 text-emerald-400" />
              Back to home
            </Link>
          </div>
        </div>
      )}

      {!isHub && (
        <div className="border-t border-zinc-800/60 bg-zinc-950/70">
          <div className="cc-container flex items-center py-2">
            <Link
              href={backHref}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:bg-zinc-900 hover:text-emerald-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-400 transition-transform group-hover:-translate-x-0.5" />
              {backLabel}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
