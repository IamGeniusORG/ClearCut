"use client";

import { useState, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

type ThemeMode = "dark" | "light";

const STORAGE_KEY = "clearcut-theme";
const listeners = new Set<() => void>();

function readCurrentTheme(): ThemeMode {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      const next: ThemeMode = e.newValue === "light" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function applyTheme(next: ThemeMode): void {
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage errors in private browsing
  }
  for (const cb of listeners) cb();
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readCurrentTheme, () => "dark");
  const [hovered, setHovered] = useState(false);

  const isLight = theme === "light";
  const nextTheme: ThemeMode = isLight ? "dark" : "light";
  const label = isLight ? "Theme: Switch to Dark" : "Theme: Switch to Light";

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const startVT = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      }
    ).startViewTransition;

    if (!startVT || reducedMotion) {
      applyTheme(nextTheme);
      return;
    }

    const transition = startVT.call(document, () => {
      applyTheme(nextTheme);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 500,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Fallback already applied inside transition callback
      });
  };

  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={handleToggle}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        aria-label={label}
        title={label}
        className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        {isLight ? (
          <Moon className="h-4 w-4 transition-transform duration-300" />
        ) : (
          <Sun className="h-4 w-4 transition-transform duration-300" />
        )}
      </button>

      {hovered && (
        <div
          role="tooltip"
          className="cc-theme-tooltip pointer-events-none absolute top-full right-0 z-50 mt-2 hidden whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg sm:block"
        >
          {label}
        </div>
      )}
    </div>
  );
}
