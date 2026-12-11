import prisma from "../../config/prisma.js";
import { assertId, notFound, pagination } from "../../utils/errors.js";
import { formatarDataHora } from "../../utils/fuso.js";
import { enviarEmail, enviarWhatsApp } from "./email.provider.js";
import { lembretesDe } from "../agenda/configuracao.service.js";
import { enfileirar } from "../../jobs/tarefas.js";

// Quem recebe cada tipo: a imobiliária (aviso no painel) e/ou o visitante (e-mail).
const PARA_IMOBILIARIA = ["SOLICITACAO_RECEBIDA", "REAGENDAMENTO_SOLICITADO", "CANCELAMENTO_SOLICITADO", "LEMBRETE", "INTEGRACAO_GOOGLE_ERRO"];
const PARA_VISITANTE = ["SOLICITACAO_RECEBIDA", "VISITA_CONFIRMADA", "REAGENDAMENTO_REALIZADO", "REAGENDAMENTO_RECUSADO", "CANCELAMENTO_RECUSADO", "VISITA_CANCELADA", "LEMBRETE"];

function textos(tipo, { agendamento, imovelTitulo, fuso, imobiliariaNome }) {
  const quando = agendamento ? formatarDataHora(agendamento.dataInicio, fuso) : "";
  const nome = agendamento?.nomeVisitante ?? "";
  const aguardando = agendamento && ["SOLICITADA", "PENDENTE"].includes(agendamento.status);
  const imobiliaria = {
    SOLICITACAO_RECEBIDA: [`Nova solicitação de visita`, `${nome} pediu uma visita ao imóvel "${imovelTitulo}" em ${quando}.${aguardando ? " Aguarda confirmação." : ""}`],
    REAGENDAMENTO_SOLICITADO: [`Pedido de reagendamento`, `${nome} pediu para mudar a visita ao imóvel "${imovelTitulo}" (${quando}).`],
    CANCELAMENTO_SOLICITADO: [`Pedido de cancelamento`, `${nome} pediu para cancelar a visita ao imóvel "${imovelTitulo}" (${quando}).`],
    LEMBRETE: [`Visita próxima`, `Visita de ${nome} ao imóvel "${imovelTitulo}" em ${quando}.`],
    INTEGRACAO_GOOGLE_ERRO: [`Google Calendar desconectado`, `A conexão com o Google Calendar parou de funcionar. Reconecte a conta nas configurações da agenda. Os agendamentos continuam salvos no ImobFlow.`]
  };
  const visitante = {
    SOLICITACAO_RECEBIDA: [`Recebemos seu pedido de visita`, aguardando ? `Olá, ${nome}. Recebemos seu pedido de visita ao imóvel "${imovelTitulo}" em ${quando}. A ${imobiliariaNome} vai confirmar o horário.` : `Olá, ${nome}. Sua visita ao imóvel "${imovelTitulo}" está confirmada para ${quando}.`],
    VISITA_CONFIRMADA: [`Visita confirmada`, `Olá, ${nome}. Sua visita ao imóvel "${imovelTitulo}" está confirmada para ${quando}.`],
    REAGENDAMENTO_REALIZADO: [`Visita reagendada`, `Olá, ${nome}. Sua visita ao imóvel "${imovelTitulo}" foi remarcada para ${quando}.`],
    REAGENDAMENTO_RECUSADO: [`Reagendamento não aprovado`, `Olá, ${nome}. Não foi possível mudar o horário. A visita ao imóvel "${imovelTitulo}" continua em ${quando}.`],
    CANCELAMENTO_RECUSADO: [`Visita mantida`, `Olá, ${nome}. A visita ao imóvel "${imovelTitulo}" continua marcada para ${quando}. Fale com a ${imobiliariaNome} se precisar.`],
    VISITA_CANCELADA: [`Visita cancelada`, `Olá, ${nome}. A visita ao imóvel "${imovelTitulo}" em ${quando} foi cancelada.`],
    LEMBRETE: [`Lembrete de visita`, `Olá, ${nome}. Lembrete: sua visita ao imóvel "${imovelTitulo}" é em ${quando}.`]
  };
  return { imobiliaria: imobiliaria[tipo], visitante: visitante[tipo] };
}

/**
 * Registra as notificações de um acontecimento. Deve rodar dentro da mesma transação da mudança
 * (assim a notificação nunca se perde nem é criada para uma mudança desfeita).
 * Mensagens externas viram tarefas para o worker enviar depois.
 */
