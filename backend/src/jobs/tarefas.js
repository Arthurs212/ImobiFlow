import prisma from "../config/prisma.js";

// Fila simples guardada no MySQL (padrão "outbox"): a tarefa é gravada na mesma transação
// da mudança e um worker a executa depois, com novas tentativas em caso de falha.

let aoEnfileirar = () => {};
export const quandoEnfileirar = (callback) => { aoEnfileirar = callback; };

export async function enfileirar(client, { tipo, referenciaId, imobiliariaId = null }) {
  // Se já existe a mesma tarefa esperando, não cria outra (os handlers são idempotentes de qualquer forma).
  const existente = await client.tarefaSegundoPlano.findFirst({ where: { tipo, referenciaId, status: "PENDENTE" }, select: { id: true } });
  if (existente) await client.tarefaSegundoPlano.update({ where: { id: existente.id }, data: { proximaTentativaEm: new Date() } });
  else await client.tarefaSegundoPlano.create({ data: { tipo, referenciaId, imobiliariaId } });
  aoEnfileirar();
}

const espera = (tentativas) => {
  const base = Number(process.env.WORKER_BACKOFF_BASE_MS) || 30_000;
  return Math.min(base * 2 ** Math.max(0, tentativas - 1), 60 * 60_000);
};

const disponiveis = (agora) => ({ OR: [{ status: "PENDENTE", proximaTentativaEm: { lte: agora } }, { status: "PROCESSANDO", bloqueadoAte: { lt: agora } }] });

// Processa as tarefas vencidas. "Reserva" cada uma com um UPDATE condicional, então
// duas instâncias do servidor não executam a mesma tarefa ao mesmo tempo.
export async function processarTarefas(handlers, { limite = 10, aoFalharDeVez } = {}) {
  const agora = new Date();
  const candidatas = await prisma.tarefaSegundoPlano.findMany({ where: disponiveis(agora), orderBy: { proximaTentativaEm: "asc" }, take: limite, select: { id: true } });
  let processadas = 0;
  for (const { id } of candidatas) {
    const reserva = await prisma.tarefaSegundoPlano.updateMany({ where: { id, ...disponiveis(new Date()) }, data: { status: "PROCESSANDO", bloqueadoAte: new Date(Date.now() + 5 * 60_000), tentativas: { increment: 1 } } });
    if (!reserva.count) continue;
    const tarefa = await prisma.tarefaSegundoPlano.findUnique({ where: { id } });
    processadas += 1;
    try {
      const handler = handlers[tarefa.tipo];
      if (!handler) throw Object.assign(new Error(`Sem handler para ${tarefa.tipo}`), { permanente: true });
      await handler(tarefa);
      await prisma.tarefaSegundoPlano.update({ where: { id }, data: { status: "CONCLUIDA", concluidoEm: new Date(), bloqueadoAte: null, ultimoErro: null } });
    } catch (error) {
      const deVez = Boolean(error?.permanente) || tarefa.tentativas >= tarefa.maxTentativas;
      await prisma.tarefaSegundoPlano.update({ where: { id }, data: { status: deVez ? "FALHOU" : "PENDENTE", bloqueadoAte: null, ultimoErro: String(error?.message || error).slice(0, 1000), proximaTentativaEm: new Date(Date.now() + espera(tarefa.tentativas)) } });
      // Só ids e mensagem: nada de dados pessoais ou tokens no log.
      console.error(new Date().toISOString(), "[worker]", `tarefa=${id}`, `tipo=${tarefa.tipo}`, `ref=${tarefa.referenciaId}`, `tentativa=${tarefa.tentativas}`, deVez ? "FALHOU" : "vai tentar de novo", String(error?.message || error).slice(0, 300));
      if (deVez && aoFalharDeVez) await aoFalharDeVez(tarefa, error).catch(() => {});
    }
  }
  return processadas;
}
