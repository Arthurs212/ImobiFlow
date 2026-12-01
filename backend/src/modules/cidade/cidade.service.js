import prisma from "../../config/prisma.js";
import { assertId, conflict, invalid, notFound, pagination, requiredString } from "../../utils/errors.js";
export async function listar(query = {}) {
  const { page, limit, skip } = pagination(query); const where = {};
  if (query.q) where.nome = { contains: String(query.q).slice(0, 100) };
  const [cidades, total] = await prisma.$transaction([prisma.cidade.findMany({ where, skip, take: limit, orderBy: [{ nome: "asc" }] }), prisma.cidade.count({ where })]);
  return { cidades, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function buscar(id) { const item = await prisma.cidade.findUnique({ where: { id: assertId(id) }, include: { bairros: true } }); if (!item) throw notFound("Cidade não encontrada."); return item; }
export async function criar(input) {
  const nome = requiredString(input.nome, "Nome"); const estado = String(input.estado || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(estado)) throw invalid("Estado deve conter uma sigla de 2 letras.");
  try { return await prisma.cidade.create({ data: { nome, estado } }); } catch (e) { if (e.code === "P2002") throw conflict("Cidade já cadastrada."); throw e; }
}
export async function atualizar(id, input) {
  const cityId = assertId(id); await buscar(cityId); const data = {};
  if (input.nome !== undefined) data.nome = requiredString(input.nome, "Nome");
  if (input.estado !== undefined) { data.estado = String(input.estado).toUpperCase(); if (!/^[A-Z]{2}$/.test(data.estado)) throw invalid("Estado inválido."); }
  try { return await prisma.cidade.update({ where: { id: cityId }, data }); } catch (e) { if (e.code === "P2002") throw conflict("Cidade já cadastrada."); throw e; }
}
export async function excluir(id) { const cityId = assertId(id); await buscar(cityId); if (await prisma.imovel.count({ where: { cidadeId: cityId } })) throw conflict("Cidade vinculada a imóveis."); await prisma.cidade.delete({ where: { id: cityId } }); }
