import prisma from "../../config/prisma.js";
import { assertId, invalid, notFound, pagination } from "../../utils/errors.js";
import { marcarParcelasAtrasadas } from "../../utils/parcelas.js";

export async function listarParcelas(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query);
  await marcarParcelasAtrasadas({ imobiliariaId });
  const where = { deletedAt: null, contrato: { imobiliariaId, deletedAt: null } };
  if (query.contratoId) where.contratoId = assertId(query.contratoId, "Contrato");
  if (query.status) {
    if (!["PENDENTE", "PAGO", "ATRASADO"].includes(query.status)) throw invalid("Status de parcela inválido.");
    where.status = query.status;
  }
  const [parcelas, total] = await prisma.$transaction([
    prisma.parcela.findMany({ where, skip, take: limit, orderBy: [{ vencimento: "asc" }, { numero: "asc" }], include: { contrato: { select: { id: true, cliente: { select: { id: true, nome: true } }, imovel: { select: { id: true, titulo: true } } } }, pagamentos: true } }),
    prisma.parcela.count({ where })
  ]);
  return { parcelas, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function buscarParcela(id, imobiliariaId) {
  const parcelaId = assertId(id);
  await marcarParcelasAtrasadas({ imobiliariaId, parcelas: { some: { id: parcelaId } } });
  const parcela = await prisma.parcela.findFirst({ where: { id: parcelaId, deletedAt: null, contrato: { imobiliariaId, deletedAt: null } }, include: { pagamentos: true, contrato: { select: { id: true, tipo: true, cliente: { select: { id: true, nome: true } }, imovel: { select: { id: true, titulo: true } } } } } });
  if (!parcela) throw notFound("Parcela não encontrada.");
  return parcela;
}
