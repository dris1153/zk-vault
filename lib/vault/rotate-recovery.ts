// Rotate the 24-word recovery key (e.g. the paper was lost) without changing the
// master password. The DEK is re-wrapped under a fresh recovery KEK and a single
// atomic jsonb_set update persists saltRecovery + wrapped_dek_recovery.

import { rotateRecovery } from "@/lib/crypto";
import { getVaultConfig, updateRecoveryWrap } from "@/lib/api/vault-config";
import { useSession } from "./session";

/** Returns the new 24 words to show the user once. Throws if locked/not signed in. */
export async function rotateRecoveryKey(): Promise<string[]> {
  const dek = useSession.getState().dek;
  if (!dek) throw new Error("Vault is locked");

  const cfg = await getVaultConfig();
  if (!cfg) throw new Error("No vault config found");

  // rotateRecovery self-checks the new wrap before returning (no silent brick).
  const result = await rotateRecovery(dek, cfg);
  await updateRecoveryWrap({
    saltRecovery: result.kdfParams.saltRecovery,
    wrappedDekRecovery: result.wrappedDekRecovery,
  });
  return result.recoveryWords;
}
