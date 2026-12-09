/**
 * Zero-knowledge + no-Supabase guard:
 *   1. Crypto/vault layers MUST NEVER run in a server context (lib/server,
 *      app/api, instrumentation.ts, "use server", route handlers, or Server
 *      Components under app/).
 *   2. No file in app/, components/, lib/, scripts/, or instrumentation.ts may
 *      import @supabase/supabase-js or lib/supabase.
 *
 *   pnpm guard
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep, basename } from "node:path";

const APP_ROOTS = ["app", "components", "lib"];
const SUPABASE_ROOTS = ["app", "components", "lib", "scripts"];

const ZK_TARGET = String.raw`(?:@\/lib\/(?:crypto|vault|api)|(?:\.\.?\/)+(?:lib\/)?(?:crypto|vault|api))(?:\/[\w/.-]*)?`;
const BAD_ZK_IMPORT = new RegExp(
  String.raw`(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']${ZK_TARGET}["']`,
);

const SUPABASE_TARGET = String.raw`(?:@supabase\/supabase-js|@\/lib\/supabase|(?:\.\.?\/)+lib\/supabase)[\w/.-]*`;
const BAD_SUPABASE_IMPORT = new RegExp(
  String.raw`(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']${SUPABASE_TARGET}["']`,
);

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx|mjs|cjs|js)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

function isServerContext(file, content) {
  const base = basename(file);
  const parts = file.split(sep);

  if (base === "instrumentation.ts") return true;
  if (parts[0] === "lib" && parts[1] === "server") return true;
  if (/^\s*["']use server["']/m.test(content)) return true;
  if (/^route\.(ts|tsx)$/.test(base)) return true;
  if (parts[0] === "app" && parts.includes("api")) return true;
  if (
    parts[0] === "app" &&
    base !== "sw.ts" &&
    base !== "manifest.ts" &&
    !/^\s*["']use client["']/m.test(content)
  ) {
    return true;
  }
  return false;
}

const zkViolations = [];
const supabaseViolations = [];

const appFiles = APP_ROOTS.flatMap(walk);
if (existsSync("instrumentation.ts")) appFiles.push("instrumentation.ts");

for (const file of appFiles) {
  const content = readFileSync(file, "utf8");
  if (isServerContext(file, content) && BAD_ZK_IMPORT.test(content)) {
    zkViolations.push(file);
  }
}

const allFiles = SUPABASE_ROOTS.flatMap(walk);
if (existsSync("instrumentation.ts")) allFiles.push("instrumentation.ts");

for (const file of allFiles) {
  if (basename(file) === "check-no-plaintext-server.mjs") continue;
  const content = readFileSync(file, "utf8");
  if (BAD_SUPABASE_IMPORT.test(content)) {
    supabaseViolations.push(file);
  }
}

if (zkViolations.length || supabaseViolations.length) {
  if (zkViolations.length) {
    console.error(
      "\n  ZERO-KNOWLEDGE GUARD FAILED: server-context files import lib/crypto or lib/vault:\n",
    );
    for (const v of zkViolations) console.error(`   - ${v}`);
  }
  if (supabaseViolations.length) {
    console.error(
      "\n  SUPABASE GUARD FAILED: forbidden Supabase imports detected:\n",
    );
    for (const v of supabaseViolations) console.error(`   - ${v}`);
  }
  console.error("");
  process.exit(1);
}

console.log(
  "  guard passed: crypto/vault layer is client-only and zero Supabase imports exist.",
);
