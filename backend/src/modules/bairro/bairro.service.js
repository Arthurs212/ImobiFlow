import prisma from "../../config/prisma.js";
import { assertId, conflict, notFound, pagination, requiredString } from "../../utils/errors.js";
export async function listar(query = {}) {
  const { page, limit, skip } = pagination(query); const where = {};
  if (query.cidadeId) where.cidadeId = assertId(query.cidadeId, "Cidade");
  if (query.q) where.nome = { contains: String(query.q).slice(0, 100) };
  const [bairros, total] = await prisma.$transaction([prisma.bairro.findMany({ where, skip, take: limit, orderBy: [{ nome: "asc" }], include: { cidade: true } }), prisma.bairro.count({ where })]);
  return { bairros, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function buscar(id) { const item = await prisma.bairro.findUnique({ where: { id: assertId(id) }, include: { cidade: true } }); if (!item) throw notFound("Bairro não encontrado."); return item; }
async function city(id) { const item = await prisma.cidade.findUnique({ where: { id }, select: { id: true } }); if (!item) throw notFound("Cidade não encontrada."); }
export async function criar(input) {
  const cidadeId = assertId(input.cidadeId, "Cidade"); await city(cidadeId); const nome = requiredString(input.nome, "Nome");
  try { return await prisma.bairro.create({ data: { cidadeId, nome } }); } catch (e) { if (e.code === "P2002") throw conflict("Bairro já cadastrado nessa cidade."); throw e; }
}
export async function atualizar(id, input) {
  const bairroId = assertId(id); await buscar(bairroId); const data = {};
  if (input.nome !== undefined) data.nome = requiredString(input.nome, "Nome");
  if (input.cidadeId !== undefined) { data.cidadeId = assertId(input.cidadeId, "Cidade"); await city(data.cidadeId); }
  try { return await prisma.bairro.update({ where: { id: bairroId }, data }); } catch (e) { if (e.code === "P2002") throw conflict("Bairro já cadastrado nessa cidade."); throw e; }
}
export async function excluir(id) { const bairroId = assertId(id); await buscar(bairroId); if (await prisma.imovel.count({ where: { bairroId } })) throw conflict("Bairro vinculado a imóveis."); await prisma.bairro.delete({ where: { id: bairroId } }); }
