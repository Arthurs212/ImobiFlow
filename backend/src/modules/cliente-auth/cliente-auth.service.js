import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import prisma from "../../config/prisma.js";
import { conflict, invalid, notFound, requiredString } from "../../utils/errors.js";
import { compararSenha } from "../../utils/password.js";
import { marcarParcelasAtrasadas } from "../../utils/parcelas.js";

export async function ativarConta(clienteIdValue, senha, imobiliariaId) {
  const clienteId = Number(clienteIdValue);
  if (!Number.isSafeInteger(clienteId) || clienteId < 1) throw invalid("Cliente inválido.");
  if (typeof senha !== "string" || senha.length < 10) throw invalid("A senha deve ter no mínimo 10 caracteres.");
  const cliente = await prisma.cliente.findFirst({ where: { id: clienteId, imobiliariaId, deletedAt: null } });
  if (!cliente || !cliente.email) throw notFound("Cliente com e-mail não encontrado.");
  const email = cliente.email.trim().toLowerCase();
  if (await prisma.clienteConta.findFirst({ where: { imobiliariaId, OR: [{ clienteId }, { email }] }, select: { id: true } })) throw conflict("Acesso do cliente já ativado.");
  const hash = await bcrypt.hash(senha, 12);
  await prisma.clienteConta.create({ data: { imobiliariaId, clienteId, email, senha: hash } });
  return { clienteId, email };
}

export async function loginCliente(slugInput, emailInput, senha) {
  const slug = requiredString(slugInput, "Imobiliária").toLowerCase();
  const email = requiredString(emailInput, "E-mail").toLowerCase();
  const tenant = await prisma.imobiliaria.findFirst({ where: { slug, deletedAt: null }, select: { id: true, nome: true } });
  const conta = tenant && await prisma.clienteConta.findFirst({ where: { imobiliariaId: tenant.id, email, cliente: { deletedAt: null } }, include: { cliente: { select: { id: true, nome: true } } } });
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET deve ter no mínimo 32 caracteres.");
  const senhaValida = typeof senha === "string" && await compararSenha(senha, conta?.senha);
  if (!conta || !senhaValida) throw Object.assign(new Error("E-mail ou senha inválidos."), { status: 401 });
  const token = jwt.sign({ tipo: "CLIENTE", contaId: conta.id, clienteId: conta.clienteId, imobiliariaId: conta.imobiliariaId }, process.env.JWT_SECRET, { expiresIn: "12h", algorithm: "HS256" });
  return { token, cliente: conta.cliente, imobiliaria: tenant };
}

export async function listarContratosCliente(auth) {
  const conta = await prisma.clienteConta.findFirst({ where: { id: auth.contaId, clienteId: auth.clienteId, imobiliariaId: auth.imobiliariaId, cliente: { deletedAt: null } }, select: { id: true } });
  if (!conta) throw Object.assign(new Error("Acesso não autorizado."), { status: 401 });
  await marcarParcelasAtrasadas({ clienteId: auth.clienteId, imobiliariaId: auth.imobiliariaId });
  return prisma.contrato.findMany({ where: { clienteId: auth.clienteId, imobiliariaId: auth.imobiliariaId, deletedAt: null }, select: { id: true, tipo: true, dataInicio: true, dataFim: true, valorTotal: true, status: true, imovel: { select: { titulo: true, endereco: true, cidade: { select: { nome: true, estado: true } }, bairro: { select: { nome: true } } } }, parcelas: { where: { deletedAt: null }, orderBy: { numero: "asc" }, select: { id: true, numero: true, valor: true, vencimento: true, dataPagamento: true, status: true, pagamentos: { where: { status: "CONFIRMADO" }, select: { id: true, valor: true, dataPagamento: true, forma: true, status: true } } } } }, orderBy: { createdAt: "desc" } });
}
