import prisma from "../../config/prisma.js";
import { normalizarCep, resolverCep } from "../cep/cep.service.js";
import { assertId, conflict, invalid, moneyToCents, notFound, pagination, requiredString } from "../../utils/errors.js";

const temContratoAtivo = async (imovelId, imobiliariaId) => Boolean(await prisma.contrato.count({ where: { imovelId, ...(imobiliariaId ? { imobiliariaId } : {}), status: "ATIVO", deletedAt: null } }));

const fields = ["titulo", "descricao", "tipo", "finalidade", "valorVenda", "valorAluguel", "quartos", "suites", "banheiros", "vagasGaragem", "areaConstruida", "areaTerreno", "mobiliado", "piscina", "varanda", "elevador", "permiteAnimais", "endereco", "numero", "complemento", "cep", "cidadeNome", "bairroNome", "estado", "cidadeId", "bairroId", "fotos", "documentos", "status", "publicarPortalProprio"];
const countFields = ["quartos", "suites", "banheiros", "vagasGaragem"];
const boolFields = ["mobiliado", "piscina", "varanda", "elevador", "permiteAnimais", "publicarPortalProprio"];
const decimalFields = ["valorVenda", "valorAluguel", "areaConstruida", "areaTerreno"];

function validateData(input, partial = false) {
  const data = Object.fromEntries(fields.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
  for (const key of ["titulo", "descricao", "tipo", "finalidade"]) {
    if (!partial || data[key] !== undefined) data[key] = requiredString(data[key], key);
  }
  if (data.cep != null) data.cep = normalizarCep(data.cep);
  // O endereço pode vir escrito ou ser preenchido pelo CEP.
  if (data.endereco !== undefined) data.endereco = requiredString(data.endereco, "endereco");
  else if (!partial && !data.cep) throw invalid("Informe o endereço ou o CEP.");
  if (data.finalidade && !["ALUGUEL", "VENDA", "AMBOS"].includes(data.finalidade)) throw invalid("Finalidade inválida.");
  if (data.status && !["DISPONIVEL", "RESERVADO", "ALUGADO", "VENDIDO"].includes(data.status)) throw invalid("Status inválido.");
  for (const key of countFields) if (data[key] != null && (!Number.isInteger(Number(data[key])) || Number(data[key]) < 0 || Number(data[key]) > 100)) throw invalid(`${key} deve ser inteiro entre 0 e 100.`); else if (data[key] != null) data[key] = Number(data[key]);
  for (const key of decimalFields) if (data[key] != null) {
    if (key.startsWith("valor")) data[key] = moneyToCents(data[key], key).decimal;
    else {
      const text = String(data[key]);
      if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) throw invalid(`${key} deve ter no máximo duas casas decimais.`);
      data[key] = text.includes(".") ? text : `${text}.00`;
    }
  }
  for (const key of boolFields) if (data[key] !== undefined && typeof data[key] !== "boolean") throw invalid(`${key} deve ser booleano.`);
  for (const key of ["cidadeId", "bairroId"]) if (data[key] != null) data[key] = assertId(data[key], key);
  if (data.estado != null && !/^[A-Za-z]{2}$/.test(data.estado)) throw invalid("Estado deve conter a sigla de 2 letras.");
  if (data.cidadeId !== undefined || data.bairroId !== undefined) {
    if (data.bairroId && !data.cidadeId) throw invalid("Informe a cidade junto com o bairro.");
  }
  return data;
}

// Quando chega um CEP novo (e a cidade/bairro não foram escolhidos à mão),
// busca o endereço na API de CEP e preenche cidade, bairro, estado e rua.
async function aplicarCep(data, existing = {}) {
  if (!data.cep || data.cep === existing.cep || data.cidadeId !== undefined || data.bairroId !== undefined) return;
  const endereco = await resolverCep(data.cep);
  data.cidadeId = endereco.cidade.id;
  data.cidadeNome = endereco.cidade.nome;
  data.estado = endereco.cidade.estado;
  data.bairroId = endereco.bairro?.id ?? null;
  data.bairroNome = endereco.bairro?.nome ?? null;
  if (data.endereco === undefined) {
    if (endereco.logradouro) data.endereco = endereco.logradouro;
    else if (!existing.endereco) throw invalid("Este CEP não tem rua cadastrada; informe o endereço.");
  }
}

