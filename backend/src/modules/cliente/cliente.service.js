import prisma from "../../config/prisma.js";
import { assertId, conflict, invalid, notFound, pagination, requiredString } from "../../utils/errors.js";

function normalize(input, partial = false) {
  const data = {};
  for (const key of ["nome", "cpf", "telefone", "email"]) if (input[key] !== undefined) data[key] = input[key] === null ? null : String(input[key]).trim();
  for (const key of ["nome", "cpf"]) if (!partial || data[key] !== undefined) data[key] = requiredString(data[key], key);
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw invalid("E-mail inválido.");
  data.email = data.email?.toLowerCase() ?? data.email;
  return data;
}
export async function criarCliente(input, imobiliariaId) {
  const data = normalize(input);
  if (await prisma.cliente.findFirst({ where: { imobiliariaId, cpf: data.cpf, deletedAt: null }, select: { id: true } })) throw conflict("Cliente já cadastrado.");
  return prisma.cliente.create({ data: { ...data, imobiliariaId } });
}
export async function listarClientes(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query); const where = { imobiliariaId, deletedAt: null };
  if (query.q) where.nome = { contains: String(query.q).slice(0, 100) };
  const [clientes, total] = await prisma.$transaction([prisma.cliente.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" } }), prisma.cliente.count({ where })]);
  return { clientes, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function buscarClientePorId(id, imobiliariaId) {
  const cliente = await prisma.cliente.findFirst({ where: { id: assertId(id), imobiliariaId, deletedAt: null } });
  if (!cliente) throw notFound("Cliente não encontrado."); return cliente;
}
export async function atualizarCliente(id, input, imobiliariaId) {
  const clientId = assertId(id); const data = normalize(input, true); await buscarClientePorId(clientId, imobiliariaId);
  if (data.cpf && await prisma.cliente.findFirst({ where: { imobiliariaId, cpf: data.cpf, id: { not: clientId }, deletedAt: null }, select: { id: true } })) throw conflict("CPF já cadastrado.");
  return prisma.cliente.update({ where: { id: clientId }, data });
}
export async function excluirCliente(id, imobiliariaId) {
  const clientId = assertId(id); await buscarClientePorId(clientId, imobiliariaId);
  if (await prisma.contrato.count({ where: { clienteId: clientId, deletedAt: null } })) throw conflict("Não é possível excluir cliente com contratos ativos.");
  await prisma.cliente.update({ where: { id: clientId }, data: { deletedAt: new Date() } });
}
