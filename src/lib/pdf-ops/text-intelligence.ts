const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "your", "have", "are",
  "was", "were", "will", "would", "could", "should", "been", "being", "about",
  "into", "than", "then", "them", "they", "their", "there", "here", "what",
  "when", "where", "which", "while", "also", "more", "some", "such", "only",
  "very", "just", "over", "after", "before", "under", "between", "through",
]);

export interface LocalSummaryResult {
  summarySentences: string[];
  keywords: string[];
  wordCount: number;
  readingTimeMin: number;
}

/**
 * 100% local zero-download extractive summarizer (TF-style frequency scoring).
 * Never leaves the browser and never fabricates facts outside the source PDF.
 */
export function summarizeTextLocally(
  text: string,
  maxSentences = 5
): LocalSummaryResult {
  const clean = text.replace(/\s+/g, " ").trim();
  const words = clean.split(" ").filter(Boolean);
  const wordCount = words.length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 220));

  if (!clean) {
    return { summarySentences: [], keywords: [], wordCount: 0, readingTimeMin: 0 };
  }

  const freq = new Map<string, number>();
  for (const raw of words) {
    const w = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (w.length < 4 || STOP_WORDS.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }

  const keywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 420);

  if (sentences.length <= maxSentences) {
    return {
      summarySentences: sentences.length > 0 ? sentences : [clean.slice(0, 320)],
      keywords,
      wordCount,
      readingTimeMin,
    };
  }

  const scored = sentences.map((sentence, idx) => {
    const tokens = sentence
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 4 && !STOP_WORDS.has(t));
    const score =
      tokens.reduce((sum, tok) => sum + (freq.get(tok) ?? 0), 0) /
      Math.max(Math.sqrt(tokens.length), 1);
    // Gentle bonus for early introduction sentences
    const posBonus = idx < 3 ? 1.15 : 1;
    return { sentence, idx, score: score * posBonus };
  });

  const chosen = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sentence);

  return {
    summarySentences: chosen,
    keywords,
    wordCount,
    readingTimeMin,
  };
}

/**
 * Optional opt-in call to a user-configured OpenAI-compatible chat endpoint.
 * Never invoked unless the user explicitly enters an API key and clicks Run.
 */
export async function callOptionalOpenAiCompatible(params: {
  endpointUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userText: string;
}): Promise<string> {
  const url = params.endpointUrl.trim().replace(/\/$/, "");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid API endpoint URL.");
  }
  const isLocal =
    parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLocal)) {
    throw new Error("API endpoint must use HTTPS (or HTTP only for localhost).");
  }
  const res = await fetch(`${url}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: params.model.trim() || "gpt-4o-mini",
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userText.slice(0, 24000) },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    throw new Error(`API returned HTTP ${res.status}. Check endpoint URL and API key.`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || "";
}
