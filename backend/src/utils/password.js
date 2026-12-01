import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";

let fallbackHash;
export async function compararSenha(senha, hash) {
  const target = hash ?? (fallbackHash ??= bcrypt.hash(randomBytes(32).toString("hex"), 12));
  const match = await bcrypt.compare(senha, await target);
  return Boolean(hash && match);
}
