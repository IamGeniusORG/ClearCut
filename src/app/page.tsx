import type { Metadata } from "next";
import { LandingPageClient } from "@/components/landing/LandingPageClient";

export const metadata: Metadata = {
  title: { absolute: "ClearCut — Local-First Image & PDF Suite" },
  description:
    "Drop. Edit. Done. 46 local-first Image & PDF tools for browsers, terminals, and coding agents. Zero server uploads, zero accounts, zero paywalls.",
};

export default function HomePage() {
  return <LandingPageClient />;
}
