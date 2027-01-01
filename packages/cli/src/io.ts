import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { buildOutputFilename } from "../../core/dist/index.js";
import { CliError, EXIT_EXISTS, EXIT_PASSWORD, EXIT_USAGE } from "./types.js";

export interface ParsedArgs {
  positionals: string[];
  flags: Map<string, string | boolean>;
  multiFlags: Map<string, string[]>;
}

const VALUE_FLAGS = new Set([
  "output", "o",
  "out-dir",
  "ranges",
  "every",
  "mode",
  "order",
  "angle",
  "scope",
  "pages",
  "position",
  "format",
  "prefix",
  "suffix",
  "start",
  "size",
  "margin",
  "text",
  "opacity",
  "rotation",
  "color",
  "top", "right", "bottom", "left",
  "page-size",
  "orientation",
  "bits",
  "password",
  "password-env",
  "owner-password",
  "owner-password-env",
  "fields",
  "lang",
  "language",
  "max-sentences",
  "endpoint",
  "api-key-env",
  "model",
  "target",
  "steps",
  "part",
  "max-pages",
  "concurrency",
  "title",
  "width",
  "height",
  "fit",
  "percent",
  "aspect",
  "background",
  "quality",
  "image",
  "brightness",
  "contrast",
  "saturation",
  "blur",
  "sharpen",
  "dpi",
  "boxes",
  "allow-dir",
]);

export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string | boolean>();
  const multiFlags = new Map<string, string[]>();

  const pushFlag = (key: string, val: string) => {
    flags.set(key, val);
    const list = multiFlags.get(key) ?? [];
    list.push(val);
    multiFlags.set(key, list);
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      if (eq > 0) {
        const key = token.slice(2, eq);
        pushFlag(key, token.slice(eq + 1));
      } else {
        const key = token.slice(2);
        if (VALUE_FLAGS.has(key) && i + 1 < argv.length) {
          pushFlag(key, argv[i + 1]);
          i += 1;
        } else {
          flags.set(key, true);
        }
      }
      continue;
    }
    if (token === "-o" && i + 1 < argv.length) {
      pushFlag("output", argv[i + 1]);
      i += 1;
      continue;
    }
    if (token === "-h") {
      flags.set("help", true);
      continue;
    }
    positionals.push(token);
  }

  return { positionals, flags, multiFlags };
}

export function getStringFlag(args: ParsedArgs, ...names: string[]): string | undefined {
  for (const name of names) {
    const v = args.flags.get(name);
    if (typeof v === "string") return v;
  }
  return undefined;
}

export function hasFlag(args: ParsedArgs, ...names: string[]): boolean {
  return names.some((n) => args.flags.get(n) === true);
}

export function getNumberFlag(
  args: ParsedArgs,
  name: string,
  fallback: number
): number {
  const raw = getStringFlag(args, name);
  if (raw === undefined) return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    throw new CliError(`Invalid numeric value for --${name}: "${raw}".`, EXIT_USAGE);
  }
  return num;
}

export function readInputBytes(filePath: string): Uint8Array {
  const abs = resolve(filePath);
  if (!existsSync(abs)) {
    throw new CliError(`Input file not found: ${filePath}`, EXIT_USAGE);
  }
  return new Uint8Array(readFileSync(abs));
}

export function resolveOutputPath(
  inputPath: string,
  suffix: string,
  ext: string | undefined,
  opts: { explicitOutput?: string; outDir?: string; inPlace?: boolean }
): string {
  if (opts.explicitOutput) return resolve(opts.explicitOutput);
  if (opts.inPlace) return resolve(inputPath);
  const name = buildOutputFilename(inputPath, suffix, ext);
  const targetDir = opts.outDir ? resolve(opts.outDir) : dirname(resolve(inputPath));
  return join(targetDir, name);
}

export function assertCanWrite(
  targetPath: string,
  opts: { overwrite?: boolean; inPlace?: boolean; dryRun?: boolean }
): void {
  if (opts.dryRun || opts.overwrite || opts.inPlace) return;
  if (existsSync(targetPath)) {
    throw new CliError(
      `Output already exists: ${targetPath}. Pass --overwrite or choose -o <path>.`,
      EXIT_EXISTS
    );
  }
}

export function atomicWriteFile(targetPath: string, bytes: Uint8Array): void {
  const dir = dirname(targetPath);
  mkdirSync(dir, { recursive: true });
  const tmpPath = join(dir, `.clearcut-${randomBytes(6).toString("hex")}.tmp`);
  try {
    writeFileSync(tmpPath, bytes);
    renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }
}

export function readPasswordOption(
  args: ParsedArgs,
  valueFlag: string,
  envFlag: string,
  allowStdin = true
): string | undefined {
  const direct = getStringFlag(args, valueFlag);
  if (direct !== undefined) return direct;

  const envName = getStringFlag(args, envFlag);
  if (envName) {
    const envVal = process.env[envName];
    if (envVal === undefined || envVal === "") {
      throw new CliError(
        `Environment variable "${envName}" (from --${envFlag}) is empty or unset.`,
        EXIT_PASSWORD
      );
    }
    return envVal;
  }

  if (allowStdin && hasFlag(args, "password-stdin")) {
    const stdinText = readFileSync(0, "utf8").replace(/\r?\n$/, "");
    if (!stdinText) {
      throw new CliError("No password received on stdin (--password-stdin).", EXIT_PASSWORD);
    }
    return stdinText;
  }

  return undefined;
}

export function getCacheDir(): string {
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
    return join(localAppData, "clearcut");
  }
  const xdg = process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
  return join(xdg, "clearcut");
}
