import { utf8ToBytes } from '@noble/hashes/utils.js';
import { encryptWalletData, decryptWalletData } from './walletCrypto';

export async function runWalletCryptoTest() {
  const original = utf8ToBytes('FREEDOM_TEST_BACKUP_12345');
  const password = 'FreedomTest@2026!';

  const backup = await encryptWalletData(original, password);
  const restored = await decryptWalletData(backup, password);

  const success =
    original.length === restored.length &&
    original.every((byte, index) => byte === restored[index]);

  let wrongPasswordRejected = false;

  try {
    await decryptWalletData(backup, 'WrongPassword@2026!');
  } catch {
    wrongPasswordRejected = true;
  }

  return {
    encryption: 'PASS',
    correctPasswordRestore: success ? 'PASS' : 'FAIL',
    wrongPasswordRejected: wrongPasswordRejected ? 'PASS' : 'FAIL',
  };
}
