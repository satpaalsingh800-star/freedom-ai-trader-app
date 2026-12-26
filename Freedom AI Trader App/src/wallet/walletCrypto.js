import { getRandomBytesAsync } from 'expo-crypto';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import {
  utf8ToBytes,
  bytesToHex,
  hexToBytes,
} from '@noble/hashes/utils.js';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';

const VERSION = 1;
const N = 2 ** 15;
const R = 8;
const P = 1;
const KEY_LENGTH = 32;
const PRIVATE_KEY_LENGTH = 32;
const ENCRYPTED_KEY_LENGTH = 48;

const AAD = utf8ToBytes('FREEDOM_WALLET_BACKUP_V1');

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 12) {
    throw new Error('Password must contain at least 12 characters.');
  }
}

function validateWalletData(data) {
  if (!(data instanceof Uint8Array) || data.length !== PRIVATE_KEY_LENGTH) {
    throw new Error('Wallet data must be exactly 32 bytes.');
  }
}

async function deriveKey(password, salt) {
  return scryptAsync(utf8ToBytes(password), salt, {
    N,
    r: R,
    p: P,
    dkLen: KEY_LENGTH,
    maxmem: 64 * 1024 * 1024,
    asyncTick: 100,
  });
}

export async function encryptWalletData(data, password) {
  validatePassword(password);
  validateWalletData(data);

  const salt = await getRandomBytesAsync(16);
  const nonce = await getRandomBytesAsync(24);
  const key = await deriveKey(password, salt);

  try {
    const cipher = xchacha20poly1305(key, nonce, AAD);
    const encrypted = cipher.encrypt(data);

    if (encrypted.length !== ENCRYPTED_KEY_LENGTH) {
      throw new Error('Wallet encryption failed.');
    }

    return {
      format: 'FREEDOM_WALLET_BACKUP',
      version: VERSION,
      kdf: 'scrypt',
      cipher: 'XChaCha20-Poly1305',
      salt: bytesToHex(salt),
      nonce: bytesToHex(nonce),
      ciphertext: bytesToHex(encrypted),
    };
  } finally {
    key.fill(0);
    salt.fill(0);
    nonce.fill(0);
  }
}

export async function decryptWalletData(backup, password) {
  validatePassword(password);

  if (
    !backup ||
    backup.format !== 'FREEDOM_WALLET_BACKUP' ||
    backup.version !== VERSION ||
    backup.kdf !== 'scrypt' ||
    backup.cipher !== 'XChaCha20-Poly1305'
  ) {
    throw new Error('Invalid or unsupported wallet backup.');
  }

  if (
    typeof backup.salt !== 'string' ||
    !/^[0-9a-f]{32}$/i.test(backup.salt) ||
    typeof backup.nonce !== 'string' ||
    !/^[0-9a-f]{48}$/i.test(backup.nonce) ||
    typeof backup.ciphertext !== 'string' ||
    !/^[0-9a-f]{96}$/i.test(backup.ciphertext)
  ) {
    throw new Error('Wallet backup data is invalid.');
  }

  const salt = hexToBytes(backup.salt);
  const nonce = hexToBytes(backup.nonce);
  const ciphertext = hexToBytes(backup.ciphertext);
  const key = await deriveKey(password, salt);

  try {
    const cipher = xchacha20poly1305(key, nonce, AAD);
    const decrypted = cipher.decrypt(ciphertext);

    if (decrypted.length !== PRIVATE_KEY_LENGTH) {
      decrypted.fill(0);
      throw new Error('Invalid wallet key data.');
    }

    return decrypted;
  } finally {
    key.fill(0);
    salt.fill(0);
    nonce.fill(0);
    ciphertext.fill(0);
  }
}
