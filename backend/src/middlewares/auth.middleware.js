import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";

export function autenticar(req, res, next) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) return res.status(503).json({ mensagem: "Autenticação indisponível." });
  try {
    const [scheme, token, extra] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token || extra) return res.status(401).json({ mensagem: "Autenticação necessária." });
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (decoded.tipo !== "IMOBILIARIA" || !Number.isSafeInteger(decoded.id)) {
      return res.status(401).json({ mensagem: "Token inválido." });
    }
    req.imobiliaria = { id: decoded.id, email: decoded.email };
    next();
  } catch {
    return res.status(401).json({ mensagem: "Token inválido ou expirado." });
  }
}

export function autenticarCliente(req, res, next) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) return res.status(503).json({ mensagem: "Autenticação indisponível." });
  try {
    const [scheme, token, extra] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token || extra) return res.status(401).json({ mensagem: "Autenticação necessária." });
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (decoded.tipo !== "CLIENTE" || !Number.isSafeInteger(decoded.contaId) || !Number.isSafeInteger(decoded.clienteId) || !Number.isSafeInteger(decoded.imobiliariaId)) {
      return res.status(401).json({ mensagem: "Token inválido." });
    }
    req.cliente = { contaId: decoded.contaId, clienteId: decoded.clienteId, imobiliariaId: decoded.imobiliariaId };
    next();
  } catch {
    return res.status(401).json({ mensagem: "Token inválido ou expirado." });
  }
}

export async function tenantAtivo(req, res, next) {
  try {
    const tenant = await prisma.imobiliaria.findFirst({ where: { id: req.imobiliaria.id, deletedAt: null }, select: { id: true } });
    if (!tenant) return res.status(401).json({ mensagem: "Conta indisponível." });
    next();
  } catch (error) { next(error); }
}

// Cidades e bairros são compartilhados por todas as imobiliárias: só o
// administrador do sistema (e-mails em SISTEMA_ADMIN_EMAILS) pode editar ou excluir.
export function somenteAdminSistema(req, res, next) {
  const admins = (process.env.SISTEMA_ADMIN_EMAILS || "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (!admins.includes(String(req.imobiliaria?.email || "").toLowerCase())) return res.status(403).json({ mensagem: "Somente o administrador do sistema pode alterar ou excluir este registro." });
  next();
}
