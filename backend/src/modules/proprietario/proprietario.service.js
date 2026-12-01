import prisma from "../../config/prisma.js";
import { assertId, conflict, invalid, notFound, pagination, requiredString } from "../../utils/errors.js";

function dataFrom(input, partial = false) {
  const data = {};
  for (const key of ["nome", "cpfCnpj", "telefone", "email"]) if (input[key] !== undefined) data[key] = input[key] === null ? null : String(input[key]).trim();
  for (const key of ["nome", "cpfCnpj"]) if (!partial || data[key] !== undefined) data[key] = requiredString(data[key], key);
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw invalid("E-mail inválido.");
  return data;
}

export async function criarProprietario(input, imobiliariaId) {
  const data = dataFrom(input);
  if (await prisma.proprietario.findFirst({ where: { imobiliariaId, cpfCnpj: data.cpfCnpj, deletedAt: null }, select: { id: true } })) throw conflict("Proprietário já cadastrado.");
  return prisma.proprietario.create({ data: { ...data, imobiliariaId } });
}
export async function listarProprietarios(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query);
  const where = { imobiliariaId, deletedAt: null };
  if (query.q) where.nome = { contains: String(query.q).slice(0, 100) };
  const [proprietarios, total] = await prisma.$transaction([prisma.proprietario.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" } }), prisma.proprietario.count({ where })]);
  return { proprietarios, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function buscarProprietario(id, imobiliariaId) {
  const item = await prisma.proprietario.findFirst({ where: { id: assertId(id), imobiliariaId, deletedAt: null } });
  if (!item) throw notFound("Proprietário não encontrado.");
  return item;
}
export async function atualizarProprietario(id, input, imobiliariaId) {
  const recordId = assertId(id); const data = dataFrom(input, true);
  await buscarProprietario(recordId, imobiliariaId);
  if (data.cpfCnpj && await prisma.proprietario.findFirst({ where: { imobiliariaId, cpfCnpj: data.cpfCnpj, id: { not: recordId }, deletedAt: null }, select: { id: true } })) throw conflict("CPF/CNPJ já cadastrado.");
  return prisma.proprietario.update({ where: { id: recordId }, data });
}
export async function excluirProprietario(id, imobiliariaId) {
  const recordId = assertId(id); await buscarProprietario(recordId, imobiliariaId);
  const temImoveis = await prisma.imovel.count({ where: { proprietarioId: recordId, deletedAt: null } });
  if (temImoveis) throw conflict("Não é possível excluir proprietário com imóveis ativos.");
  await prisma.proprietario.update({ where: { id: recordId }, data: { deletedAt: new Date() } });
}
