import prisma from "../config/prisma.js";

const FUSO_NEGOCIO = process.env.FUSO_NEGOCIO || "America/Sao_Paulo";

// Meia-noite (UTC) da data de hoje no fuso da imobiliária.
// Os vencimentos são gravados como meia-noite UTC do dia, então
// uma parcela está atrasada quando o vencimento é anterior a este instante.
export function inicioDeHoje(agora = new Date()) {
  const data = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_NEGOCIO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
  return new Date(`${data}T00:00:00.000Z`);
}

export function statusParcelaEmAberto(vencimento, agora = new Date()) {
  return vencimento < inicioDeHoje(agora) ? "ATRASADO" : "PENDENTE";
}

// Marca como ATRASADO as parcelas pendentes já vencidas de contratos ativos.
// `contrato` filtra quais contratos atualizar (ex.: { imobiliariaId }).
export async function marcarParcelasAtrasadas(contrato, client = prisma) {
  await client.parcela.updateMany({
    where: { status: "PENDENTE", deletedAt: null, vencimento: { lt: inicioDeHoje() }, contrato: { ...contrato, status: "ATIVO", deletedAt: null } },
    data: { status: "ATRASADO" }
  });
}
