"use client";

import { useCallback, useState } from "react";
import { BatchShell } from "@/components/BatchShell";
import { getToolById } from "@/lib/tools-registry";
import { runConvertToJpg } from "@/lib/image-ops/convert-client";
import { formatBytes, formatPercentDelta } from "@/lib/media-utils";
import type { ConvertToJpgSettings } from "@/types/studio";

const CONVERT_TO_JPG_TOOL = getToolById("convert-to-jpg");

const MATTE_SWATCHES = [
  { label: "White", value: "#ffffff" },
  { label: "Light Gray", value: "#e4e4e7" },
  { label: "Black", value: "#09090b" },
  { label: "Warm Cream", value: "#fef3c7" },
  { label: "Sky Blue", value: "#dbeafe" },
];

export function ConvertToJpgWorkspace() {
  const [settings, setSettings] = useState<ConvertToJpgSettings>({
    quality: 0.9,
    matteColor: "#ffffff",
  });
  const [settingsVersion, setSettingsVersion] = useState(0);

  const updateSettings = (patch: Partial<ConvertToJpgSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setSettingsVersion((v) => v + 1);
  };

  const processFile = useCallback(
    async (file: File, active: ConvertToJpgSettings) => {
      return runConvertToJpg(file, file.name, active);
    },
    []
  );

  return (
    <BatchShell<ConvertToJpgSettings>
      tool={CONVERT_TO_JPG_TOOL}
      settings={settings}
      settingsVersion={settingsVersion}
      headline="Convert images to crisp JPGs."
      subheadline="Turn PNG, WebP, SVG, GIF, BMP, HEIC/HEIF, TIFF, and PSD files into clean JPGs privately on your device."
      afterLabel="JPG"
      zipFilename="clearcut_to_jpg.zip"
      processFile={processFile}
      reprocessDebounceMs={220}
      summaryBanner={(jobs) => {
        const done = jobs.filter((j) => j.status === "done" && j.outputBlob);
        if (done.length === 0) return null;
        const origTotal = done.reduce((acc, j) => acc + j.sizeBytes, 0);
        const outTotal = done.reduce(
          (acc, j) => acc + (j.outputBlob?.size ?? 0),
          0
        );
        const grew = outTotal > origTotal;
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                grew
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              }`}
            >
              {formatBytes(origTotal)} → {formatBytes(outTotal)} (
              {formatPercentDelta(origTotal, outTotal)})
            </span>
            {grew && (
              <span className="text-[11px] text-amber-200/90">
                Flat-color PNGs can grow at high JPG quality — try 70–85%.
              </span>
            )}
          </div>
        );
      }}
      controls={
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="flex items-center gap-2.5 text-xs text-zinc-400">
              JPG Quality
              <input
                type="range"
                min={20}
                max={95}
                value={Math.round(settings.quality * 100)}
                onChange={(e) =>
                  updateSettings({ quality: Number(e.target.value) / 100 })
                }
                className="w-28 accent-emerald-500"
              />
              <span className="w-9 font-mono text-[11px] text-zinc-200">
                {Math.round(settings.quality * 100)}%
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-400">
                Background matte (for transparency)
              </span>
              <div className="flex items-center gap-1.5">
                {MATTE_SWATCHES.map((swatch) => {
                  const active =
                    settings.matteColor.toLowerCase() === swatch.value;
                  return (
                    <button
                      key={swatch.value}
                      type="button"
                      title={swatch.label}
                      aria-label={`Set matte background to ${swatch.label}`}
                      onClick={() =>
                        updateSettings({ matteColor: swatch.value })
                      }
                      className={`h-6 w-6 rounded-full border transition ${
                        active
                          ? "scale-110 border-emerald-400 ring-2 ring-emerald-500/40"
                          : "border-zinc-700 hover:scale-105"
                      }`}
                      style={{ backgroundColor: swatch.value }}
                    />
                  );
                })}
                <label className="ml-1 inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-mono text-zinc-300">
                  <input
                    type="color"
                    value={settings.matteColor}
                    onChange={(e) =>
                      updateSettings({ matteColor: e.target.value })
                    }
                    className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  {settings.matteColor.toUpperCase()}
                </label>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500">
            HEIC/HEIF, TIFF, and PSD decoders load lazily inside a Web Worker only when needed (Safari decodes HEIC natively). Camera RAW (DNG/CR2/NEF/ARW) is deferred due to large file sizes and mobile memory limits.
          </p>
        </div>
      }
    />
  );
}
