import jwt from "jsonwebtoken";
import prisma from "../../config/prisma.js";
import { invalid } from "../../utils/errors.js";
import { compararSenha } from "../../utils/password.js";

export async function loginImobiliaria(email, senha) {
  if (typeof email !== "string" || typeof senha !== "string") throw invalid("E-mail e senha são obrigatórios.");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET deve ter no mínimo 32 caracteres.");
  const imobiliaria = await prisma.imobiliaria.findFirst({ where: { email: email.trim().toLowerCase(), deletedAt: null } });
  const senhaValida = await compararSenha(senha, imobiliaria?.senha);
  if (!senhaValida) throw Object.assign(new Error("E-mail ou senha inválidos."), { status: 401 });
  const token = jwt.sign({ id: imobiliaria.id, email: imobiliaria.email, tipo: "IMOBILIARIA" }, process.env.JWT_SECRET, { expiresIn: "12h", algorithm: "HS256" });
  return { token, imobiliaria: { id: imobiliaria.id, nome: imobiliaria.nome, email: imobiliaria.email } };
}
