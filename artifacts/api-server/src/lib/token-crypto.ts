import crypto from "node:crypto";
import { pool } from "@workspace/db";

const KEY_NAME = "token_encryption_key";

async function loadOrCreateKey(): Promise<Buffer> {
  const existing = await pool.query<{ value: string }>(
    "select value from app_secrets where name=$1",
    [KEY_NAME],
  );
  if (existing.rows[0]?.value) {
    return Buffer.from(existing.rows[0].value, "base64");
  }
  const generated = crypto.randomBytes(32).toString("base64");
  await pool.query(
    "insert into app_secrets(name, value) values ($1,$2) on conflict (name) do nothing",
    [KEY_NAME, generated],
  );
  const stored = await pool.query<{ value: string }>(
    "select value from app_secrets where name=$1",
    [KEY_NAME],
  );
  return Buffer.from(stored.rows[0]?.value ?? generated, "base64");
}

export async function encryptSecret(plain: string): Promise<string> {
  const key = await loadOrCreateKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export async function decryptSecret(payload: string | null | undefined): Promise<string | null> {
  if (!payload) return null;
  const [version, ivB64, tagB64, dataB64] = payload.split(".");
  if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) return null;
  const key = await loadOrCreateKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
