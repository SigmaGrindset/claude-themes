import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * A new browser profile that already says the Windows password isn't blank. Without that, full Chromium checks by signing in
 * with an empty password, and Windows locks the account after a few of those. The answer has to be newer than the last password change.
 */
export async function newProfile(): Promise<string> {
  const profile = await mkdtemp(path.join(tmpdir(), 'claude-themes-profile-'));
  const microsecondsSince1601 = `${Date.now() + 11_644_473_600_000}000`;
  const state = { password_manager: { os_password_blank: false, os_password_last_changed: microsecondsSince1601 } };
  await writeFile(path.join(profile, 'Local State'), JSON.stringify(state));
  return profile;
}
