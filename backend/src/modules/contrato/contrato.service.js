import prisma from "../../config/prisma.js";
import { assertId, conflict, invalid, moneyToCents, notFound, pagination } from "../../utils/errors.js";
import { marcarParcelasAtrasadas } from "../../utils/parcelas.js";

const STATUS_CONTRATO = ["ATIVO", "FINALIZADO", "CANCELADO"];
// Status que o imóvel recebe enquanto o contrato estiver ativo.
const STATUS_IMOVEL_POR_TIPO = { ALUGUEL: "ALUGADO", VENDA: "VENDIDO" };

// Devolve o imóvel para DISPONIVEL (usado ao cancelar, finalizar aluguel ou excluir contrato ativo).
async function liberarImovel(tx, imovelId) {
  await tx.imovel.updateMany({ where: { id: imovelId, status: { in: ["ALUGADO", "VENDIDO"] } }, data: { status: "DISPONIVEL" } });
}

function dataFor(input, partial = false) {
  const keys = ["clienteId", "imovelId", "tipo", "dataInicio", "dataFim", "valorTotal", "quantidadeParcelas", "diaVencimento", "pdfContrato"];
  const data = Object.fromEntries(keys.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
  if (!partial && ["clienteId", "imovelId", "tipo", "dataInicio", "valorTotal", "quantidadeParcelas", "diaVencimento"].some((key) => data[key] === undefined)) throw invalid("Informe cliente, imóvel, tipo, data de início, valor, parcelas e dia de vencimento.");
  if (data.clienteId !== undefined) data.clienteId = assertId(data.clienteId, "Cliente");
  if (data.imovelId !== undefined) data.imovelId = assertId(data.imovelId, "Imóvel");
  if (data.tipo !== undefined && !["ALUGUEL", "VENDA"].includes(data.tipo)) throw invalid("Tipo de contrato inválido.");
  if (data.dataInicio !== undefined) { data.dataInicio = new Date(data.dataInicio); if (Number.isNaN(data.dataInicio.getTime())) throw invalid("Data de início inválida."); }
  if (data.dataFim !== undefined) { data.dataFim = data.dataFim ? new Date(data.dataFim) : null; if (data.dataFim && Number.isNaN(data.dataFim.getTime())) throw invalid("Data final inválida."); }
  if (data.valorTotal !== undefined) {
    data.valorTotal = moneyToCents(data.valorTotal, "Valor total").decimal;
  }
  if (data.quantidadeParcelas !== undefined) { data.quantidadeParcelas = Number(data.quantidadeParcelas); if (!Number.isInteger(data.quantidadeParcelas) || data.quantidadeParcelas < 1 || data.quantidadeParcelas > 600) throw invalid("Quantidade de parcelas deve estar entre 1 e 600."); }
  if (data.diaVencimento !== undefined) { data.diaVencimento = Number(data.diaVencimento); if (!Number.isInteger(data.diaVencimento) || data.diaVencimento < 1 || data.diaVencimento > 31) throw invalid("Dia de vencimento deve estar entre 1 e 31."); }
  return data;
}

export function parcelasPara(valor, quantidade, inicio, dia) {
  const cents = moneyToCents(valor, "Valor total").cents;
  const base = Math.floor(cents / quantidade); const extra = cents % quantidade;
  return Array.from({ length: quantidade }, (_, index) => {
    const month = inicio.getUTCMonth() + index;
    const year = inicio.getUTCFullYear() + Math.floor(month / 12);
    const monthIndex = month % 12;
    const day = Math.min(dia, new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate());
    return { numero: index + 1, valor: ((base + (index < extra ? 1 : 0)) / 100).toFixed(2), vencimento: new Date(Date.UTC(year, monthIndex, day)) };
  });
}

export async function criarContrato(input, imobiliariaId) {
  const data = dataFor(input);
  if (data.dataFim && data.dataFim < data.dataInicio) throw invalid("A data final deve ser posterior à inicial.");
  const [cliente, imovel] = await Promise.all([
    prisma.cliente.findFirst({ where: { id: data.clienteId, imobiliariaId, deletedAt: null }, select: { id: true } }),
    prisma.imovel.findFirst({ where: { id: data.imovelId, imobiliariaId, deletedAt: null }, select: { id: true, finalidade: true, status: true } })
  ]);
  if (!cliente) throw notFound("Cliente não encontrado."); if (!imovel) throw notFound("Imóvel não encontrado.");
  if (imovel.status !== "DISPONIVEL") throw conflict("O imóvel não está disponível para contrato.");
  if (imovel.finalidade !== "AMBOS" && imovel.finalidade !== data.tipo) throw invalid("O tipo do contrato não corresponde à finalidade do imóvel.");
  const parcelas = parcelasPara(data.valorTotal, data.quantidadeParcelas, data.dataInicio, data.diaVencimento);
  return prisma.$transaction(async (tx) => {
    // Reserva o imóvel só se ele ainda estiver DISPONIVEL: se outro contrato chegou antes, count = 0.
    const reserva = await tx.imovel.updateMany({ where: { id: data.imovelId, imobiliariaId, deletedAt: null, status: "DISPONIVEL" }, data: { status: STATUS_IMOVEL_POR_TIPO[data.tipo] } });
    if (!reserva.count) throw conflict("O imóvel não está disponível para contrato.");
    const contrato = await tx.contrato.create({ data: { ...data, imobiliariaId } });
    await tx.parcela.createMany({ data: parcelas.map((p) => ({ ...p, contratoId: contrato.id })) });
    await marcarParcelasAtrasadas({ id: contrato.id }, tx);
    return tx.contrato.findUnique({ where: { id: contrato.id }, include: { parcelas: { orderBy: { numero: "asc" } } } });
  }, { isolationLevel: "Serializable" });
}
export async function listarContratos(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query); const where = { imobiliariaId, deletedAt: null };
  if (query.status) {
    if (!STATUS_CONTRATO.includes(query.status)) throw invalid("Status de contrato inválido.");
    where.status = query.status;
  }
  const [contratos, total] = await prisma.$transaction([prisma.contrato.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" }, include: { cliente: { select: { id: true, nome: true } }, imovel: { select: { id: true, titulo: true } } } }), prisma.contrato.count({ where })]);
  return { contratos, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function buscarContratoPorId(value, imobiliariaId) {
  const id = assertId(value);
  await marcarParcelasAtrasadas({ id, imobiliariaId });
  const contrato = await prisma.contrato.findFirst({ where: { id, imobiliariaId, deletedAt: null }, include: { cliente: true, imovel: true, parcelas: { where: { deletedAt: null }, include: { pagamentos: true }, orderBy: { numero: "asc" } } } });
  if (!contrato) throw notFound("Contrato não encontrado."); return contrato;
}
export async function atualizarContrato(value, input, imobiliariaId) {
  const id = assertId(value); const existing = await prisma.contrato.findFirst({ where: { id, imobiliariaId, deletedAt: null } });
  if (!existing) throw notFound("Contrato não encontrado.");
  const data = dataFor(input, true);
  if (data.clienteId !== undefined && !await prisma.cliente.findFirst({ where: { id: data.clienteId, imobiliariaId, deletedAt: null }, select: { id: true } })) throw notFound("Cliente não encontrado.");
  // O imóvel e o tipo definem a reserva do imóvel: para trocá-los, cancele e crie outro contrato.
  if ((data.imovelId !== undefined && data.imovelId !== existing.imovelId) || (data.tipo !== undefined && data.tipo !== existing.tipo)) throw conflict("Para trocar o imóvel ou o tipo, cancele este contrato e crie um novo.");
  if (["valorTotal", "quantidadeParcelas", "diaVencimento", "dataInicio"].some((key) => data[key] !== undefined) && await prisma.parcela.count({ where: { contratoId: id, deletedAt: null } })) throw conflict("O contrato já possui parcelas; alterações financeiras exigem um fluxo próprio.");
  return prisma.contrato.update({ where: { id }, data });
}
export async function excluirContrato(value, imobiliariaId) {
  const id = assertId(value);
  await prisma.$transaction(async (tx) => {
    const contrato = await tx.contrato.findFirst({ where: { id, imobiliariaId, deletedAt: null }, select: { status: true, imovelId: true } });
    if (!contrato) throw notFound("Contrato não encontrado.");
    const result = await tx.contrato.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (!result.count) throw notFound("Contrato não encontrado.");
    if (contrato.status === "ATIVO") await liberarImovel(tx, contrato.imovelId);
  });
}

// Encerra um contrato ATIVO. Cancelar sempre libera o imóvel;
// finalizar libera só no aluguel (na venda o imóvel continua VENDIDO).
async function encerrarContrato(value, imobiliariaId, novoStatus) {
  const id = assertId(value);
  return prisma.$transaction(async (tx) => {
    const contrato = await tx.contrato.findFirst({ where: { id, imobiliariaId, deletedAt: null }, select: { status: true, tipo: true, imovelId: true } });
    if (!contrato) throw notFound("Contrato não encontrado.");
    const result = await tx.contrato.updateMany({ where: { id, status: "ATIVO" }, data: { status: novoStatus } });
    if (!result.count) throw conflict("Somente contratos ativos podem ser encerrados.");
    if (novoStatus === "CANCELADO" || contrato.tipo === "ALUGUEL") await liberarImovel(tx, contrato.imovelId);
    return tx.contrato.findUnique({ where: { id } });
  });
}
export const cancelarContrato = (value, imobiliariaId) => encerrarContrato(value, imobiliariaId, "CANCELADO");
export const finalizarContrato = (value, imobiliariaId) => encerrarContrato(value, imobiliariaId, "FINALIZADO");
