"use client";

import { useCallback, useState } from "react";
import { Lock, Unlock } from "lucide-react";
import { BatchShell } from "@/components/BatchShell";
import { getToolById } from "@/lib/tools-registry";
import { runResize } from "@/lib/image-ops/client";
import type { OutputFormat, ResizeSettings } from "@/types/studio";

const RESIZE_TOOL = getToolById("resize");

const SIZE_PRESETS = [
  { label: "HD 1280px", width: 1280, height: 0 },
  { label: "Full HD 1920px", width: 1920, height: 0 },
  { label: "Square 1080", width: 1080, height: 1080 },
  { label: "Thumb 512px", width: 512, height: 0 },
];

export function ResizeWorkspace() {
  const [settings, setSettings] = useState<ResizeSettings>({
    mode: "percent",
    width: 1280,
    height: 0,
    percent: 50,
    maintainAspect: true,
    doNotEnlarge: true,
    outputFormat: "original",
    quality: 0.92,
  });
  const [settingsVersion, setSettingsVersion] = useState(0);

  const updateSettings = (patch: Partial<ResizeSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setSettingsVersion((v) => v + 1);
  };

  const processFile = useCallback(
    async (file: File, active: ResizeSettings) => {
      return runResize(file, file.name, active);
    },
    []
  );

  return (
    <BatchShell<ResizeSettings>
      tool={RESIZE_TOOL}
      settings={settings}
      settingsVersion={settingsVersion}
      headline="Resize images to exact dimensions."
      subheadline="Scale JPG, PNG, WebP, and SVG files in bulk by pixels or percentage—preserving SVG viewBox."
      afterLabel="Resized"
      zipFilename="clearcut_resized.zip"
      processFile={processFile}
      reprocessDebounceMs={250}
      controls={
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Mode Toggle */}
            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
              {(["percent", "pixels"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateSettings({ mode: m })}
                  className={`rounded-lg px-3 py-1.5 font-semibold capitalize transition ${
                    settings.mode === m
                      ? "bg-zinc-800 text-emerald-300"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  By {m === "percent" ? "Percent" : "Pixels"}
                </button>
              ))}
            </div>

            {settings.mode === "percent" ? (
              <div className="flex flex-wrap items-center gap-2">
                {[25, 50, 75, 150].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => updateSettings({ percent: pct })}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      settings.percent === pct
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                        : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
                <input
                  type="number"
                  min={5}
                  max={400}
                  value={settings.percent}
                  onChange={(e) =>
                    updateSettings({
                      percent: Math.max(5, Math.min(400, Number(e.target.value) || 50)),
                    })
                  }
                  aria-label="Scale percentage"
                  className="w-20 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/50 focus:outline-none"
                />
                <span className="text-xs text-zinc-500">%</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-zinc-400">
                  W
                  <input
                    type="number"
                    min={0}
                    max={8192}
                    placeholder="Auto"
                    value={settings.width || ""}
                    onChange={(e) =>
                      updateSettings({
                        width: Math.max(0, Math.min(8192, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-24 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/50 focus:outline-none"
                  />
                </label>

                <button
                  type="button"
                  title={
                    settings.maintainAspect
                      ? "Aspect ratio locked"
                      : "Aspect ratio unlocked"
                  }
                  aria-label="Toggle aspect ratio lock"
                  onClick={() =>
                    updateSettings({ maintainAspect: !settings.maintainAspect })
                  }
                  className={`rounded-lg border p-1.5 transition ${
                    settings.maintainAspect
                      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                      : "border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {settings.maintainAspect ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                </button>

                <label className="flex items-center gap-1.5 text-xs text-zinc-400">
                  H
                  <input
                    type="number"
                    min={0}
                    max={8192}
                    placeholder="Auto"
                    value={settings.height || ""}
                    onChange={(e) =>
                      updateSettings({
                        height: Math.max(0, Math.min(8192, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-24 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-500/50 focus:outline-none"
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {SIZE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        updateSettings({
                          mode: "pixels",
                          width: preset.width,
                          height: preset.height,
                          maintainAspect: true,
                        })
                      }
                      className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={settings.doNotEnlarge}
                onChange={(e) =>
                  updateSettings({ doNotEnlarge: e.target.checked })
                }
                className="accent-emerald-500"
              />
              Do not enlarge smaller images
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">
                Raster Format
              </span>
              <select
                value={settings.outputFormat}
                onChange={(e) =>
                  updateSettings({
                    outputFormat: e.target.value as OutputFormat | "original",
                  })
                }
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:border-emerald-500/50 focus:outline-none"
              >
                <option value="original">Keep original</option>
                <option value="image/png">PNG</option>
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPG</option>
              </select>
            </div>
          </div>
        </div>
      }
    />
  );
}
