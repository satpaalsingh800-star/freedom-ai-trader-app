import { getRandomBytesAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Wallet, computeAddress } from 'ethers';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import {
  encryptWalletData,
  decryptWalletData,
} from './walletCrypto';

const STORAGE_KEY = 'FREEDOM_BNB_WALLET_V1';

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 12) {
    throw new Error('Password must contain at least 12 characters.');
  }
}

function validateAddress(address) {
  if (typeof address !== 'string' || !/^0x[0-9a-f]{40}$/i.test(address)) {
    throw new Error('Wallet address is invalid.');
  }
}

function validateRecord(record) {
  if (
    !record ||
    record.version !== 1 ||
    typeof record.address !== 'string' ||
    !record.backup
  ) {
    throw new Error('Stored wallet data is invalid.');
  }

  validateAddress(record.address);
}

async function generatePrivateKey() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const randomBytes = await getRandomBytesAsync(32);
    const privateKey = '0x' + bytesToHex(randomBytes);
    randomBytes.fill(0);

    try {
      computeAddress(privateKey);
      return privateKey;
    } catch {
      // Retry invalid random private key.
    }
  }

  throw new Error('Secure wallet key generation failed.');
}

async function saveEncryptedWallet(address, backup) {
  validateAddress(address);

  const record = {
    version: 1,
    address,
    backup,
  };

  await SecureStore.setItemAsync(
    STORAGE_KEY,
    JSON.stringify(record),
    {
      keychainAccessible:
        SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }
  );
}

export async function hasWallet() {
  const stored = await SecureStore.getItemAsync(STORAGE_KEY);
  return Boolean(stored);
}

export async function getWalletAddress() {
  const stored = await SecureStore.getItemAsync(STORAGE_KEY);

  if (!stored) return null;

  let record;

  try {
    record = JSON.parse(stored);
    validateRecord(record);
  } catch {
    throw new Error('Stored wallet data is invalid.');
  }

  return record.address;
}

export async function createWallet(password) {
  validatePassword(password);

  if (await hasWallet()) {
    throw new Error('A wallet already exists. Do not overwrite it.');
  }

  const privateKey = await generatePrivateKey();
  const address = computeAddress(privateKey);
  const privateKeyBytes = hexToBytes(privateKey.slice(2));

  try {
    const backup = await encryptWalletData(
      privateKeyBytes,
      password
    );

    await saveEncryptedWallet(address, backup);

    return { address };
  } finally {
    privateKeyBytes.fill(0);
  }
}

export async function unlockWallet(password) {
  validatePassword(password);

  const stored = await SecureStore.getItemAsync(STORAGE_KEY);

  if (!stored) {
    throw new Error('No wallet found on this device.');
  }

  let record;

  try {
    record = JSON.parse(stored);
    validateRecord(record);
  } catch {
    throw new Error('Stored wallet data is invalid.');
  }

  let privateKeyBytes;

  try {
    privateKeyBytes = await decryptWalletData(
      record.backup,
      password
    );

    if (privateKeyBytes.length !== 32) {
      throw new Error('Invalid private key data.');
    }

    const privateKey = '0x' + bytesToHex(privateKeyBytes);
    const actualAddress = computeAddress(privateKey);

    if (actualAddress.toLowerCase() !== record.address.toLowerCase()) {
      throw new Error('Wallet address verification failed.');
    }

    return new Wallet(privateKey);
  } finally {
    privateKeyBytes?.fill(0);
  }
}

export async function exportEncryptedWalletBackup() {
  const stored = await SecureStore.getItemAsync(STORAGE_KEY);

  if (!stored) {
    throw new Error('No wallet found on this device.');
  }

  let record;

  try {
    record = JSON.parse(stored);
    validateRecord(record);
  } catch {
    throw new Error('Stored wallet data is invalid.');
  }

  return JSON.stringify({
    format: 'FREEDOM_BNB_ENCRYPTED_BACKUP',
    version: 1,
    address: record.address,
    backup: record.backup,
  });
}

export async function importWalletBackup(backupText, password) {
  validatePassword(password);

  if (await hasWallet()) {
    throw new Error('A wallet already exists. Do not overwrite it.');
  }

  if (
    typeof backupText !== 'string' ||
    backupText.length > 100000
  ) {
    throw new Error('Backup file is too large or invalid.');
  }

  let imported;

  try {
    imported = JSON.parse(backupText);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }

  if (
    imported?.format !== 'FREEDOM_BNB_ENCRYPTED_BACKUP' ||
    imported?.version !== 1 ||
    !imported?.backup
  ) {
    throw new Error('Unsupported Freedom BNB backup.');
  }

  validateAddress(imported.address);

  let privateKeyBytes;

  try {
    privateKeyBytes = await decryptWalletData(
      imported.backup,
      password
    );

    if (privateKeyBytes.length !== 32) {
      throw new Error('Invalid private key in backup.');
    }

    const privateKey = '0x' + bytesToHex(privateKeyBytes);
    const address = computeAddress(privateKey);

    if (address.toLowerCase() !== imported.address.toLowerCase()) {
      throw new Error('Backup address verification failed.');
    }

    await saveEncryptedWallet(address, imported.backup);

    return { address };
  } finally {
    privateKeyBytes?.fill(0);
  }
}
