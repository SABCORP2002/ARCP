import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

export function isAllowedMimeType(mimeType: string): boolean {
  return Object.prototype.hasOwnProperty.call(ALLOWED_MIME_TYPES, mimeType);
}

export function maxBytesFor(mimeType: string): number {
  return mimeType === "application/pdf" ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
}

function mediaRoot(): string {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.MEDIA_DIR || "media");
}

/**
 * Persists an already-validated upload to local disk, under
 * media/<year>/<month>/<random>.<ext>, and returns the site-relative URL to
 * serve it at (the reverse proxy — Nginx/Caddy — serves /media/* as static
 * files in production; see deploy/). Never trusts the client-provided
 * filename beyond its validated mime type.
 */
export async function saveUpload(buffer: Buffer, mimeType: string): Promise<{ url: string; absolutePath: string }> {
  if (!isAllowedMimeType(mimeType)) throw new Error(`Unsupported file type: ${mimeType}`);
  if (buffer.length > maxBytesFor(mimeType)) throw new Error("File is too large");

  const extension = ALLOWED_MIME_TYPES[mimeType];
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const filename = `${randomBytes(16).toString("hex")}.${extension}`;

  const relativeDir = path.join(year, month);
  // turbopackIgnore: this path is resolved at runtime from MEDIA_DIR (a VPS
  // disk path outside the deployable tree), not a build-time asset — tracing
  // it would otherwise bundle the whole project into the server output.
  const absoluteDir = path.join(/* turbopackIgnore: true */ mediaRoot(), relativeDir);
  await fs.mkdir(absoluteDir, { recursive: true });

  const absolutePath = path.join(/* turbopackIgnore: true */ absoluteDir, filename);
  await fs.writeFile(absolutePath, buffer);

  const url = `/media/${relativeDir.split(path.sep).join("/")}/${filename}`;
  return { url, absolutePath };
}
