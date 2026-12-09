import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const VERSION_PREFIX = 'v1';

/**
 * Derives a 32-byte AES-256 key from VAULT_ENCRYPTION_KEY.
 * Accepts a 64-character hex string (recommended), 44-char base64 (32 bytes),
 * or hashes any non-empty secret with SHA-256 to guarantee 32 bytes.
 */
function getEncryptionKey(): Buffer {
  const rawKey = process.env.VAULT_ENCRYPTION_KEY?.trim();
  if (!rawKey) {
    throw new Error(
      'VAULT_ENCRYPTION_KEY nao configurada nas variaveis de ambiente.'
    );
  }

  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }

  const base64Buf = Buffer.from(rawKey, 'base64');
  if (base64Buf.length === 32 && base64Buf.toString('base64') === rawKey) {
    return base64Buf;
  }

  return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

/**
 * Encrypts a plaintext secret using AES-256-GCM with a random 96-bit IV.
 * Output format: v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>
 */
export function encryptVaultSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX,
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

/**
 * Decrypts an AES-256-GCM payload created by encryptVaultSecret.
 */
export function decryptVaultSecret(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error('Formato de senha criptografada invalido no cofre.');
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(dataB64, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}
