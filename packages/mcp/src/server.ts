#!/usr/bin/env node
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { fromJsonSchema, McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { DirSandbox, parseAllowDirs, SandboxError } from "./sandbox.js";

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

const here = dirname(fileURLToPath(import.meta.url));
const localMonorepoCli = resolve(here, "..", "..", "cli", "dist", "bin.js");

function resolveCliBin(): string {
  // 1. Prefer Node module resolution for installed/hoisted `clearcut-cli` package
  try {
    return require.resolve("clearcut-cli/dist/bin.js");
  } catch {
    // Package not resolvable via node_modules (e.g. running inside monorepo before publish)
  }
  // 2. Fallback to sibling workspace build when running inside the ClearCut repo
  if (existsSync(localMonorepoCli)) return localMonorepoCli;
  throw new Error(
    "Could not locate clearcut-cli/dist/bin.js. Install clearcut-cli (npm i -g clearcut-cli) or run npm run build:cli in the monorepo."
  );
}

function argPair(flag: string, value: unknown): string[] {
  if (value === undefined || value === null || value === "") return [];
  return [flag, String(value)];
}

async function runCli(args: string[]): Promise<{ ok: boolean; stdout: string; stderr: string; exitCode: number }> {
  const cliBin = resolveCliBin();
  try {
    const res = await execFileAsync(process.execPath, [cliBin, ...args], {
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    return { ok: true, stdout: res.stdout, stderr: res.stderr, exitCode: 0 };
  } catch (err) {
    const e = err as { code?: number; stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? e.message ?? String(err),
      exitCode: typeof e.code === "number" ? e.code : 1,
    };
  }
}

function formatResult(res: { ok: boolean; stdout: string; stderr: string; exitCode: number }) {
  const text = (res.stdout || res.stderr || JSON.stringify({ ok: res.ok, exitCode: res.exitCode })).trim();
  return {
    content: [{ type: "text" as const, text }],
    isError: !res.ok,
  };
}

function createServer(sandbox: DirSandbox): McpServer {
  const server = new McpServer(
    { name: "clearcut-mcp-server", version: "3.1.0" },
    { capabilities: { tools: {} } }
  );

  server.registerTool(
    "clearcut_list",
    {
      title: "List ClearCut Tools",
      description: "List available ClearCut CLI tools (PDF and Image).",
      inputSchema: fromJsonSchema<{ readyOnly?: boolean; json?: boolean }>({
        type: "object",
        properties: {
          readyOnly: { type: "boolean", description: "Only show CLI-ready tools." },
          json: { type: "boolean", description: "Return full JSON manifest metadata." },
        },
        additionalProperties: false,
      }),
    },
    async ({ readyOnly, json }) => {
      const args = ["list"];
      if (readyOnly) args.push("--ready");
      if (json) args.push("--json");
      return formatResult(await runCli(args));
    }
  );

  server.registerTool(
    "clearcut_info",
    {
      title: "Inspect File Metadata",
      description: "Inspect local PDF/image metadata (page count, dimensions, encryption status). Path must be inside --allow-dir.",
      inputSchema: fromJsonSchema<{ path: string }>({
        type: "object",
        properties: {
          path: { type: "string", description: "Input file path inside an allowed directory." },
        },
        required: ["path"],
        additionalProperties: false,
      }),
    },
    async ({ path }) => {
      try {
        const safePath = sandbox.assertAllowed(path, "input path");
        return formatResult(await runCli(["info", safePath, "--json"]));
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: err instanceof SandboxError ? err.message : String(err) }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "clearcut_pdf",
    {
      title: "Run ClearCut PDF Tool",
      description: "Execute a local ClearCut PDF tool (merge, split, organize, rotate, compress, repair, protect, unlock, ocr, summarize, pdf-to-jpg, pdf-to-powerpoint, redact, etc.) strictly inside --allow-dir.",
      inputSchema: fromJsonSchema<{
        tool: string;
        inputs: string[];
        output?: string;
        outDir?: string;
        overwrite?: boolean;
        offline?: boolean;
        options?: Record<string, string | number | boolean>;
      }>({
        type: "object",
        properties: {
          tool: { type: "string", description: "PDF tool name, e.g. merge, compress, summarize, pdf-to-jpg." },
          inputs: { type: "array", items: { type: "string" }, minItems: 1, description: "Input PDF/image file paths." },
          output: { type: "string", description: "Optional explicit output file path." },
          outDir: { type: "string", description: "Optional output directory." },
          overwrite: { type: "boolean", description: "Allow overwriting existing output files." },
          offline: { type: "boolean", description: "Block network downloads (OCR/BYO LLM)." },
          options: { type: "object", description: "Additional CLI flags as key/value pairs (e.g. { ranges: '1-2', dpi: 150 })." },
        },
        required: ["tool", "inputs"],
        additionalProperties: false,
      }),
    },
    async ({ tool, inputs, output, outDir, overwrite, offline, options }) => {
      try {
        const safeInputs = inputs.map((p) => sandbox.assertAllowed(p, "input path"));
        const args = ["pdf", tool, ...safeInputs, "--json"];
        if (output) args.push("-o", sandbox.assertAllowed(output, "output path"));
        if (outDir) args.push("--out-dir", sandbox.assertAllowed(outDir, "outDir"));
        if (overwrite) args.push("--overwrite");
        if (offline) args.push("--offline");
        if (options) {
          for (const [k, v] of Object.entries(options)) {
            if (!/^[a-z0-9-]+$/i.test(k)) {
              throw new SandboxError(`Invalid option name "${k}".`);
            }
            if (typeof v === "boolean") {
              if (v) args.push(`--${k}`);
            } else {
              args.push(...argPair(`--${k}`, v));
            }
          }
        }
        return formatResult(await runCli(args));
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: err instanceof SandboxError ? err.message : String(err) }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "clearcut_image",
    {
      title: "Run ClearCut Image Tool",
      description: "Execute a local ClearCut Image tool (compress-svg, compress, resize, crop, rotate, convert-to-jpg, convert-from-jpg, watermark, meme, editor) strictly inside --allow-dir.",
      inputSchema: fromJsonSchema<{
        tool: string;
        inputs: string[];
        output?: string;
        outDir?: string;
        overwrite?: boolean;
        options?: Record<string, string | number | boolean>;
      }>({
        type: "object",
        properties: {
          tool: { type: "string", description: "Image tool name, e.g. compress, resize, crop, rotate, watermark." },
          inputs: { type: "array", items: { type: "string" }, minItems: 1, description: "Input image file paths." },
          output: { type: "string", description: "Optional explicit output file path." },
          outDir: { type: "string", description: "Optional output directory." },
          overwrite: { type: "boolean", description: "Allow overwriting existing output files." },
          options: { type: "object", description: "Additional CLI flags as key/value pairs (e.g. { width: 800, quality: 80 })." },
        },
        required: ["tool", "inputs"],
        additionalProperties: false,
      }),
    },
    async ({ tool, inputs, output, outDir, overwrite, options }) => {
      try {
        const safeInputs = inputs.map((p) => sandbox.assertAllowed(p, "input path"));
        const args = ["image", tool, ...safeInputs, "--json"];
        if (output) args.push("-o", sandbox.assertAllowed(output, "output path"));
        if (outDir) args.push("--out-dir", sandbox.assertAllowed(outDir, "outDir"));
        if (overwrite) args.push("--overwrite");
        if (options) {
          for (const [k, v] of Object.entries(options)) {
            if (!/^[a-z0-9-]+$/i.test(k)) {
              throw new SandboxError(`Invalid option name "${k}".`);
            }
            if (typeof v === "boolean") {
              if (v) args.push(`--${k}`);
            } else {
              if (k === "image" && typeof v === "string") {
                args.push("--image", sandbox.assertAllowed(v, "watermark image path"));
              } else {
                args.push(...argPair(`--${k}`, v));
              }
            }
          }
        }
        return formatResult(await runCli(args));
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: err instanceof SandboxError ? err.message : String(err) }],
          isError: true,
        };
      }
    }
  );

  return server;
}

const allowDirs = parseAllowDirs(process.argv.slice(2));
let sandbox: DirSandbox;
try {
  sandbox = new DirSandbox(allowDirs);
} catch (err) {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.stderr.write("Usage: clearcut-mcp --allow-dir <path> [--allow-dir <path2> ...]\n");
  process.exit(2);
}

serveStdio(() => createServer(sandbox), {
  onerror: (err) => {
    process.stderr.write(`[clearcut-mcp] ${err.message}\n`);
  },
});