async function validateLocation(data, existing = {}) {
  const cidadeId = Object.hasOwn(data, "cidadeId") ? data.cidadeId : existing.cidadeId;
  const bairroId = Object.hasOwn(data, "bairroId") ? data.bairroId : existing.bairroId;
  if (cidadeId && !(await prisma.cidade.findUnique({ where: { id: cidadeId }, select: { id: true } }))) throw invalid("Cidade não encontrada.");
  if (bairroId) {
    const bairro = await prisma.bairro.findUnique({ where: { id: bairroId }, select: { id: true, cidadeId: true } });
    if (!bairro || bairro.cidadeId !== cidadeId) throw invalid("Bairro não pertence à cidade informada.");
  }
}

function validatePricing(data, existing = {}) {
  const finalidade = Object.hasOwn(data, "finalidade") ? data.finalidade : existing.finalidade;
  const venda = Object.hasOwn(data, "valorVenda") ? data.valorVenda : existing.valorVenda;
  const aluguel = Object.hasOwn(data, "valorAluguel") ? data.valorAluguel : existing.valorAluguel;
  if ((finalidade === "VENDA" || finalidade === "AMBOS") && !venda) throw invalid("Informe o valor de venda para esta finalidade.");
  if ((finalidade === "ALUGUEL" || finalidade === "AMBOS") && !aluguel) throw invalid("Informe o valor de aluguel para esta finalidade.");
}

export async function criarImovel(input, imobiliariaId) {
  const data = validateData(input);
  validatePricing(data);
  data.proprietarioId = assertId(input.proprietarioId, "Proprietário");
  const owner = await prisma.proprietario.findFirst({ where: { id: data.proprietarioId, imobiliariaId, deletedAt: null }, select: { id: true } });
  if (!owner) throw notFound("Proprietário não encontrado.");
  await aplicarCep(data);
  await validateLocation(data);
  return prisma.imovel.create({ data: { ...data, imobiliariaId, proprietarioId: data.proprietarioId } });
}

export async function listarImoveis(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query);
  const where = { imobiliariaId, deletedAt: null };
  if (query.status) {
    if (!["DISPONIVEL", "RESERVADO", "ALUGADO", "VENDIDO"].includes(query.status)) throw invalid("Status inválido.");
    where.status = query.status;
  }
  if (query.finalidade) {
    if (!["ALUGUEL", "VENDA", "AMBOS"].includes(query.finalidade)) throw invalid("Finalidade inválida.");
    where.finalidade = query.finalidade;
  }
  const [imoveis, total] = await prisma.$transaction([
    prisma.imovel.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" }, include: { proprietario: { select: { id: true, nome: true } }, cidade: true, bairro: true } }),
    prisma.imovel.count({ where })
  ]);
  return { imoveis, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function buscarImovelPorId(value, imobiliariaId) {
  const imovel = await prisma.imovel.findFirst({ where: { id: assertId(value), imobiliariaId, deletedAt: null }, include: { proprietario: true, cidade: true, bairro: true } });
  if (!imovel) throw notFound("Imóvel não encontrado.");
  return imovel;
}

export async function atualizarImovel(value, input, imobiliariaId) {
  const id = assertId(value);
  const existing = await prisma.imovel.findFirst({ where: { id, imobiliariaId, deletedAt: null } });
  if (!existing) throw notFound("Imóvel não encontrado.");
  const data = validateData(input, true);
  validatePricing(data, existing);
  // Enquanto houver contrato ativo, quem controla o status do imóvel é o contrato.
  if (data.status !== undefined && data.status !== existing.status && await temContratoAtivo(id)) throw conflict("O status do imóvel é controlado pelo contrato ativo. Cancele ou finalize o contrato.");
  if (input.proprietarioId !== undefined) {
    const proprietarioId = assertId(input.proprietarioId, "Proprietário");
    if (!await prisma.proprietario.findFirst({ where: { id: proprietarioId, imobiliariaId, deletedAt: null }, select: { id: true } })) throw notFound("Proprietário não encontrado.");
    data.proprietarioId = proprietarioId;
  }
  await aplicarCep(data, existing);
  await validateLocation(data, existing);
  return prisma.imovel.update({ where: { id }, data });
}

export async function excluirImovel(value, imobiliariaId) {
  const id = assertId(value);
  if (await temContratoAtivo(id, imobiliariaId)) throw conflict("Não é possível excluir imóvel com contrato ativo.");
  const result = await prisma.imovel.updateMany({ where: { id, imobiliariaId, deletedAt: null }, data: { deletedAt: new Date() } });
  if (!result.count) throw notFound("Imóvel não encontrado.");
}
