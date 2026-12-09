// Validates .env.local (or .env.example with --examples) before a VPS
// deploy. Refuses to continue on a missing/placeholder secret, a malformed
// URL, or a missing persistent directory — scripts/deploy.mjs runs this
// first and stops if it fails.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const useExamples = process.argv.includes("--examples");
const environmentPath = path.join(root, useExamples ? ".env.example" : ".env.local");
const problems = [];

function parseEnvironment(filePath) {
  if (!fs.existsSync(filePath)) {
    problems.push(`Missing ${path.relative(root, filePath)}`);
    return {};
  }
  const values = {};
  for (const sourceLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = sourceLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

function validUrl(value, name, { allowHttp = false } = {}) {
  try {
    const url = new URL(value);
    if (!useExamples && url.protocol !== "https:" && !(allowHttp && ["127.0.0.1", "localhost"].includes(url.hostname))) {
      problems.push(`${name} must use HTTPS`);
    }
    return url;
  } catch {
    problems.push(`${name} is not a valid absolute URL`);
    return null;
  }
}

const environment = parseEnvironment(environmentPath);

for (const name of ["DATABASE_URL", "SESSION_SECRET", "ADMIN_EMAIL", "ADMIN_PASSWORD", "NEXT_PUBLIC_SITE_URL", "FORM_ALLOWED_ORIGINS"]) {
  if (!environment[name]) problems.push(`${name} is required`);
}

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 19)) problems.push("Node.js 20.19 or newer is required");

if (!useExamples) {
  const placeholder = /replace-with|copy-the|validation-only|example\.com/i;
  for (const [name, value] of Object.entries({
    SESSION_SECRET: environment.SESSION_SECRET,
    ADMIN_EMAIL: environment.ADMIN_EMAIL,
    ADMIN_PASSWORD: environment.ADMIN_PASSWORD,
  })) {
    if (placeholder.test(value || "")) problems.push(`${name} still contains an example value`);
  }
  if ((environment.SESSION_SECRET || "").length < 32) problems.push("SESSION_SECRET must contain at least 32 characters");
  if ((environment.ADMIN_PASSWORD || "").length < 14) problems.push("ADMIN_PASSWORD must contain at least 14 characters");
}

if (environment.DATABASE_URL && !/^postgres(ql)?:\/\//.test(environment.DATABASE_URL)) {
  problems.push("DATABASE_URL must be a postgres:// connection string");
}

const siteUrl = validUrl(environment.NEXT_PUBLIC_SITE_URL || "", "NEXT_PUBLIC_SITE_URL");
if (!useExamples && siteUrl) {
  const allowedOrigins = (environment.FORM_ALLOWED_ORIGINS || "").split(",").map((value) => value.trim().replace(/\/$/, ""));
  if (!allowedOrigins.includes(siteUrl.origin)) problems.push("FORM_ALLOWED_ORIGINS must include NEXT_PUBLIC_SITE_URL");
  if (allowedOrigins.some((origin) => /localhost|127\.0\.0\.1/i.test(origin))) {
    problems.push("FORM_ALLOWED_ORIGINS must not contain localhost in production");
  }
}

const mediaDir = path.join(root, environment.MEDIA_DIR || "media");
try {
  fs.accessSync(mediaDir, fs.constants.R_OK | fs.constants.W_OK);
} catch {
  problems.push(`${path.relative(root, mediaDir)} must exist and be writable (mkdir -p it, see DEPLOYMENT-ULTAHOST.md)`);
}

if (problems.length) {
  console.error("Deployment preflight failed:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log(useExamples
  ? "Deployment examples contain every required setting."
  : "Deployment preflight passed: secrets, URLs and persistent directories are valid.");
