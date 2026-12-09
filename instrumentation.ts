// Next.js server startup hook: automatically applies pending PostgreSQL
// migrations when running in the Node.js runtime with DATABASE_URL configured.
// IMPORTANT: keep the dynamic import strictly inside `if (process.env.NEXT_RUNTIME === "nodejs") { ... }`
// (NOT after an early `!== "nodejs"` return) so Webpack's Edge compiler prunes the branch.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.DATABASE_URL?.trim()) {
      console.warn(
        "[instrumentation] DATABASE_URL is unset - skipping startup DB migrations.",
      );
      return;
    }

    try {
      const { ensureMigrated } = await import("./lib/server/migrate");
      await ensureMigrated();
    } catch (err) {
      console.error(
        "[instrumentation] Startup DB migration failed (will retry on first request):",
        (err as Error).message,
      );
    }
  }
}
