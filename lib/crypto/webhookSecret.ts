import crypto from 'node:crypto';

// The key must be exactly 32 bytes (256 bits) for AES-256-GCM.
// We expect a hex string in the env var.
function getEncryptionKey(): string {
  const key = process.env.CRM_WEBHOOK_ENCRYPTION_KEY || "";
  if (!key && process.env.NODE_ENV !== "test") {
    console.warn("⚠️ CRM_WEBHOOK_ENCRYPTION_KEY is not set in environment.");
  }
  return key;
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

/**
 * Encrypts a raw secret using AES-256-GCM.
 * @param rawSecret The raw random string to encrypt.
 * @returns A composite string `iv:authTag:encryptedText`
 */
export function encryptSecret(rawSecret: string): string {
  const keyHex = getEncryptionKey();
  if (!keyHex || keyHex.length !== 64) {
    throw new Error('CRM_WEBHOOK_ENCRYPTION_KEY must be a 64-character hex string (32 bytes).');
  }

  const key = Buffer.from(keyHex, 'hex');
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(rawSecret, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypts an encrypted secret composite string.
 * @param ciphertext The string returned from `encryptSecret`.
 * @returns The raw secret.
 */
export function decryptSecret(ciphertext: string): string {
  const keyHex = getEncryptionKey();
  if (!keyHex || keyHex.length !== 64) {
    throw new Error('CRM_WEBHOOK_ENCRYPTION_KEY must be a 64-character hex string (32 bytes).');
  }

  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid ciphertext format. Expected iv:authTag:encryptedText.');
  }

  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encryptedText = parts[2];
  const key = Buffer.from(keyHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Generates an HMAC-SHA256 signature for a given payload using the raw secret.
 * @param payload The raw string (JSON) to sign.
 * @param rawSecret The raw secret.
 * @returns The hex representation of the signature.
 */
export function signPayload(payload: string, rawSecret: string): string {
  return crypto.createHmac('sha256', rawSecret).update(payload).digest('hex');
}

/**
 * Encrypts a JSON payload using the raw secret as the key (AES-256-GCM).
 * @param payload The JSON object or string to encrypt.
 * @param rawSecret The raw hex secret (32 bytes).
 * @returns An object containing { iv, tag, ciphertext }
 */
export function encryptPayload(payload: any, rawSecret: string): { iv: string; tag: string; ciphertext: string } {
  const secretKey = Buffer.from(rawSecret, 'hex');
  if (secretKey.length !== 32) {
    throw new Error('Secret key must be 32 bytes (64 hex characters).');
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, secretKey, iv);

  const jsonStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
  
  let ciphertext = cipher.update(jsonStr, 'utf8', 'hex');
  ciphertext += cipher.final('hex');

  const tag = cipher.getAuthTag().toString('hex');

  return {
    iv: iv.toString('hex'),
    tag,
    ciphertext
  };
}
