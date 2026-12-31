import { getQpdf } from "./qpdf-client";

export interface ProtectPdfOptions {
  userPassword: string;
  ownerPassword?: string;
  bits?: 256 | 128;
  allowPrint?: boolean;
  allowModify?: boolean;
  allowExtract?: boolean;
  allowAnnotate?: boolean;
}

export async function protectPdf(
  sourceBytes: Uint8Array,
  options: ProtectPdfOptions
): Promise<{ bytes: Uint8Array; warnings: string[] }> {
  const userPw = options.userPassword;
  if (!userPw) {
    throw new Error("Enter a password to protect the PDF.");
  }
  const ownerPw = options.ownerPassword?.trim() || userPw;

  const qpdf = await getQpdf();
  const { output, warnings } = await qpdf.encrypt(sourceBytes, {
    userPassword: userPw,
    ownerPassword: ownerPw,
    bits: options.bits ?? 256,
    allow: {
      print: options.allowPrint ?? true,
      modify: options.allowModify ?? false,
      extract: options.allowExtract ?? false,
      annotate: options.allowAnnotate ?? false,
    },
  });
  return { bytes: new Uint8Array(output), warnings };
}

export async function unlockPdf(
  sourceBytes: Uint8Array,
  password: string
): Promise<{ bytes: Uint8Array; warnings: string[] }> {
  const qpdf = await getQpdf();
  try {
    const { output, warnings } = await qpdf.decrypt(sourceBytes, { password });
    return {
      bytes: new Uint8Array(output),
      warnings: warnings.map((w) => w.replace(/^(?:in|input)\.pdf:\s*/i, "")),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Decryption failed.";
    throw new Error(msg.replace(/^(?:in|input)\.pdf:\s*/i, ""));
  }
}
