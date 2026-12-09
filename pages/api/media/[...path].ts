// Local-disk fallback for serving uploaded media through Node. In production
// behind Nginx/Caddy, the reverse proxy's static `/media/` location serves
// these files directly and this route is never reached (faster, no Node
// overhead) — see deploy/. This route exists so the app still works
// correctly if that static location is ever missing or misconfigured, and so
// `npm run dev` can preview uploads without any proxy in front of it.
import fs from "node:fs";
import path from "node:path";
import type { NextApiRequest, NextApiResponse } from "next";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

export default function handler(request: NextApiRequest, response: NextApiResponse) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    response.status(405).end();
    return;
  }

  const segments = request.query.path;
  const parts = Array.isArray(segments) ? segments : [segments || ""];
  if (parts.some((part) => !part || part.includes("..") || part.includes("\0"))) {
    response.status(400).end();
    return;
  }

  const mediaRoot = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.MEDIA_DIR || "media");
  const resolved = path.resolve(mediaRoot, ...parts);
  if (!resolved.startsWith(mediaRoot + path.sep)) {
    response.status(400).end();
    return;
  }

  const contentType = CONTENT_TYPES[path.extname(resolved).toLowerCase()];
  if (!contentType) {
    response.status(404).end();
    return;
  }

  fs.stat(resolved, (statError, stats) => {
    if (statError || !stats.isFile()) {
      response.status(404).end();
      return;
    }
    response.setHeader("Content-Type", contentType);
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (request.method === "HEAD") {
      response.status(200).end();
      return;
    }
    fs.createReadStream(resolved).pipe(response);
  });
}