export async function notificar(tx, tipo, { agendamento = null, imobiliariaId, config, imovelTitulo = "", chaveDeduplicacao = null }) {
  const imobiliaria = await tx.imobiliaria.findUnique({ where: { id: imobiliariaId }, select: { nome: true, email: true } });
  const t = textos(tipo, { agendamento, imovelTitulo, fuso: config.fusoHorario, imobiliariaNome: imobiliaria.nome });
  const base = { imobiliariaId, agendamentoId: agendamento?.id ?? null, tipo };
  const registros = [];
  if (PARA_IMOBILIARIA.includes(tipo)) {
    registros.push({ ...base, canal: "INTERNA", titulo: t.imobiliaria[0], mensagem: t.imobiliaria[1], status: "ENVIADA", enviadaEm: new Date() });
    if (config.notificarImobiliariaEmail) registros.push({ ...base, canal: "EMAIL", destinatario: imobiliaria.email, titulo: t.imobiliaria[0], mensagem: t.imobiliaria[1] });
  }
  if (PARA_VISITANTE.includes(tipo) && agendamento?.emailVisitante && config.notificarVisitanteEmail) {
    registros.push({ ...base, canal: "EMAIL", destinatario: agendamento.emailVisitante, titulo: t.visitante[0], mensagem: t.visitante[1] });
  }
  for (const [index, data] of registros.entries()) {
    const notificacao = await tx.notificacao.create({ data: { ...data, chaveDeduplicacao: chaveDeduplicacao ? `${chaveDeduplicacao}:${index}` : null } });
    if (notificacao.canal !== "INTERNA") await enfileirar(tx, { tipo: "ENVIAR_NOTIFICACAO", referenciaId: notificacao.id, imobiliariaId });
  }
}

// Handler do worker: envia uma notificação externa.
export async function enviarNotificacao(tarefa) {
  const notificacao = await prisma.notificacao.findUnique({ where: { id: tarefa.referenciaId } });
  if (!notificacao || notificacao.status !== "PENDENTE") return;
  try {
    const resultado = notificacao.canal === "EMAIL" ? await enviarEmail({ para: notificacao.destinatario, assunto: notificacao.titulo, texto: notificacao.mensagem }) : await enviarWhatsApp(notificacao);
    await prisma.notificacao.update({ where: { id: notificacao.id }, data: { status: resultado.status, enviadaEm: resultado.status === "ENVIADA" ? new Date() : null, erro: resultado.motivo ?? null } });
  } catch (error) {
    if (error.permanente || tarefa.tentativas >= tarefa.maxTentativas) await prisma.notificacao.update({ where: { id: notificacao.id }, data: { status: "FALHOU", erro: String(error.message).slice(0, 500) } });
    throw error;
  }
}

// Cria os lembretes das visitas confirmadas que estão chegando. A chave única impede lembrete repetido.
export async function gerarLembretes(agora = new Date()) {
  const configs = await prisma.configuracaoAgenda.findMany({ select: { imobiliariaId: true, lembretesMinutos: true, fusoHorario: true, notificarVisitanteEmail: true, notificarImobiliariaEmail: true } });
  for (const config of configs) {
    const lembretes = lembretesDe(config);
    if (!lembretes.length) continue;
    const maior = Math.max(...lembretes);
    const visitas = await prisma.agendamento.findMany({ where: { imobiliariaId: config.imobiliariaId, deletedAt: null, status: { in: ["CONFIRMADA", "REAGENDADA"] }, dataInicio: { gt: agora, lte: new Date(agora.getTime() + maior * 60_000) } }, include: { imovel: { select: { titulo: true } } }, take: 500 });
    for (const visita of visitas) for (const minutos of lembretes) {
      if (agora.getTime() < visita.dataInicio.getTime() - minutos * 60_000) continue;
      const chave = `lembrete:${visita.id}:${minutos}:${visita.dataInicio.getTime()}`;
      try {
        await prisma.$transaction((tx) => notificar(tx, "LEMBRETE", { agendamento: visita, imobiliariaId: config.imobiliariaId, config, imovelTitulo: visita.imovel.titulo, chaveDeduplicacao: chave }));
      } catch (error) {
        if (error?.code !== "P2002") throw error; // P2002: lembrete já criado antes
      }
    }
  }
}

export async function listarNotificacoesInternas(imobiliariaId, query = {}) {
  const { page, limit, skip } = pagination(query);
  const where = { imobiliariaId, canal: "INTERNA", ...(query.naoLidas === "true" ? { lidaEm: null } : {}) };
  const [notificacoes, total, naoLidas] = await prisma.$transaction([
    prisma.notificacao.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: limit, select: { id: true, tipo: true, titulo: true, mensagem: true, agendamentoId: true, lidaEm: true, createdAt: true } }),
    prisma.notificacao.count({ where }),
    prisma.notificacao.count({ where: { imobiliariaId, canal: "INTERNA", lidaEm: null } })
  ]);
  return { notificacoes, naoLidas, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function marcarComoLida(idValue, imobiliariaId) {
  const id = assertId(idValue);
  const result = await prisma.notificacao.updateMany({ where: { id, imobiliariaId, canal: "INTERNA" }, data: { lidaEm: new Date() } });
  if (!result.count) throw notFound("Notificação não encontrada.");
  return prisma.notificacao.findUnique({ where: { id }, select: { id: true, tipo: true, titulo: true, lidaEm: true } });
}
