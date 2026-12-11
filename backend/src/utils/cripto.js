import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { AppError } from "./errors.js";

// Criptografia AES-256-GCM para segredos guardados no banco (ex.: tokens do Google).
// A chave fica em CHAVE_CRIPTOGRAFIA_TOKENS: 32 bytes em hexadecimal (64 caracteres) ou base64.
function chave() {
  const bruto = String(process.env.CHAVE_CRIPTOGRAFIA_TOKENS || "").trim();
  const buffer = /^[0-9a-f]{64}$/i.test(bruto) ? Buffer.from(bruto, "hex") : Buffer.from(bruto, "base64");
  if (buffer.length !== 32) throw new AppError("Chave de criptografia não configurada.", 503);
  return buffer;
}

export function chaveCriptografiaValida() {
  try { chave(); return true; } catch { return false; }
}

export function criptografar(texto) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([cipher.update(String(texto), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), dados.toString("base64url")].join(".");
}

export function descriptografar(valor) {
  const [versao, iv, tag, dados] = String(valor || "").split(".");
  if (versao !== "v1" || !iv || !tag || !dados) throw new Error("Valor criptografado inválido.");
  const decipher = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dados, "base64url")), decipher.final()]).toString("utf8");
}
