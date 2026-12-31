import { renderTextLinesToPdf } from "./office-import";

export function sanitizeHtmlSnippet(rawHtml: string): {
  cleanHtml: string;
  hasExternalUrls: boolean;
  extractedLines: string[];
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");

  for (const tag of ["script", "style", "iframe", "object", "embed", "link", "meta"]) {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  }

  let hasExternalUrls = false;
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "srcset") {
        hasExternalUrls = true;
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "src") {
        if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(val)) {
          continue;
        }
        if (/^(https?:)?\/\//i.test(val)) {
          hasExternalUrls = true;
        }
        // Strip external/relative src from sandboxed srcDoc preview to prevent outbound or 404 requests
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "href") {
        if (/^https?:\/\//i.test(val)) {
          hasExternalUrls = true;
        } else if (/^(javascript|vbscript|data):/i.test(val)) {
          el.removeAttribute(attr.name);
        }
      }
    }
  });

  const extractedLines: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (text) extractedLines.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === "h1" || tag === "h2" || tag === "h3") {
      const text = el.textContent?.trim();
      if (text) extractedLines.push(`# ${text}`);
      return;
    }
    if (tag === "li") {
      const text = el.textContent?.trim();
      if (text) extractedLines.push(`- ${text}`);
      return;
    }
    if (tag === "p" || tag === "div" || tag === "blockquote") {
      const text = el.textContent?.trim();
      if (text && el.children.length === 0) {
        extractedLines.push(text);
        extractedLines.push("");
        return;
      }
    }
    el.childNodes.forEach(walk);
    if (tag === "p" || tag === "br") {
      extractedLines.push("");
    }
  };
  doc.body.childNodes.forEach(walk);

  return {
    cleanHtml: doc.body.innerHTML,
    hasExternalUrls,
    extractedLines: extractedLines.length > 0 ? extractedLines : [doc.body.textContent?.trim() ?? ""],
  };
}

export async function htmlSnippetToPdfBytes(
  rawHtml: string,
  title = "HTML Document"
): Promise<{ bytes: Uint8Array; pageCount: number; hasExternalUrls: boolean }> {
  const { extractedLines, hasExternalUrls } = sanitizeHtmlSnippet(rawHtml);
  const { bytes, pageCount } = await renderTextLinesToPdf(extractedLines, { title });
  return { bytes, pageCount, hasExternalUrls };
}
