import prisma from "../../config/prisma.js";
import { assertId, invalid, notFound } from "../../utils/errors.js";
import { dataValida, localParaUtc, somarDias } from "../../utils/fuso.js";
import { obterConfiguracao } from "./configuracao.service.js";
import { lerDataHora } from "../agendamento/agendamento.validacao.js";

const TIPOS = ["ALMOCO", "REUNIAO", "COMPROMISSO", "FERIADO", "AUSENCIA", "OUTRO"];

async function validar(input, imobiliariaId, existente = null) {
  const data = {};
  if (input.tipo !== undefined) {
    if (!TIPOS.includes(input.tipo)) throw invalid(`Tipo de bloqueio inválido. Use: ${TIPOS.join(", ")}.`);
    data.tipo = input.tipo;
  }
  for (const [campo, max] of [["motivo", 191], ["descricao", 2000]]) if (input[campo] !== undefined) {
    if (input[campo] !== null && (typeof input[campo] !== "string" || input[campo].length > max)) throw invalid(`${campo} deve ter até ${max} caracteres.`);
    data[campo] = input[campo]?.trim() || null;
  }
  if (input.dataInicio !== undefined) data.dataInicio = lerDataHora(input.dataInicio, "dataInicio");
  if (input.dataFim !== undefined) data.dataFim = lerDataHora(input.dataFim, "dataFim");
  if (input.imovelId !== undefined) {
    data.imovelId = input.imovelId === null ? null : assertId(input.imovelId, "Imóvel");
    if (data.imovelId && !await prisma.imovel.findFirst({ where: { id: data.imovelId, imobiliariaId, deletedAt: null }, select: { id: true } })) throw notFound("Imóvel não encontrado.");
  }
  if (input.responsavelId !== undefined) data.responsavelId = input.responsavelId === null ? null : assertId(input.responsavelId, "Responsável");
  const inicio = data.dataInicio ?? existente?.dataInicio; const fim = data.dataFim ?? existente?.dataFim;
  if (!inicio || !fim) throw invalid("Informe dataInicio e dataFim.");
  if (fim <= inicio) throw invalid("dataFim deve ser depois de dataInicio.");
  if (fim - inicio > 366 * 86_400_000) throw invalid("Um bloqueio pode durar no máximo 1 ano.");
  return data;
}

export async function criarBloqueio(input, imobiliariaId) {
  const data = await validar(input, imobiliariaId);
  return prisma.bloqueioAgenda.create({ data: { ...data, imobiliariaId } });
}

export async function listarBloqueios(imobiliariaId, query = {}) {
  const where = { imobiliariaId };
  if (query.de || query.ate) {
    if (!dataValida(query.de) || !dataValida(query.ate) || query.ate < query.de) throw invalid("Informe de e ate no formato AAAA-MM-DD.");
    const { fusoHorario } = await obterConfiguracao(imobiliariaId);
    where.dataInicio = { lt: localParaUtc(somarDias(query.ate, 1), 0, fusoHorario) };
    where.dataFim = { gt: localParaUtc(query.de, 0, fusoHorario) };
  }
  if (query.imovelId) where.imovelId = assertId(query.imovelId, "Imóvel");
  return prisma.bloqueioAgenda.findMany({ where, orderBy: { dataInicio: "asc" }, take: 500, include: { imovel: { select: { id: true, titulo: true } } } });
}

export async function atualizarBloqueio(idValue, input, imobiliariaId) {
  const id = assertId(idValue);
  const existente = await prisma.bloqueioAgenda.findFirst({ where: { id, imobiliariaId } });
  if (!existente) throw notFound("Bloqueio não encontrado.");
  return prisma.bloqueioAgenda.update({ where: { id }, data: await validar(input, imobiliariaId, existente) });
}

export async function excluirBloqueio(idValue, imobiliariaId) {
  const result = await prisma.bloqueioAgenda.deleteMany({ where: { id: assertId(idValue), imobiliariaId } });
  if (!result.count) throw notFound("Bloqueio não encontrado.");
}
