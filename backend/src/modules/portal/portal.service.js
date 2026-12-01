import prisma from "../../config/prisma.js";
import { assertId, invalid, notFound, pagination } from "../../utils/errors.js";

function parseFilters(query = {}) {
  const where = {};
  if (query.cidadeId) where.cidadeId = assertId(query.cidadeId, "Cidade");
  if (query.bairroId) where.bairroId = assertId(query.bairroId, "Bairro");
  if (query.tipo) where.tipo = String(query.tipo).slice(0, 100);
  if (query.finalidade && !["ALUGUEL", "VENDA", "AMBOS"].includes(query.finalidade)) throw invalid("Finalidade inválida.");
  if (query.finalidade) where.finalidade = query.finalidade === "AMBOS" ? "AMBOS" : { in: [query.finalidade, "AMBOS"] };
  for (const [param, key, isMin] of [["quartos", "quartos", false], ["suites", "suites", false], ["banheiros", "banheiros", false], ["vagasGaragem", "vagasGaragem", false], ["areaMin", "areaConstruida", true], ["areaMax", "areaConstruida", false]]) if (query[param] !== undefined) {
    const value = Number(query[param]); if (!Number.isFinite(value) || value < 0) throw invalid(`Filtro ${param} inválido.`);
    where[key] = { ...(where[key] || {}), [isMin ? "gte" : param === "areaMax" ? "lte" : "gte"]: value };
  }
  const boolMap = { mobiliado: "mobiliado", piscina: "piscina", varanda: "varanda", elevador: "elevador", permiteAnimais: "permiteAnimais" };
  for (const [param, key] of Object.entries(boolMap)) if (query[param] !== undefined) {
    if (query[param] !== "true" && query[param] !== "false") throw invalid(`Filtro ${param} inválido.`);
    where[key] = query[param] === "true";
  }
  const min = query.valorMin !== undefined ? Number(query.valorMin) : undefined;
  const max = query.valorMax !== undefined ? Number(query.valorMax) : undefined;
  if ((min !== undefined && (!Number.isFinite(min) || min < 0)) || (max !== undefined && (!Number.isFinite(max) || max < 0)) || (min !== undefined && max !== undefined && min > max)) throw invalid("Faixa de valores inválida.");
  if (min !== undefined || max !== undefined) {
    const range = { ...(min !== undefined ? { gte: min } : {}), ...(max !== undefined ? { lte: max } : {}) };
    const finalidade = query.finalidade;
    const paths = finalidade === "ALUGUEL" ? ["valorAluguel"] : finalidade === "VENDA" ? ["valorVenda"] : ["valorAluguel", "valorVenda"];
    where.OR = paths.map((key) => ({ [key]: range }));
  }
  return where;
}

function publicSelect() {
  return { id: true, titulo: true, descricao: true, tipo: true, finalidade: true, valorVenda: true, valorAluguel: true, quartos: true, suites: true, banheiros: true, vagasGaragem: true, areaConstruida: true, areaTerreno: true, mobiliado: true, piscina: true, varanda: true, elevador: true, permiteAnimais: true, cidadeNome: true, bairroNome: true, estado: true, fotos: true, status: true, createdAt: true, cidade: { select: { id: true, nome: true, estado: true } }, bairro: { select: { id: true, nome: true } }, imobiliaria: { select: { nome: true, slug: true } } };
}

function publicProperty(item) {
  return { ...item, fotos: Array.isArray(item.fotos) ? item.fotos.filter((photo) => typeof photo === "string" && photo.length <= 2048) : [] };
}

async function context(slug) {
  if (!slug) return { where: { publicarPortalGeral: true, imobiliaria: { deletedAt: null } } };
  const imobiliaria = await prisma.imobiliaria.findFirst({ where: { slug, deletedAt: null }, select: { id: true, nome: true, slug: true } });
  if (!imobiliaria) throw notFound("Portal não encontrado.");
  return { imobiliaria, where: { imobiliariaId: imobiliaria.id, publicarPortalProprio: true } };
}

function orderBy(sort, finalidade) {
  if (!sort || sort === "recentes") return { createdAt: "desc" };
  const priceField = finalidade === "ALUGUEL" ? "valorAluguel" : "valorVenda";
  if (sort === "menor-preco") return { [priceField]: "asc" };
  if (sort === "maior-preco") return { [priceField]: "desc" };
  if (sort === "maior-area") return { areaConstruida: "desc" };
  throw invalid("Ordenação inválida.");
}

export async function buscarImoveisPublicos(slug, query = {}) {
  const ctx = await context(slug); const { page, limit, skip } = pagination(query);
  const where = { ...ctx.where, deletedAt: null, status: "DISPONIVEL", ...parseFilters(query) };
  const [items, total] = await prisma.$transaction([prisma.imovel.findMany({ where, skip, take: limit, orderBy: orderBy(query.ordem, query.finalidade), select: publicSelect() }), prisma.imovel.count({ where })]);
  return { imoveis: items.map(publicProperty), imobiliaria: ctx.imobiliaria, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function buscarImovelPublico(idValue, slug) {
  const ctx = await context(slug); const imovel = await prisma.imovel.findFirst({ where: { ...ctx.where, id: assertId(idValue), deletedAt: null, status: "DISPONIVEL" }, select: publicSelect() });
  if (!imovel) throw notFound("Imóvel não encontrado."); return publicProperty(imovel);
}

export async function opcoesFiltros(slug) {
  const ctx = await context(slug); const where = { ...ctx.where, deletedAt: null, status: "DISPONIVEL" };
  const [cityRows, neighborhoodRows, types, purposes] = await Promise.all([
    prisma.imovel.findMany({ where: { ...where, cidadeId: { not: null } }, distinct: ["cidadeId"], select: { cidadeId: true } }),
    prisma.imovel.findMany({ where: { ...where, bairroId: { not: null } }, distinct: ["bairroId"], select: { bairroId: true } }),
    prisma.imovel.findMany({ where, distinct: ["tipo"], select: { tipo: true }, orderBy: { tipo: "asc" } }),
    prisma.imovel.findMany({ where, distinct: ["finalidade"], select: { finalidade: true }, orderBy: { finalidade: "asc" } })
  ]);
  const cidadesIds = cityRows.map((x) => x.cidadeId).filter(Boolean); const bairrosIds = neighborhoodRows.map((x) => x.bairroId).filter(Boolean);
  const [cidades, bairros] = await Promise.all([prisma.cidade.findMany({ where: { id: { in: cidadesIds } }, select: { id: true, nome: true, estado: true }, orderBy: [{ nome: "asc" }] }), prisma.bairro.findMany({ where: { id: { in: bairrosIds } }, select: { id: true, nome: true, cidadeId: true }, orderBy: [{ nome: "asc" }] })]);
  return { cidades, bairros, tipos: types.map((x) => x.tipo), finalidades: purposes.map((x) => x.finalidade) };
}
