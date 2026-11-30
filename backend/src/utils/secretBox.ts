import crypto from "crypto";

// Encrypts small secrets (the 2FA TOTP secret) before they are stored in the database.
// If the database leaks, the attacker still cannot generate anyone's 2FA codes.
// Format: "enc:v1:<iv hex>:<auth tag hex>:<ciphertext hex>" (AES-256-GCM)
const PREFIX = "enc:v1:";

const getKey = (): Buffer => {
  const hex = process.env.TWOFA_ENCRYPTION_KEY || "";
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("TWOFA_ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  return Buffer.from(hex, "hex");
};

export const encryptSecret = (plain: string): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
};

// Values saved before encryption was added are still plain text, so they are returned as they are
export const decryptSecret = (stored: string): string => {
  if (!stored.startsWith(PREFIX)) return stored;
  const [ivHex, tagHex, dataHex] = stored.slice(PREFIX.length).split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
};
