import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";

export class SandboxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SandboxError";
  }
}

/**
 * Resolves a path strictly through realpathSync. If the target does not exist yet
 * (e.g. an output file), walks up to the nearest existing ancestor directory and
 * rejoins the remaining segments so symlinked parent directories cannot escape.
 */
function resolveRealWithMissingTail(targetPath: string): string {
  const abs = resolve(targetPath);
  if (existsSync(abs)) {
    return realpathSync(abs);
  }
  const tail: string[] = [];
  let cursor = abs;
  while (!existsSync(cursor)) {
    const parent = dirname(cursor);
    if (parent === cursor) {
      throw new SandboxError(`Path root does not exist: ${targetPath}`);
    }
    tail.unshift(cursor.slice(parent.length).replace(/^[/\\]+/, ""));
    cursor = parent;
  }
  return resolve(realpathSync(cursor), ...tail);
}

function isInsideRoot(candidate: string, allowedRoot: string): boolean {
  const rel = relative(allowedRoot, candidate);
  if (rel === "") return true;
  return !rel.startsWith("..") && !isAbsolute(rel);
}

export class DirSandbox {
  readonly roots: string[];

  constructor(allowDirs: string[]) {
    if (!allowDirs || allowDirs.length === 0) {
      throw new SandboxError(
        "No --allow-dir specified. Pass one or more --allow-dir <path> flags to authorize local file access."
      );
    }
    this.roots = allowDirs.map((d) => {
      const abs = resolve(d);
      if (!existsSync(abs)) {
        throw new SandboxError(`Allowed directory does not exist: ${d}`);
      }
      return realpathSync(abs);
    });
  }

  assertAllowed(targetPath: string, label = "path"): string {
    if (!targetPath || typeof targetPath !== "string") {
      throw new SandboxError(`Invalid ${label}: must be a non-empty file path.`);
    }
    const realTarget = resolveRealWithMissingTail(targetPath);
    const allowed = this.roots.some((root) => isInsideRoot(realTarget, root));
    if (!allowed) {
      throw new SandboxError(
        `Access denied for ${label} "${targetPath}": outside allowed directories (--allow-dir).`
      );
    }
    return realTarget;
  }
}

export function parseAllowDirs(argv: string[]): string[] {
  const dirs: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--allow-dir" && i + 1 < argv.length) {
      dirs.push(argv[i + 1]);
      i += 1;
    } else if (token.startsWith("--allow-dir=")) {
      dirs.push(token.slice("--allow-dir=".length));
    }
  }
  return dirs;
}
