"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, History, ShieldCheck } from "lucide-react";
import { ClearCutLogo } from "@/components/ClearCutLogo";
import { useSession } from "@/components/SessionProvider";

interface SiteHeaderProps {
  subtitle?: string;
  onLogoClick?: () => void;
  desktopActions?: ReactNode;
  showPrivacyBadge?: boolean;
  onHistoryClick?: () => void;
  historyActive?: boolean;
}

export function SiteHeader({
  subtitle = "Enter. Cut. Leave.",
  onLogoClick,
  desktopActions,
  showPrivacyBadge = false,
  onHistoryClick,
  historyActive = false,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const { history, historyDrawerOpen, setHistoryDrawerOpen } = useSession();
  const isHome = pathname === "/";

  const handleHistory = () => {
    if (onHistoryClick) {
      onHistoryClick();
    } else {
      setHistoryDrawerOpen(!historyDrawerOpen);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onLogoClick ? (
            <button
              type="button"
              onClick={onLogoClick}
              title="ClearCut Home"
              className="group shrink-0 cursor-pointer rounded-xl text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <ClearCutLogo size={36} subtitle={subtitle} />
            </button>
          ) : (
            <Link
              href="/"
              title="ClearCut Tool Hub"
              className="group shrink-0 rounded-xl text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <ClearCutLogo size={36} subtitle={subtitle} />
            </Link>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {desktopActions}

          {showPrivacyBadge && (
            <div className="hidden items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-300 lg:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Private • Runs in your browser
            </div>
          )}

          <button
            type="button"
            onClick={handleHistory}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition sm:px-3 ${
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

      {!isHome && (
        <div className="border-t border-zinc-800/60 bg-zinc-950/70">
          <div className="mx-auto flex max-w-7xl items-center px-4 py-2 sm:px-6">
            <Link
              href="/"
              className="group inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:bg-zinc-900 hover:text-emerald-300"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-400 transition-transform group-hover:-translate-x-0.5" />
              Back to tools
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
