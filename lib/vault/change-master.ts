// Change the master password: verify current, re-wrap the DEK locally, and
// atomically rotate auth_hash + saltMaster + wrapped_dek_master in one Postgres
// transaction. The recovery wrap is untouched; biometric enrollment is cleared
// because its bundled authSecret is now stale.

import {
  changeMaster,
  unlockWithMaster,
  deriveAuthSecret,
} from "@/lib/crypto";
import { getVaultConfig, rotateMasterOnServer } from "@/lib/api/vault-config";
import { getVaultEmail } from "./identity";
import { useSession } from "./session";
import { clearBiometric } from "./webauthn";

export async function changeMasterPassword(
  currentMaster: string,
  newMaster: string,
): Promise<void> {
  const dek = useSession.getState().dek;
  if (!dek) throw new Error("Vault is locked");

  const cfg = await getVaultConfig();
  if (!cfg) throw new Error("No vault config found");

  // Verify the current master by unwrapping locally (throws on wrong password).
  await unlockWithMaster(currentMaster, cfg);

  const email = getVaultEmail();
  if (!email) throw new Error("No vault email in this session");

  const oldAuth = await deriveAuthSecret(currentMaster, email);
  const result = await changeMaster(dek, newMaster, email, cfg);

  await rotateMasterOnServer({
    currentAuthSecret: oldAuth,
    newAuthSecret: result.authSecret,
    saltMaster: result.kdfParams.saltMaster,
    wrappedDekMaster: result.wrappedDekMaster,
  });

  await clearBiometric();
}
