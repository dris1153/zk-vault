// Developer presets and formatters for SSH Key and Crypto Wallet items.

const SAFE_HOST_RE = /^(?:[a-zA-Z0-9._-]+|\[[a-fA-F0-9:]+\]|[a-fA-F0-9:]+)$/;
const SAFE_USER_RE = /^[a-zA-Z0-9._-]+$/;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * Build a safe `ssh` command (`ssh user@host` or `ssh -p <port> user@host`).
 * Rejects whitespace and shell metacharacters, and strips outer IPv6 brackets
 * so OpenSSH receives bare addresses without shell globbing.
 */
export function formatSshCommand(data: Record<string, unknown>): string | null {
  const rawHost = str(data.host);
  if (!rawHost || !SAFE_HOST_RE.test(rawHost) || rawHost.startsWith("-")) return null;
  const host =
    rawHost.startsWith("[") && rawHost.endsWith("]")
      ? rawHost.slice(1, -1)
      : rawHost;

  const username = str(data.username);
  if (username && (!SAFE_USER_RE.test(username) || username.startsWith("-"))) {
    return null;
  }

  const portRaw = str(data.port);
  let portNum: number | null = null;
  if (portRaw) {
    if (!/^\d{1,5}$/.test(portRaw)) return null;
    const n = Number(portRaw);
    if (n < 1 || n > 65535) return null;
    portNum = n;
  }

  const target = username ? `${username}@${host}` : host;
  return portNum && portNum !== 22 ? `ssh -p ${portNum} ${target}` : `ssh ${target}`;
}

export interface WalletNetworkPreset {
  id: string;
  label: string;
  network: string;
  derivationPath: string;
}

export const WALLET_NETWORKS: WalletNetworkPreset[] = [
  { id: "eth", label: "Ethereum / EVM", network: "Ethereum", derivationPath: "m/44'/60'/0'/0/0" },
  { id: "sol", label: "Solana", network: "Solana", derivationPath: "m/44'/501'/0'/0'" },
  { id: "btc", label: "Bitcoin", network: "Bitcoin", derivationPath: "m/84'/0'/0'/0/0" },
  { id: "bnb", label: "BNB Chain", network: "BNB Chain", derivationPath: "m/44'/60'/0'/0/0" },
  { id: "base", label: "Base", network: "Base", derivationPath: "m/44'/60'/0'/0/0" },
  { id: "arb", label: "Arbitrum", network: "Arbitrum", derivationPath: "m/44'/60'/0'/0/0" },
  { id: "pol", label: "Polygon", network: "Polygon", derivationPath: "m/44'/60'/0'/0/0" },
  { id: "tron", label: "Tron", network: "Tron", derivationPath: "m/44'/195'/0'/0/0" },
  { id: "ton", label: "TON", network: "TON", derivationPath: "m/44'/607'/0'" },
  { id: "sui", label: "Sui", network: "Sui", derivationPath: "m/44'/784'/0'/0'/0'" },
];

export const DEFAULT_DERIVATION_PATHS = new Set(
  WALLET_NETWORKS.map((w) => w.derivationPath),
);

const BARE_HOST_PORT_RE =
  /^(?:localhost|\[[0-9a-f:]+\]|(?:[a-z0-9-]+\.)+[a-z0-9-]+):\d{1,5}(?:$|[/?#])/i;

/** Restrict external anchor links strictly to http(s) schemes (supports bare host:port). */
export function normalizeSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hasExplicitScheme =
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !BARE_HOST_PORT_RE.test(trimmed);
  const candidate = hasExplicitScheme ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
