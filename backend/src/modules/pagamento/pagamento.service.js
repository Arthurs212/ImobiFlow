import prisma from "../../config/prisma.js";
import { assertId, conflict, invalid, moneyToCents, notFound, pagination } from "../../utils/errors.js";
import { statusParcelaEmAberto } from "../../utils/parcelas.js";

const formas = ["PIX", "BOLETO", "TRANSFERENCIA", "DINHEIRO", "CARTAO", "OUTRO"];
export async function registrarPagamento(input, imobiliariaId) {
  const parcelaId = assertId(input.parcelaId, "Parcela");
  const { cents: valorCents, decimal: valor } = moneyToCents(input.valor, "Valor do pagamento");
  if (!formas.includes(input.forma)) throw invalid("Forma de pagamento inválida.");
  const dataPagamento = input.dataPagamento ? new Date(input.dataPagamento) : new Date();
  if (Number.isNaN(dataPagamento.getTime())) throw invalid("Data do pagamento inválida.");
  const parcela = await prisma.parcela.findFirst({ where: { id: parcelaId, deletedAt: null, contrato: { imobiliariaId, deletedAt: null } }, include: { contrato: { select: { status: true } } } });
  if (!parcela) throw notFound("Parcela não encontrada.");
  if (parcela.contrato.status !== "ATIVO") throw conflict("Não é possível registrar pagamento em contrato encerrado.");
  return prisma.$transaction(async (tx) => {
    const pagos = await tx.pagamento.aggregate({ where: { parcelaId, status: "CONFIRMADO" }, _sum: { valor: true } });
    const totalAtual = Math.round(Number(pagos._sum.valor || 0) * 100);
    const novoTotal = totalAtual + valorCents;
    const parcelaCents = Math.round(Number(parcela.valor) * 100);
    if (novoTotal > parcelaCents) throw conflict("O pagamento excede o saldo da parcela.");
    const pagamento = await tx.pagamento.create({ data: { parcelaId, valor, dataPagamento, forma: input.forma, comprovante: input.comprovante || null, observacoes: input.observacoes || null } });
    if (novoTotal === parcelaCents) await tx.parcela.update({ where: { id: parcelaId }, data: { status: "PAGO", dataPagamento } });
    return pagamento;
  }, { isolationLevel: "Serializable" });
}

export async function listarPagamentos(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query);
  const where = { parcela: { contrato: { imobiliariaId, deletedAt: null } } };
  if (query.parcelaId) where.parcelaId = assertId(query.parcelaId, "Parcela");
  const [pagamentos, total] = await prisma.$transaction([
    prisma.pagamento.findMany({
      where, skip, take: limit, orderBy: { dataPagamento: "desc" },
      include: {
        parcela: {
          select: {
            id: true,
            numero: true,
            contrato: { select: { id: true, cliente: { select: { id: true, nome: true } } } }
          }
        }
      }
    }),
    prisma.pagamento.count({ where })
  ]);
  return { pagamentos, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function estornarPagamento(value, imobiliariaId) {
  const id = assertId(value);
  const pagamento = await prisma.pagamento.findFirst({ where: { id, parcela: { contrato: { imobiliariaId, deletedAt: null } } }, include: { parcela: true } });
  if (!pagamento) throw notFound("Pagamento não encontrado.");
  return prisma.$transaction(async (tx) => {
    // Só estorna se ainda estiver CONFIRMADO: dois cliques simultâneos não estornam duas vezes.
    const changed = await tx.pagamento.updateMany({ where: { id, status: "CONFIRMADO" }, data: { status: "ESTORNADO" } });
    if (!changed.count) throw conflict("Pagamento já estornado.");
    const confirmed = await tx.pagamento.aggregate({ where: { parcelaId: pagamento.parcelaId, status: "CONFIRMADO" }, _sum: { valor: true } });
    if (Math.round(Number(confirmed._sum.valor || 0) * 100) < Math.round(Number(pagamento.parcela.valor) * 100)) await tx.parcela.update({ where: { id: pagamento.parcelaId }, data: { status: statusParcelaEmAberto(pagamento.parcela.vencimento), dataPagamento: null } });
    return tx.pagamento.findUnique({ where: { id } });
  }, { isolationLevel: "Serializable" });
}
