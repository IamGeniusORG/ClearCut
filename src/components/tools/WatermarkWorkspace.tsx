"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Type } from "lucide-react";
import { BatchShell } from "@/components/BatchShell";
import { getToolById } from "@/lib/tools-registry";
import { runWatermark } from "@/lib/image-ops/client";
import type {
  OutputFormat,
  WatermarkAnchor,
  WatermarkSettings,
} from "@/types/studio";

const WATERMARK_TOOL = getToolById("watermark");

const ANCHOR_GRID: WatermarkAnchor[] = [
  "top-left",
  "top-center",
  "top-right",
  "center-left",
  "center",
  "center-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];

export function WatermarkWorkspace() {
  const [settings, setSettings] = useState<WatermarkSettings>({
    type: "text",
    text: "ClearCut",
    fontFamily: "sans",
    fontSize: 48,
    color: "#ffffff",
    strokeColor: "#09090b",
    strokeWidth: 3,
    opacity: 65,
    rotation: 0,
    tiled: false,
    tileGap: 120,
    anchor: "bottom-right",
    padding: 4,
    imageScale: 22,
    outputFormat: "original",
    quality: 0.92,
  });
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    };
  }, [logoPreviewUrl]);

  const updateSettings = (patch: Partial<WatermarkSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setSettingsVersion((v) => v + 1);
  };

  const handleLogoUpload = (file: File) => {
    if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    setLogoFile(file);
    setLogoPreviewUrl(URL.createObjectURL(file));
    updateSettings({ type: "image" });
  };

  const processFile = useCallback(
    async (file: File, active: WatermarkSettings) => {
      return runWatermark(file, active, logoFile);
    },
    [logoFile]
  );

  return (
    <BatchShell<WatermarkSettings>
      tool={WATERMARK_TOOL}
      settings={settings}
      settingsVersion={settingsVersion}
      headline="Stamp watermarks in bulk."
      subheadline="Overlay text or your logo across an entire batch with 9-grid anchors, opacity, rotation, and tiling."
      afterLabel="Watermarked"
      zipFilename="clearcut_watermarked.zip"
      processFile={processFile}
      reprocessDebounceMs={220}
      controls={
        <div className="flex flex-col gap-3">
          {/* Type Switch + Text / Logo Input */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => updateSettings({ type: "text" })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  settings.type === "text"
                    ? "bg-zinc-800 text-emerald-300"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Type className="h-3.5 w-3.5" />
                Text
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ type: "image" })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                  settings.type === "image"
                    ? "bg-zinc-800 text-emerald-300"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Logo
              </button>
            </div>

            {settings.type === "text" ? (
              <>
                <input
                  type="text"
                  value={settings.text}
                  onChange={(e) => updateSettings({ text: e.target.value })}
                  placeholder="Watermark text..."
                  className="min-w-[180px] flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-emerald-500/50 focus:outline-none sm:max-w-xs"
                />

                <select
                  value={settings.fontFamily}
                  onChange={(e) =>
                    updateSettings({
                      fontFamily: e.target.value as WatermarkSettings["fontFamily"],
                    })
                  }
                  aria-label="Font family"
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
                >
                  <option value="sans">Sans</option>
                  <option value="serif">Serif</option>
                  <option value="mono">Mono</option>
                </select>

                <label className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300">
                  <input
                    type="color"
                    value={settings.color}
                    onChange={(e) => updateSettings({ color: e.target.value })}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  Fill
                </label>

                <label className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300">
                  <input
                    type="color"
                    value={settings.strokeColor}
                    onChange={(e) =>
                      updateSettings({ strokeColor: e.target.value })
                    }
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  Stroke
                </label>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLogoUpload(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/40"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                  {logoFile ? logoFile.name : "Upload Logo Image"}
                </button>
                {logoPreviewUrl && (
                  <img
                    src={logoPreviewUrl}
                    alt="Watermark logo preview"
                    className="checkerboard h-8 w-8 rounded-lg border border-zinc-800 object-contain p-0.5"
                  />
                )}
              </div>
            )}
          </div>

          {/* Sliders + 9-Grid Anchor */}
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-zinc-400">
              Opacity
              <input
                type="range"
                min={10}
                max={100}
                value={settings.opacity}
                onChange={(e) =>
                  updateSettings({ opacity: Number(e.target.value) })
                }
                className="w-24 accent-emerald-500"
              />
              <span className="w-9 font-mono text-[11px] text-zinc-200">
                {settings.opacity}%
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-400">
              {settings.type === "text" ? "Size" : "Scale"}
              <input
                type="range"
                min={settings.type === "text" ? 16 : 5}
                max={settings.type === "text" ? 140 : 60}
                value={
                  settings.type === "text"
                    ? settings.fontSize
                    : settings.imageScale
                }
                onChange={(e) =>
                  updateSettings(
                    settings.type === "text"
                      ? { fontSize: Number(e.target.value) }
                      : { imageScale: Number(e.target.value) }
                  )
                }
                className="w-24 accent-emerald-500"
              />
              <span className="w-9 font-mono text-[11px] text-zinc-200">
                {settings.type === "text"
                  ? settings.fontSize
                  : `${settings.imageScale}%`}
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-400">
              Angle
              <input
                type="range"
                min={-60}
                max={60}
                value={settings.rotation}
                onChange={(e) =>
                  updateSettings({ rotation: Number(e.target.value) })
                }
                className="w-20 accent-emerald-500"
              />
              <span className="w-9 font-mono text-[11px] text-zinc-200">
                {settings.rotation}°
              </span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={settings.tiled}
                onChange={(e) => updateSettings({ tiled: e.target.checked })}
                className="accent-emerald-500"
              />
              Tile grid
            </label>

            {!settings.tiled && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400">Position</span>
                <div
                  role="group"
                  aria-label="Watermark anchor position"
                  className="grid grid-cols-3 gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-1"
                >
                  {ANCHOR_GRID.map((anchor) => (
                    <button
                      key={anchor}
                      type="button"
                      title={anchor.replace("-", " ")}
                      aria-label={`Position ${anchor.replace("-", " ")}`}
                      onClick={() => updateSettings({ anchor })}
                      className={`h-3.5 w-3.5 rounded-sm transition ${
                        settings.anchor === anchor
                          ? "bg-emerald-400"
                          : "bg-zinc-700 hover:bg-zinc-500"
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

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
              <option value="image/png">PNG</option>
              <option value="image/webp">WebP</option>
              <option value="image/jpeg">JPG</option>
            </select>
          </div>
        </div>
      }
    />
  );
}
