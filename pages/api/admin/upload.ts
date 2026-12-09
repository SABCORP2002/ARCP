import fs from "node:fs/promises";
import type { NextApiRequest, NextApiResponse } from "next";
import formidable from "formidable";
import { requireApiSession } from "@/lib/adminAuth";
import { isAllowedMimeType, maxBytesFor, saveUpload } from "@/lib/storage";

// formidable needs the raw request stream; Next's default JSON body parser
// must stay off for this route.
export const config = { api: { bodyParser: false } };

export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).end();
    return;
  }

  const session = await requireApiSession(request, response);
  if (!session) return;

  const form = formidable({ maxFileSize: 20 * 1024 * 1024, maxFiles: 1 });
  let tempPath: string | undefined;

  try {
    const [, files] = await form.parse(request);
    const uploaded = Array.isArray(files.file) ? files.file[0] : undefined;
    if (!uploaded) {
      response.status(400).json({ error: "No file provided (expected field name 'file')" });
      return;
    }
    tempPath = uploaded.filepath;

    const mimeType = uploaded.mimetype || "";
    if (!isAllowedMimeType(mimeType)) {
      response.status(400).json({ error: `Unsupported file type: ${mimeType}` });
      return;
    }
    if (uploaded.size > maxBytesFor(mimeType)) {
      response.status(400).json({ error: "File is too large" });
      return;
    }

    const buffer = await fs.readFile(uploaded.filepath);
    const { url } = await saveUpload(buffer, mimeType);
    response.status(200).json({ url });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Upload failed" });
  } finally {
    if (tempPath) await fs.unlink(tempPath).catch(() => undefined);
  }
}
