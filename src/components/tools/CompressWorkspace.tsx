"use client";

import { useCallback, useState } from "react";
import { BatchShell } from "@/components/BatchShell";
import { getToolById } from "@/lib/tools-registry";
import { runCompress } from "@/lib/image-ops/client";
import { formatBytes, formatPercentDelta } from "@/lib/media-utils";
import type { CompressPreset, CompressSettings, OutputFormat } from "@/types/studio";

const COMPRESS_TOOL = getToolById("compress");

const PRESETS: Array<{
  id: Exclude<CompressPreset, "custom">;
  label: string;
  quality: number;
  pngColors: number;
  gifColors: number;
  gifFrameStep: number;
  svgPrecision: number;
}> = [
  {
    id: "high-quality",
    label: "High Quality",
    quality: 0.88,
    pngColors: 256,
    gifColors: 256,
    gifFrameStep: 1,
    svgPrecision: 3,
  },
  {
    id: "balanced",
    label: "Balanced",
    quality: 0.72,
    pngColors: 128,
    gifColors: 128,
    gifFrameStep: 1,
    svgPrecision: 2,
  },
  {
    id: "smallest",
    label: "Smallest",
    quality: 0.52,
    pngColors: 64,
    gifColors: 64,
    gifFrameStep: 2,
    svgPrecision: 1,
  },
];

export function CompressWorkspace() {
  const [settings, setSettings] = useState<CompressSettings>({
    preset: "balanced",
    quality: 0.72,
    pngColors: 128,
    gifColors: 128,
    gifFrameStep: 1,
    outputFormat: "original",
    svgPrecision: 2,
  });
  const [settingsVersion, setSettingsVersion] = useState(0);

  const applyPreset = (presetId: Exclude<CompressPreset, "custom">) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSettings((prev) => ({
      ...prev,
      preset: found.id,
      quality: found.quality,
      pngColors: found.pngColors,
      gifColors: found.gifColors,
      gifFrameStep: found.gifFrameStep,
      svgPrecision: found.svgPrecision,
    }));
    setSettingsVersion((v) => v + 1);
  };

  const updateSettings = (patch: Partial<CompressSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch, preset: "custom" }));
    setSettingsVersion((v) => v + 1);
  };

  const processFile = useCallback(
    async (file: File, active: CompressSettings) => {
      return runCompress(file, file.name, active);
    },
    []
  );

  return (
    <BatchShell<CompressSettings>
      tool={COMPRESS_TOOL}
      settings={settings}
      settingsVersion={settingsVersion}
      headline="Compress images without guesswork."
      subheadline="Optimize JPG, WebP, PNG (palette quantization), SVG, and animated GIF files privately inside a Web Worker. Larger-than-original outputs automatically fall back to your original file."
      afterLabel="Compressed"
      zipFilename="clearcut_compressed.zip"
      processFile={processFile}
      reprocessDebounceMs={260}
      summaryBanner={(jobs) => {
        const done = jobs.filter((j) => j.status === "done" && j.outputBlob);
        if (done.length === 0) return null;
        const origTotal = done.reduce((acc, j) => acc + j.sizeBytes, 0);
        const outTotal = done.reduce(
          (acc, j) => acc + (j.outputBlob?.size ?? 0),
          0
        );
        const hasPngOriginal =
          settings.outputFormat === "original" &&
          done.some(
            (j) =>
              j.file.type === "image/png" || /\.png$/i.test(j.name)
          );
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
              {formatBytes(origTotal)} → {formatBytes(outTotal)} (
              {formatPercentDelta(origTotal, outTotal)})
            </span>
            {hasPngOriginal && (
              <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200">
                PNGs use PNG Colors (switch to WebP for lossy Quality)
              </span>
            )}
          </div>
        );
      }}
      controls={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-zinc-400">Preset</span>
              <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      settings.preset === preset.id
                        ? "bg-zinc-800 text-emerald-300"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label
                className="flex items-center gap-2 text-xs text-zinc-400"
                title="Applies to JPG and WebP outputs. Use PNG Colors for PNG files."
              >
                JPG/WebP Quality
                <input
                  type="range"
                  min={20}
                  max={95}
                  value={Math.round(settings.quality * 100)}
                  onChange={(e) =>
                    updateSettings({ quality: Number(e.target.value) / 100 })
                  }
                  className="w-24 accent-emerald-500"
                />
                <span className="w-9 font-mono text-[11px] text-zinc-200">
                  {Math.round(settings.quality * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2 text-xs text-zinc-400">
                PNG Colors
                <select
                  value={settings.pngColors}
                  onChange={(e) =>
                    updateSettings({ pngColors: Number(e.target.value) })
                  }
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value={0}>Lossless</option>
                  <option value={256}>256 colors</option>
                  <option value={128}>128 colors</option>
                  <option value={64}>64 colors</option>
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs text-zinc-400">
                GIF Colors
                <select
                  value={settings.gifColors}
                  onChange={(e) =>
                    updateSettings({ gifColors: Number(e.target.value) })
                  }
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value={256}>256</option>
                  <option value={128}>128</option>
                  <option value={64}>64</option>
                  <option value={32}>32</option>
                  <option value={16}>16</option>
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs text-zinc-400">
                GIF Frames
                <select
                  value={settings.gifFrameStep}
                  onChange={(e) =>
                    updateSettings({ gifFrameStep: Number(e.target.value) })
                  }
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value={1}>Keep all</option>
                  <option value={2}>Every 2nd</option>
                </select>
              </label>

              <select
                value={settings.outputFormat}
                onChange={(e) =>
                  updateSettings({
                    outputFormat: e.target.value as OutputFormat | "original",
                  })
                }
                aria-label="Output format"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:outline-none"
              >
                <option value="original">Keep original</option>
                <option value="image/webp">Convert to WebP</option>
                <option value="image/jpeg">Convert to JPG</option>
                <option value="image/png">PNG</option>
              </select>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500">
            JPG/WebP Quality controls lossy compression; PNGs use palette quantization (PNG Colors). Animated GIFs keep frame delays, loops, and transparency. Same-format outputs that would grow larger automatically keep your original bytes.
          </p>
        </div>
      }
    />
  );
}
