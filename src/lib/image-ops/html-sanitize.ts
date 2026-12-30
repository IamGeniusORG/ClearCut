export const MAX_HTML_EXPORT_SIDE = 4096;
export const MAX_HTML_EXPORT_PIXELS = 16_777_216; // 4096x4096

/**
 * Strips `<script>`, `<iframe>`, `<object>`, `<embed>`, inline `on*` event handlers,
 * `javascript:` / `vbscript:` / `data:text/html` URLs, and CSS `expression()` calls.
 * Safe to run in both browser and Node test runtimes (zero DOM dependency).
 */
export function sanitizeHtmlSnippet(raw: string): string {
  let out = raw;

  // Strip dangerous container elements completely
  out = out.replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    ""
  );
  out = out.replace(/<script\b[^>]*\/?>/gi, "");
  out = out.replace(
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
    ""
  );
  out = out.replace(/<iframe\b[^>]*\/?>/gi, "");
  out = out.replace(
    /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
    ""
  );
  out = out.replace(/<object\b[^>]*\/?>/gi, "");
  out = out.replace(/<embed\b[^>]*\/?>/gi, "");

  // Strip inline event handler attributes (double-quoted, single-quoted, or unquoted)
  out = out.replace(/\s+on[a-z0-9_-]+\s*=\s*"[^"]*"/gi, "");
  out = out.replace(/\s+on[a-z0-9_-]+\s*=\s*'[^']*'/gi, "");
  out = out.replace(/\s+on[a-z0-9_-]+\s*=\s*[^\s"'=<>`]+/gi, "");

  // Neutralize javascript:, vbscript:, and data:text/html URLs in URL attributes
  out = out.replace(
    /(\b(?:href|src|action|formaction|xlink:href|poster)\s*=\s*)(["']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:[^"'\s>]*\2/gi,
    (_m, attr: string, quote: string) => `${attr}${quote || '"'}${quote || '"'}`
  );

  // Neutralize CSS url(javascript:...) and legacy expression(...)
  out = out.replace(
    /url\(\s*["']?\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:[^)]*\)/gi,
    "none"
  );
  out = out.replace(/expression\s*\([^)]*\)/gi, "none");

  return out;
}

/**
 * Detects external http://, https://, or protocol-relative // URLs referenced in
 * HTML attributes or CSS `url(...)` / `@import` rules.
 */
export function detectExternalResources(raw: string): string[] {
  const found = new Set<string>();

  // HTML src / href / poster / xlink:href attributes
  const attrRe =
    /\b(?:src|href|poster|xlink:href)\s*=\s*["']\s*((?:https?:)?\/\/[^"'\s]+)\s*["']/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(raw)) !== null) {
    found.add(match[1]);
  }

  // CSS url(...)
  const cssUrlRe = /url\(\s*["']?\s*((?:https?:)?\/\/[^"')]+)\s*["']?\s*\)/gi;
  while ((match = cssUrlRe.exec(raw)) !== null) {
    found.add(match[1].trim());
  }

  // CSS @import
  const importRe = /@import\s+["']\s*((?:https?:)?\/\/[^"'\s]+)\s*["']/gi;
  while ((match = importRe.exec(raw)) !== null) {
    found.add(match[1]);
  }

  return Array.from(found);
}

/**
 * Self-closes HTML void elements so fragments stay valid XHTML inside SVG <foreignObject>.
 */
function closeVoidTagsForXhtml(html: string): string {
  return html.replace(
    /<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)\b([^>]*?)(?<!\/)>/gi,
    "<$1$2 />"
  );
}

export function buildPreviewSrcDoc(
  rawHtml: string,
  width: number,
  height: number,
  backgroundColor: string | null
): string {
  const sanitized = sanitizeHtmlSnippet(rawHtml);
  const bg = backgroundColor ?? "transparent";
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data:;" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background: ${bg};
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
</style>
</head>
<body>${sanitized}</body>
</html>`;
}

export function buildForeignObjectSvg(
  rawHtml: string,
  width: number,
  height: number,
  backgroundColor: string | null
): string {
  const sanitized = closeVoidTagsForXhtml(sanitizeHtmlSnippet(rawHtml));
  const bgStyle = backgroundColor ? backgroundColor : "transparent";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <foreignObject x="0" y="0" width="100%" height="100%">
    <div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;margin:0;padding:0;overflow:hidden;box-sizing:border-box;background:${bgStyle};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
      ${sanitized}
    </div>
  </foreignObject>
</svg>`;
}

export function computeSafeExportSize(
  width: number,
  height: number,
  scale: 1 | 2
): { width: number; height: number; exportW: number; exportH: number; capped: boolean } {
  const safeW = Math.max(64, Math.min(MAX_HTML_EXPORT_SIDE, Math.round(width)));
  const safeH = Math.max(64, Math.min(MAX_HTML_EXPORT_SIDE, Math.round(height)));

  let exportW = safeW * scale;
  let exportH = safeH * scale;
  let capped = false;

  if (
    exportW > MAX_HTML_EXPORT_SIDE ||
    exportH > MAX_HTML_EXPORT_SIDE ||
    exportW * exportH > MAX_HTML_EXPORT_PIXELS
  ) {
    const ratio = Math.min(
      MAX_HTML_EXPORT_SIDE / exportW,
      MAX_HTML_EXPORT_SIDE / exportH,
      Math.sqrt(MAX_HTML_EXPORT_PIXELS / (exportW * exportH))
    );
    exportW = Math.max(1, Math.round(exportW * ratio));
    exportH = Math.max(1, Math.round(exportH * ratio));
    capped = true;
  }

  return { width: safeW, height: safeH, exportW, exportH, capped };
}

export const HTML_STARTER_SNIPPETS: Array<{
  id: string;
  label: string;
  width: number;
  height: number;
  html: string;
}> = [
  {
    id: "social-card",
    label: "Social Card",
    width: 1200,
    height: 630,
    html: `<div style="display:flex;flex-direction:column;justify-content:space-between;width:100%;height:100%;padding:64px;background:radial-gradient(circle at 20% 20%, rgba(16,185,129,0.28), transparent 52%), #09090b;color:#fafafa;">
  <div style="display:flex;align-items:center;gap:12px;">
    <span style="display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.4);color:#6ee7b7;font-size:16px;font-weight:700;letter-spacing:0.06em;">CLEARCUT</span>
  </div>
  <div>
    <h1 style="margin:0;font-size:68px;line-height:1.05;letter-spacing:-0.03em;color:#ffffff;">Ship faster.<br/><span style="color:#34d399;">Keep it private.</span></h1>
    <p style="margin:20px 0 0;font-size:26px;color:#a1a1aa;max-width:760px;">Local-first HTML &amp; CSS rendering directly in your browser with zero server uploads.</p>
  </div>
  <div style="display:flex;gap:14px;font-size:18px;font-weight:600;color:#d4d4d8;">
    <span style="padding:10px 18px;border-radius:999px;background:#18181b;border:1px solid #27272a;">Zero Uploads</span>
    <span style="padding:10px 18px;border-radius:999px;background:#18181b;border:1px solid #27272a;">1x / 2x Export</span>
  </div>
</div>`,
  },
  {
    id: "badge",
    label: "Feature Badge",
    width: 800,
    height: 360,
    html: `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:#09090b;padding:32px;">
  <div style="display:flex;align-items:center;gap:24px;padding:32px 44px;border-radius:28px;background:linear-gradient(135deg,#18181b,#0f172a);border:2px solid #10b981;color:#fff;width:100%;max-width:680px;">
    <div style="width:68px;height:68px;border-radius:18px;background:#10b981;color:#09090b;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:900;flex-shrink:0;">C</div>
    <div>
      <div style="font-size:32px;font-weight:800;letter-spacing:-0.02em;">Drop. Edit. Done.</div>
      <div style="font-size:18px;color:#a1a1aa;margin-top:6px;">Static-first image tooling on Vercel</div>
    </div>
  </div>
</div>`,
  },
  {
    id: "quote",
    label: "Quote Tile",
    width: 1080,
    height: 1080,
    html: `<div style="display:flex;flex-direction:column;justify-content:center;align-items:flex-start;width:100%;height:100%;padding:96px;background:#111827;color:#f9fafb;border:16px solid #10b981;">
  <div style="font-size:120px;line-height:0.6;color:#34d399;font-family:Georgia,serif;">“</div>
  <p style="margin:24px 0 40px;font-size:56px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;">Good tools disappear so the work speaks for itself.</p>
  <div style="font-size:24px;color:#9ca3af;letter-spacing:0.08em;text-transform:uppercase;">— ClearCut Studio</div>
</div>`,
  },
];
