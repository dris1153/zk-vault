// Browser-only fetch wrapper for same-origin zero-knowledge /api/* routes.

export class ApiHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (typeof window === "undefined") {
    throw new Error("apiFetch() is browser-only - never call it server-side");
  }

  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers,
  });

  const contentType = res.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const data: unknown = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const errField =
      data && typeof data === "object" && "error" in data
        ? (data as { error?: unknown }).error
        : undefined;
    const msg =
      typeof errField === "string" && errField.length > 0
        ? errField
        : `Request failed (${res.status})`;
    throw new ApiHttpError(res.status, msg);
  }

  if (!isJson || data === null) {
    throw new Error(`Unexpected non-JSON response (${res.status})`);
  }

  return data as T;
}
