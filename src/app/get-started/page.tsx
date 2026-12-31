import type { Metadata } from "next";
import { GetStartedClient } from "@/components/landing/GetStartedClient";

export const metadata: Metadata = {
  title: { absolute: "ClearCut" },
  description:
    "Set up ClearCut in your browser, terminal, or coding agent (Claude Code, Codex, Antigravity, OpenCode). Zero uploads, zero accounts.",
};

export default function GetStartedPage() {
  return <GetStartedClient />;
}
