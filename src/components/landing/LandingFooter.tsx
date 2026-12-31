import Link from "next/link";
import { ClearCutLogo } from "@/components/ClearCutLogo";

const REPO = "https://github.com/IamGeniusORG/ClearCut";

export function LandingFooter() {
  return (
    <footer className="border-t border-zinc-800/80 bg-zinc-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          <div className="space-y-3">
            <ClearCutLogo size={30} />
            <p className="max-w-xs text-xs leading-relaxed text-zinc-400">
              Drop. Edit. Done. 46 local-first Image &amp; PDF tools — zero server
              uploads, zero accounts, zero paywalls.
            </p>
            <p className="text-xs text-zinc-500">
              Built by{" "}
              <a
                href="https://github.com/IamGeniusORG"
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 underline decoration-zinc-700 underline-offset-4 transition hover:text-emerald-400"
              >
                IamGeniusORG
              </a>{" "}
              · GNU AGPL-3.0
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-zinc-300 uppercase">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/image" className="transition hover:text-white">
                  Image Suite (14 tools)
                </Link>
              </li>
              <li>
                <Link href="/pdf" className="transition hover:text-white">
                  PDF Suite (32 tools)
                </Link>
              </li>
              <li>
                <Link href="/get-started" className="transition hover:text-white">
                  Get started guide
                </Link>
              </li>
              <li>
                <Link href="/#setup" className="transition hover:text-white">
                  CLI &amp; Agent Skill
                </Link>
              </li>
              <li>
                <a
                  href={`${REPO}/releases`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-white"
                >
                  Releases
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-zinc-300 uppercase">
              Community &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li>
                <a href={REPO} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                  GitHub Repository
                </a>
              </li>
              <li>
                <a href={`${REPO}/discussions`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                  Discussions
                </a>
              </li>
              <li>
                <a href={`${REPO}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                  Contributing
                </a>
              </li>
              <li>
                <a href={`${REPO}/blob/main/SECURITY.md`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                  Security Policy
                </a>
              </li>
              <li>
                <a href={`${REPO}/blob/main/THIRD_PARTY_NOTICES.md`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                  Third-Party Notices
                </a>
              </li>
              <li>
                <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer" className="transition hover:text-white">
                  AGPL-3.0 License
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
