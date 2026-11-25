import crypto from "node:crypto";
import SecureDocument from "../models/SecureDocument.js";

export function encryptionKey() {
  const value = process.env.DOCUMENT_ENCRYPTION_KEY || "";
  if (!/^[0-9a-fA-F]{64}$/.test(value)) throw new Error("Clave de protección no configurada");
  return Buffer.from(value, "hex");
}

export function validFile(file, imageOnly = false) {
  if (!file || !file.buffer || file.size === 0 || file.size > 4 * 1024 * 1024) return false;
  const b = file.buffer;
  const pdf = file.mimetype === "application/pdf" && b.subarray(0, 5).toString() === "%PDF-";
  const png = file.mimetype === "image/png" && b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  const jpg = file.mimetype === "image/jpeg" && b.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
  const webp = file.mimetype === "image/webp" && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP";
  return imageOnly ? png || jpg || webp : pdf || png || jpg;
}

export function encrypt(buffer) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const content = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return { content, iv, tag: cipher.getAuthTag() };
}

export function decrypt(document) {
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), document.iv);
  decipher.setAuthTag(document.tag);
  return Buffer.concat([decipher.update(document.content), decipher.final()]);
}

export async function saveDocument(file, provider, type, session) {
  const encrypted = encrypt(file.buffer);
  const doc = new SecureDocument({ provider, type, mime: file.mimetype, ...encrypted });
  await doc.save({ session });
  return doc._id;
}
