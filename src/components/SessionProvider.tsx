"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type {
  AddHistoryInput,
  HistoryItem,
  ToolId,
  ToolOutputMime,
} from "@/types/studio";
import { getToolById } from "@/lib/tools-registry";
import { SessionHistoryDrawer } from "@/components/SessionHistoryDrawer";

interface SessionContextValue {
  history: HistoryItem[];
  historyDrawerOpen: boolean;
  setHistoryDrawerOpen: (open: boolean) => void;
  addHistoryItem: (input: AddHistoryInput) => HistoryItem;
  updateHistoryItemOutput: (
    id: string,
    outputBlob: Blob,
    outputFormat: ToolOutputMime,
    metaLabel?: string
  ) => void;
  removeHistoryItem: (id: string) => void;
  clearHistory: () => void;
  sendToTool: (targetToolId: ToolId, files: File[]) => void;
  consumeHandoff: (targetToolId: ToolId) => File[];
}

const SessionContext = createContext<SessionContextValue | null>(null);

function revokeHistoryItemUrls(item: HistoryItem) {
  URL.revokeObjectURL(item.originalUrl);
  URL.revokeObjectURL(item.outputUrl);
}

/**
 * Owns all Session History `blob:` URLs across App Router navigations and holds
 * raw `File` payloads for "Send To..." tool chaining. Everything stays strictly
 * in tab RAM and clears automatically on full refresh or tab close.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);

  const historyRef = useRef<HistoryItem[]>([]);
  const handoffsRef = useRef<Partial<Record<ToolId, File[]>>>({});

  const updateHistory = useCallback(
    (updater: (prev: HistoryItem[]) => HistoryItem[]) => {
      const next = updater(historyRef.current);
      historyRef.current = next;
      setHistory(next);
    },
    []
  );

  // Only revoke Session History URLs when SessionProvider itself unmounts (tab close/refresh)
  useEffect(() => {
    return () => {
      for (const item of historyRef.current) {
        revokeHistoryItemUrls(item);
      }
    };
  }, []);

  const addHistoryItem = useCallback(
    (input: AddHistoryInput): HistoryItem => {
      const entry: HistoryItem = {
        id: crypto.randomUUID(),
        toolId: input.toolId,
        toolLabel: input.toolLabel,
        name: input.name,
        sizeBytes: input.sizeBytes,
        outputSizeBytes: input.outputBlob.size,
        width: input.width,
        height: input.height,
        originalBlob: input.originalBlob,
        outputBlob: input.outputBlob,
        outputFormat: input.outputFormat,
        filenameSuffix: input.filenameSuffix,
        originalUrl: URL.createObjectURL(input.originalBlob),
        outputUrl: URL.createObjectURL(input.outputBlob),
        durationMs: input.durationMs,
        metaLabel: input.metaLabel,
        createdAt: Date.now(),
      };
      updateHistory((prev) => [entry, ...prev]);
      return entry;
    },
    [updateHistory]
  );

  const updateHistoryItemOutput = useCallback(
    (
      id: string,
      outputBlob: Blob,
      outputFormat: ToolOutputMime,
      metaLabel?: string
    ) => {
      updateHistory((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          URL.revokeObjectURL(item.outputUrl);
          return {
            ...item,
            outputBlob,
            outputSizeBytes: outputBlob.size,
            outputFormat,
            outputUrl: URL.createObjectURL(outputBlob),
            metaLabel: metaLabel ?? item.metaLabel,
          };
        })
      );
    },
    [updateHistory]
  );

  const removeHistoryItem = useCallback(
    (id: string) => {
      updateHistory((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) revokeHistoryItemUrls(target);
        return prev.filter((item) => item.id !== id);
      });
    },
    [updateHistory]
  );

  const clearHistory = useCallback(() => {
    for (const item of historyRef.current) {
      revokeHistoryItemUrls(item);
    }
    updateHistory(() => []);
  }, [updateHistory]);

  const sendToTool = useCallback(
    (targetToolId: ToolId, files: File[]) => {
      if (files.length === 0) return;
      const existing = handoffsRef.current[targetToolId] ?? [];
      handoffsRef.current[targetToolId] = [...existing, ...files];
      setHistoryDrawerOpen(false);
      const tool = getToolById(targetToolId);
      router.push(`/${tool.slug}`);
    },
    [router]
  );

  const consumeHandoff = useCallback((targetToolId: ToolId): File[] => {
    const queued = handoffsRef.current[targetToolId] ?? [];
    delete handoffsRef.current[targetToolId];
    return queued;
  }, []);

  return (
    <SessionContext.Provider
      value={{
        history,
        historyDrawerOpen,
        setHistoryDrawerOpen,
        addHistoryItem,
        updateHistoryItemOutput,
        removeHistoryItem,
        clearHistory,
        sendToTool,
        consumeHandoff,
      }}
    >
      {children}
      <SessionHistoryDrawer />
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside <SessionProvider>.");
  }
  return ctx;
}
