/**
 * Pure 1-based page range parser shared across Split, Rotate, Watermark, and PDF→JPG.
 * Example expressions: "1-3, 5, 8-10"
 */
export function parsePageRangeGroups(
  expression: string,
  totalPages: number
): { groups: number[][]; error?: string } {
  if (totalPages <= 0) {
    return { groups: [], error: "PDF has no pages." };
  }
  const trimmed = expression.trim();
  if (!trimmed) {
    return {
      groups: [],
      error: "Enter at least one page or range (e.g. 1-3, 5).",
    };
  }

  const tokens = trimmed.split(/[,;]+/).map((t) => t.trim()).filter(Boolean);
  const groups: number[][] = [];

  for (const token of tokens) {
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        return {
          groups: [],
          error: `Range "${token}" is out of bounds (1–${totalPages}).`,
        };
      }
      const pages: number[] = [];
      if (start <= end) {
        for (let p = start; p <= end; p += 1) pages.push(p - 1);
      } else {
        for (let p = start; p >= end; p -= 1) pages.push(p - 1);
      }
      groups.push(pages);
      continue;
    }

    const singleMatch = token.match(/^(\d+)$/);
    if (singleMatch) {
      const pageNum = Number.parseInt(singleMatch[1], 10);
      if (pageNum < 1 || pageNum > totalPages) {
        return {
          groups: [],
          error: `Page "${pageNum}" is out of bounds (1–${totalPages}).`,
        };
      }
      groups.push([pageNum - 1]);
      continue;
    }

    return {
      groups: [],
      error: `Invalid range token "${token}". Use formats like 1-3, 5.`,
    };
  }

  return { groups };
}

export function parseFlatPageSelection(
  expression: string,
  totalPages: number
): { indices: number[]; error?: string } {
  const { groups, error } = parsePageRangeGroups(expression, totalPages);
  if (error) return { indices: [], error };
  const seen = new Set<number>();
  const indices: number[] = [];
  for (const group of groups) {
    for (const idx of group) {
      if (!seen.has(idx)) {
        seen.add(idx);
        indices.push(idx);
      }
    }
  }
  return { indices };
}

export function buildFixedChunkGroups(
  totalPages: number,
  chunkSize: number
): number[][] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const groups: number[][] = [];
  for (let i = 0; i < totalPages; i += safeSize) {
    const chunk: number[] = [];
    for (let j = i; j < Math.min(totalPages, i + safeSize); j += 1) {
      chunk.push(j);
    }
    groups.push(chunk);
  }
  return groups;
}

export function resolveScopeIndices(
  totalPages: number,
  scope: "all" | "odd" | "even" | "first" | "custom",
  customExpression?: string
): { indices: number[]; error?: string } {
  if (scope === "all") {
    return { indices: Array.from({ length: totalPages }, (_, i) => i) };
  }
  if (scope === "odd") {
    return {
      indices: Array.from({ length: totalPages }, (_, i) => i).filter(
        (i) => (i + 1) % 2 === 1
      ),
    };
  }
  if (scope === "even") {
    return {
      indices: Array.from({ length: totalPages }, (_, i) => i).filter(
        (i) => (i + 1) % 2 === 0
      ),
    };
  }
  if (scope === "first") {
    return { indices: totalPages > 0 ? [0] : [] };
  }
  return parseFlatPageSelection(customExpression ?? "", totalPages);
}
