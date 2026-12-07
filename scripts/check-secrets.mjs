#!/usr/bin/env node
// Secret leak guard (docs/DECISIONS.md "Secrets management"). No dependencies.
// Reports file, line and kind of credential only: never the value itself.
//   node scripts/check-secrets.mjs            tracked files (+ env variable names); runs before every build
//   node scripts/check-secrets.mjs --staged   what is about to be committed (pre-commit hook)
//   node scripts/check-secrets.mjs --history  every commit in the repository
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const PATTERNS = {
  "Google API key": /AIza[0-9A-Za-z_\-]{35}/,
  "Mapbox token": /\b[ps]k\.eyJ[0-9A-Za-z_\-]{10,}\.[0-9A-Za-z_\-]{10,}/,
  "Supabase secret key": /sb_secret_[0-9A-Za-z_\-]{10,}/,
  "Supabase publishable key": /sb_publishable_[0-9A-Za-z_\-]{10,}/,
  "JWT (e.g. legacy service_role key)":
    /eyJ[0-9A-Za-z_\-]{10,}\.eyJ[0-9A-Za-z_\-]{10,}\.[0-9A-Za-z_\-]{10,}/,
  "OpenAI-style key": /\bsk-(?:proj-)?[0-9A-Za-z_\-]{20,}/,
  "Private key block": /-{5}BEGIN [A-Z ]*PRIVATE KEY-{5}/,
  "Database URL with password": /postgres(?:ql)?:\/\/[^:\s"'/]+:[^@\s"']{6,}@/,
  "Hard-coded secret":
    /\b(?:api[_-]?key|secret|password|token)\b\s*[:=]\s*["'][^"'\s]{16,}["']/i,
};

// Env files that may be committed (names only, no values).
const ALLOWED_ENV = /(^|\/)\.env\.example$/;
const ENV_FILE = /(^|\/)\.env(\.|$)/;
// A NEXT_PUBLIC_ variable is sent to every browser; these words mean it shouldn't be.
const PRIVATE_NAME =
  /SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|GEMINI|OPENAI|API_KEY/;
const SKIP = /(^|\/)(node_modules|\.next|\.git)(\/|$)|package-lock\.json$/;

/** Findings in one text: [{ line, kind }]. */
export function findSecrets(text) {
  const out = [];
  text.split(/\r?\n/).forEach((l, i) => {
    for (const [kind, re] of Object.entries(PATTERNS))
      if (re.test(l)) out.push({ line: i + 1, kind });
  });
  return out;
}

/** NEXT_PUBLIC_ names that look private (browser-exposed). Takes "NAME=value" text or code. */
export function exposedPrivateNames(text) {
  return [
    ...new Set([...text.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)].map((m) => m[0])),
  ].filter((n) => PRIVATE_NAME.test(n.slice("NEXT_PUBLIC_".length)));
}

const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "ignore"],
  });
const isBinary = (buf) => buf.subarray(0, 8000).includes(0);

function trackedFiles(root) {
  try {
    return git("ls-files", "-z").split("\0").filter(Boolean);
  } catch {
    // No git (e.g. some build environments): walk the folder, skipping local env files.
    const walk = (d) =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        const p = join(d, e.name);
        const rel = relative(root, p).replaceAll("\\", "/");
        if (SKIP.test(rel) || (ENV_FILE.test(rel) && !ALLOWED_ENV.test(rel)))
          return [];
        return e.isDirectory() ? walk(p) : [rel];
      });
    return walk(root);
  }
}

function main() {
  const mode = process.argv[2] ?? "";
  const root = process.cwd();
  const problems = [];
  const scan = (name, buf) => {
    if (SKIP.test(name) || isBinary(buf)) return;
    for (const f of findSecrets(buf.toString("utf8")))
      problems.push(`${name}:${f.line}  ${f.kind}`);
  };

  if (mode === "--staged") {
    const staged = git(
      "diff",
      "--cached",
      "--name-only",
      "--diff-filter=ACMR",
      "-z",
    )
      .split("\0")
      .filter(Boolean);
    for (const f of staged) {
      if (ENV_FILE.test(f) && !ALLOWED_ENV.test(f))
        problems.push(
          `${f}  env file must not be committed (only .env.example)`,
        );
      else
        scan(f, execFileSync("git", ["show", `:${f}`], { maxBuffer: 1 << 28 }));
    }
  } else if (mode === "--history") {
    for (const c of git("rev-list", "--all").split("\n").filter(Boolean)) {
      let file = "?";
      for (const l of git(
        "show",
        "--format=",
        "--unified=0",
        "--no-color",
        c,
      ).split("\n")) {
        if (l.startsWith("+++ b/")) file = l.slice(6);
        else if (l.startsWith("+") && !SKIP.test(file))
          for (const f of findSecrets(l.slice(1)))
            problems.push(`${c.slice(0, 7)} ${file}  ${f.kind}`);
        if (
          l.startsWith("+++ b/") &&
          ENV_FILE.test(file) &&
          !ALLOWED_ENV.test(file)
        )
          problems.push(`${c.slice(0, 7)} ${file}  env file was committed`);
      }
    }
  } else if (mode === "") {
    for (const f of trackedFiles(root)) {
      if (ENV_FILE.test(f) && !ALLOWED_ENV.test(f))
        problems.push(`${f}  env file is tracked by git`);
      else if (existsSync(f)) scan(f, readFileSync(f));
    }
    // Variable names only: values are never read into the report.
    for (const f of [".env.example", ".env.local", ".env"]) {
      if (!existsSync(f)) continue;
      const names = readFileSync(f, "utf8")
        .split(/\r?\n/)
        .map((l) => l.split("=")[0].trim())
        .join("\n");
      for (const n of exposedPrivateNames(names))
        problems.push(
          `${f}  ${n} looks private but NEXT_PUBLIC_ sends it to browsers`,
        );
    }
  } else {
    console.error("Usage: check-secrets.mjs [--staged | --history]");
    process.exit(2);
  }

  const unique = [...new Set(problems)];
  if (unique.length) {
    console.error(`Secret check failed (${unique.length}):`);
    for (const p of unique) console.error(`  ${p}`);
    console.error(
      "Move the value to .env.local (local) or Vercel environment variables (production).",
    );
    console.error(
      "If it was already committed or pushed, rotate the key at its provider.",
    );
    process.exit(1);
  }
  console.log(`Secret check passed${mode ? ` (${mode.slice(2)})` : ""}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main();
