"use client";

import { useCallback, useState } from "react";
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { BatchShell } from "@/components/BatchShell";
import { getToolById } from "@/lib/tools-registry";
import { runRotate } from "@/lib/image-ops/client";
import type {
  OutputFormat,
  RotateAction,
  RotateScope,
  RotateSettings,
} from "@/types/studio";

const ROTATE_TOOL = getToolById("rotate");

export function RotateWorkspace() {
  const [settings, setSettings] = useState<RotateSettings>({
    action: "cw90",
    scope: "all",
    outputFormat: "original",
    quality: 0.92,
  });
  const [settingsVersion, setSettingsVersion] = useState(0);

  const updateSettings = (patch: Partial<RotateSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setSettingsVersion((v) => v + 1);
  };

  const processFile = useCallback(
    async (file: File, active: RotateSettings) => {
      return runRotate(file, active);
    },
    []
  );

  const actions: Array<{
    id: RotateAction;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "cw90", label: "90° Right", icon: <RotateCw className="h-3.5 w-3.5" /> },
    { id: "ccw90", label: "90° Left", icon: <RotateCcw className="h-3.5 w-3.5" /> },
    { id: "180", label: "180°", icon: <RotateCw className="h-3.5 w-3.5 rotate-180" /> },
    { id: "flip-h", label: "Flip H", icon: <FlipHorizontal2 className="h-3.5 w-3.5" /> },
    { id: "flip-v", label: "Flip V", icon: <FlipVertical2 className="h-3.5 w-3.5" /> },
  ];

  const scopes: Array<{ id: RotateScope; label: string }> = [
    { id: "all", label: "All images" },
    { id: "landscape", label: "Landscape only" },
    { id: "portrait", label: "Portrait only" },
  ];

  return (
    <BatchShell<RotateSettings>
      tool={ROTATE_TOOL}
      settings={settings}
      settingsVersion={settingsVersion}
      headline="Rotate & flip images in bulk."
      subheadline="Apply 90°, 180°, or mirror flips across all images—or only landscape or portrait photos."
      afterLabel="Rotated"
      zipFilename="clearcut_rotated.zip"
      processFile={processFile}
      reprocessDebounceMs={80}
      controls={
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-zinc-400">Transform</span>
            <div className="flex flex-wrap gap-1.5">
              {actions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateSettings({ action: item.id })}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    settings.action === item.id
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">Apply to</span>
              <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                {scopes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => updateSettings({ scope: s.id })}
                    className={`rounded-lg px-2.5 py-1 font-medium transition ${
                      settings.scope === s.id
                        ? "bg-zinc-800 text-emerald-300"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">Format</span>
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
