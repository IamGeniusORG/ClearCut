export const EXIT_OK = 0;
export const EXIT_RUNTIME = 1;
export const EXIT_USAGE = 2;
export const EXIT_PASSWORD = 3;
export const EXIT_MISSING_PACK = 4;
export const EXIT_EXISTS = 5;

export class CliError extends Error {
  readonly exitCode: number;
  constructor(message: string, exitCode = EXIT_RUNTIME) {
    super(message);
    this.name = "CliError";
    this.exitCode = exitCode;
  }
}

export interface CliOutputItem {
  path: string;
  bytes: number;
  pages?: number;
  width?: number;
  height?: number;
  note?: string;
}

export interface CliJsonOutput {
  ok: boolean;
  command: string;
  dryRun?: boolean;
  inputs: string[];
  outputs: CliOutputItem[];
  warnings: string[];
  durationMs: number;
  error?: string;
  data?: unknown;
}
