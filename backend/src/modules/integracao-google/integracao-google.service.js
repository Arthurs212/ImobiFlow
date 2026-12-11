import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import prisma from "../../config/prisma.js";
import { AppError, conflict, invalid, notFound } from "../../utils/errors.js";
import { chaveCriptografiaValida, criptografar, descriptografar } from "../../utils/cripto.js";
import { enfileirar } from "../../jobs/tarefas.js";
import { obterConfiguracao } from "../agenda/configuracao.service.js";
import { notificar } from "../notificacao/notificacao.service.js";
import { GoogleApiError, calendar, emailDoIdToken, googleConfigurado, renovarToken, revogarToken, trocarCodigo, urlAutorizacao } from "./google-calendar.client.js";

// Primeira versão: uma agenda Google por imobiliária (chave "IMOBILIARIA").
// No futuro, cada responsável pode ter a sua (chave "RESPONSAVEL:<id>").
const CHAVE_IMOBILIARIA = "IMOBILIARIA";

function exigirConfiguracao() {
  if (!googleConfigurado()) throw new AppError("Integração com o Google não configurada no servidor (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI).", 503);
  if (!chaveCriptografiaValida()) throw new AppError("Integração com o Google indisponível: configure CHAVE_CRIPTOGRAFIA_TOKENS.", 503);
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new AppError("Autenticação indisponível.", 503);
}

export const integracaoAtiva = (imobiliariaId, client = prisma) => client.integracaoGoogle.findFirst({ where: { imobiliariaId, chave: CHAVE_IMOBILIARIA, status: "ATIVA" } });

// ---- Conexão (OAuth 2.0) ----

export function iniciarConexao(imobiliariaId) {
  exigirConfiguracao();
  // O "state" assinado liga o retorno do Google à imobiliária e expira em 10 minutos (proteção contra CSRF e reuso).
  const state = jwt.sign({ tipo: "GOOGLE_OAUTH", imobiliariaId, n: randomBytes(8).toString("hex") }, process.env.JWT_SECRET, { expiresIn: "10m", algorithm: "HS256" });
  return { url: urlAutorizacao(state) };
}

export async function concluirConexao(code, state) {
  exigirConfiguracao();
  let payload;
  try { payload = jwt.verify(String(state || ""), process.env.JWT_SECRET, { algorithms: ["HS256"] }); } catch { payload = null; }
  if (!payload || payload.tipo !== "GOOGLE_OAUTH" || !Number.isSafeInteger(payload.imobiliariaId)) throw invalid("Link de conexão inválido ou expirado. Tente conectar de novo.");
  const imobiliariaId = payload.imobiliariaId;
  if (!await prisma.imobiliaria.findFirst({ where: { id: imobiliariaId, deletedAt: null }, select: { id: true } })) throw invalid("Imobiliária não encontrada.");
  if (typeof code !== "string" || !code || code.length > 4096) throw invalid("Código de autorização ausente.");
  let tokens;
  try { tokens = await trocarCodigo(code); } catch (error) { throw new AppError(`Não foi possível concluir a conexão com o Google (${error.codigo || error.status || "rede"}).`, 502); }
  if (!tokens?.access_token || !tokens?.refresh_token) throw invalid("O Google não liberou o acesso contínuo. Remova o acesso do ImobFlow na sua conta Google e conecte de novo.");
  const escopos = String(tokens.scope || "");
  if (!escopos.includes("auth/calendar.events")) throw invalid("Para conectar, permita o acesso ao Google Calendar.");
  const data = {
    googleEmail: emailDoIdToken(tokens.id_token),
    calendarId: process.env.GOOGLE_CALENDAR_ID || "primary",
    refreshTokenCripto: criptografar(tokens.refresh_token),
    accessTokenCripto: criptografar(tokens.access_token),
    accessTokenExpiraEm: new Date(Date.now() + (Number(tokens.expires_in) || 3600) * 1000),
    escopos,
    status: "ATIVA",
    ultimoErro: null,
    conectadoEm: new Date()
  };
  await prisma.integracaoGoogle.upsert({ where: { imobiliariaId_chave: { imobiliariaId, chave: CHAVE_IMOBILIARIA } }, create: { ...data, imobiliariaId, chave: CHAVE_IMOBILIARIA }, update: data });
  await sincronizarTudo(imobiliariaId);
  return { imobiliariaId };
}

export async function statusIntegracao(imobiliariaId) {
  const integracao = await prisma.integracaoGoogle.findUnique({ where: { imobiliariaId_chave: { imobiliariaId, chave: CHAVE_IMOBILIARIA } } });
  const [comErro, pendentes] = await Promise.all([
    prisma.agendamento.count({ where: { imobiliariaId, deletedAt: null, sincronizacaoStatus: "ERRO" } }),
    prisma.agendamento.count({ where: { imobiliariaId, deletedAt: null, sincronizacaoStatus: "PENDENTE" } })
  ]);
  // Nunca devolve tokens.
  return {
    disponivelNoServidor: googleConfigurado() && chaveCriptografiaValida(),
    conectado: integracao?.status === "ATIVA",
    status: integracao?.status ?? "DESCONECTADA",
    googleEmail: integracao?.googleEmail ?? null,
    calendarId: integracao?.calendarId ?? null,
    conectadoEm: integracao?.conectadoEm ?? null,
    ultimaSincronizacaoEm: integracao?.ultimaSincronizacaoEm ?? null,
    ultimoErro: integracao?.ultimoErro ?? null,
    agendamentosComErro: comErro,
    agendamentosPendentes: pendentes
  };
}

export async function desconectar(imobiliariaId) {
  const integracao = await prisma.integracaoGoogle.findUnique({ where: { imobiliariaId_chave: { imobiliariaId, chave: CHAVE_IMOBILIARIA } } });
  if (!integracao || integracao.status === "DESCONECTADA") throw notFound("Nenhuma conta Google conectada.");
  if (integracao.refreshTokenCripto) {
    try { await revogarToken(descriptografar(integracao.refreshTokenCripto)); } catch { /* segue desconectando */ }
  }
  await prisma.integracaoGoogle.update({ where: { id: integracao.id }, data: { status: "DESCONECTADA", refreshTokenCripto: null, accessTokenCripto: null, accessTokenExpiraEm: null, ultimoErro: null } });
  return statusIntegracao(imobiliariaId);
}

// ---- Sincronização ----

// Chamada dentro da transação que mudou o agendamento: marca e enfileira a sincronização.
export async function marcarParaSincronizar(tx, agendamento) {
  if (!agendamento.confirmadoEm && !agendamento.googleCalendarId) return;
  if (!await integracaoAtiva(agendamento.imobiliariaId, tx)) return;
  await tx.agendamento.update({ where: { id: agendamento.id }, data: { sincronizacaoStatus: "PENDENTE" } });
  await enfileirar(tx, { tipo: "GOOGLE_SYNC", referenciaId: agendamento.id, imobiliariaId: agendamento.imobiliariaId });
}

export async function sincronizarTudo(imobiliariaId) {
  if (!await integracaoAtiva(imobiliariaId)) throw conflict("Conecte uma conta Google antes de sincronizar.");
  const agendamentos = await prisma.agendamento.findMany({ where: { imobiliariaId, deletedAt: null, dataInicio: { gte: new Date(Date.now() - 86_400_000) }, OR: [{ confirmadoEm: { not: null } }, { googleCalendarId: { not: null } }] }, select: { id: true, imobiliariaId: true, confirmadoEm: true, googleCalendarId: true }, take: 2000 });
  for (const agendamento of agendamentos) await prisma.$transaction((tx) => marcarParaSincronizar(tx, agendamento));
  return { enfileirados: agendamentos.length };
}

async function marcarRevogada(integracao, error) {
  const result = await prisma.integracaoGoogle.updateMany({ where: { id: integracao.id, status: "ATIVA" }, data: { status: "REVOGADA", ultimoErro: String(error.message).slice(0, 500), refreshTokenCripto: null, accessTokenCripto: null, accessTokenExpiraEm: null } });
  if (!result.count) return;
  const config = await obterConfiguracao(integracao.imobiliariaId);
  await prisma.$transaction((tx) => notificar(tx, "INTEGRACAO_GOOGLE_ERRO", { imobiliariaId: integracao.imobiliariaId, config }));
}

async function obterAccessToken(integracao, forcarRenovacao) {
  if (!forcarRenovacao && integracao.accessTokenCripto && integracao.accessTokenExpiraEm?.getTime() > Date.now() + 60_000) return descriptografar(integracao.accessTokenCripto);
  if (!integracao.refreshTokenCripto) throw new GoogleApiError("Conta Google sem autorização. Reconecte.", { revogado: true });
  const tokens = await renovarToken(descriptografar(integracao.refreshTokenCripto));
  if (!tokens?.access_token) throw new GoogleApiError("Renovação do token sem access_token", { temporario: true });
  const data = { accessTokenCripto: criptografar(tokens.access_token), accessTokenExpiraEm: new Date(Date.now() + (Number(tokens.expires_in) || 3600) * 1000) };
  if (tokens.refresh_token) data.refreshTokenCripto = criptografar(tokens.refresh_token);
  await prisma.integracaoGoogle.update({ where: { id: integracao.id }, data });
  Object.assign(integracao, data);
  return tokens.access_token;
}

// Executa uma chamada com o token; se o Google responder 401 (token expirado), renova e tenta uma vez mais.
async function comToken(integracao, chamada) {
  try {
    try { return await chamada(await obterAccessToken(integracao, false)); }
    catch (error) { if (error instanceof GoogleApiError && error.status === 401) return await chamada(await obterAccessToken(integracao, true)); throw error; }
  } catch (error) {
    if (error instanceof GoogleApiError && error.revogado) await marcarRevogada(integracao, error);
    throw error;
  }
}

function montarEvento(agendamento, fuso) {
  const imovel = agendamento.imovel;
  const local = [imovel.endereco, imovel.numero, imovel.bairroNome, imovel.cidadeNome && `${imovel.cidadeNome}${imovel.estado ? `/${imovel.estado}` : ""}`].filter(Boolean).join(", ");
  const descricao = [
    `Visitante: ${agendamento.nomeVisitante}`,
    agendamento.telefoneVisitante && `Telefone: ${agendamento.telefoneVisitante}`,
    agendamento.emailVisitante && `E-mail: ${agendamento.emailVisitante}`,
    agendamento.observacoes && `Observações: ${agendamento.observacoes}`,
    `Status no ImobFlow: ${agendamento.status}`,
    `Agendamento ImobFlow #${agendamento.id}`
  ].filter(Boolean).join("\n");
  return {
    summary: `Visita: ${imovel.titulo}`,
    location: local || undefined,
    description: descricao,
    start: { dateTime: agendamento.dataInicio.toISOString(), timeZone: fuso },
    end: { dateTime: agendamento.dataFim.toISOString(), timeZone: fuso },
    status: "confirmed",
    extendedProperties: { private: { imobflowAgendamentoId: String(agendamento.id), imobflowImobiliariaId: String(agendamento.imobiliariaId) } }
  };
}

const ignorar = (...status) => (error) => { if (!(error instanceof GoogleApiError) || !status.includes(error.status)) throw error; return null; };

/**
 * Handler do worker. Deixa o Google igual ao ImobFlow (o banco é a fonte oficial):
 * visita confirmada e ativa → evento existe e está atualizado; cancelada → evento removido.
 * O id do evento é gerado pelo ImobFlow (googleEventId), então repetir a operação nunca cria evento duplicado.
 */
export async function sincronizarAgendamento(tarefa) {
  const agendamento = await prisma.agendamento.findUnique({ where: { id: tarefa.referenciaId }, include: { imovel: { select: { titulo: true, endereco: true, numero: true, bairroNome: true, cidadeNome: true, estado: true } } } });
  if (!agendamento) return;
  const integracao = await integracaoAtiva(agendamento.imobiliariaId);
  if (!integracao) {
    await prisma.agendamento.update({ where: { id: agendamento.id }, data: { sincronizacaoStatus: "NAO_APLICAVEL", sincronizacaoErro: null } });
    return;
  }
  const { fusoHorario } = await obterConfiguracao(agendamento.imobiliariaId);
  const deveExistir = !agendamento.deletedAt && agendamento.status !== "CANCELADA" && Boolean(agendamento.confirmadoEm);
  const calendarId = agendamento.googleCalendarId || integracao.calendarId || "primary";
  const eventos = `/calendars/${encodeURIComponent(calendarId)}/events`;
  const evento = `${eventos}/${agendamento.googleEventId}`;
  const query = { sendUpdates: "none" };
  try {
    await comToken(integracao, async (token) => {
      if (deveExistir) {
        const corpo = montarEvento(agendamento, fusoHorario);
        if (agendamento.googleCalendarId) {
          const atualizado = await calendar(token, "PUT", evento, { query, corpo }).catch(ignorar(404, 410));
          if (!atualizado) await calendar(token, "POST", eventos, { query, corpo: { ...corpo, id: agendamento.googleEventId } });
        } else {
          // 409 = o evento com este id já existe (ex.: a tentativa anterior criou e a resposta se perdeu) → só atualiza.
          const criado = await calendar(token, "POST", eventos, { query, corpo: { ...corpo, id: agendamento.googleEventId } }).catch(ignorar(409));
          if (!criado) await calendar(token, "PUT", evento, { query, corpo });
        }
      } else if (agendamento.googleCalendarId) {
        await calendar(token, "DELETE", evento, { query }).catch(ignorar(404, 410));
      }
    });
    await prisma.agendamento.update({ where: { id: agendamento.id }, data: { googleCalendarId: deveExistir ? calendarId : null, sincronizacaoStatus: deveExistir || agendamento.googleCalendarId ? "SINCRONIZADO" : "NAO_APLICAVEL", sincronizacaoErro: null, sincronizadoEm: new Date() } });
    await prisma.integracaoGoogle.update({ where: { id: integracao.id }, data: { ultimaSincronizacaoEm: new Date(), ultimoErro: null } });
  } catch (error) {
    await prisma.agendamento.update({ where: { id: agendamento.id }, data: { sincronizacaoStatus: "ERRO", sincronizacaoErro: String(error.message).slice(0, 500) } });
    if (!error.revogado) await prisma.integracaoGoogle.updateMany({ where: { id: integracao.id, status: "ATIVA" }, data: { ultimoErro: String(error.message).slice(0, 500) } });
    throw error;
  }
}

// Períodos ocupados no Google Calendar (FreeBusy). Complementar: se o Google falhar, a agenda segue só com o ImobFlow.
export async function consultarOcupadosGoogle(imobiliariaId, inicio, fim, fuso) {
  const integracao = await integracaoAtiva(imobiliariaId);
  if (!integracao) return [];
  const calendarId = integracao.calendarId || "primary";
  try {
    return await comToken(integracao, async (token) => {
      const resposta = await calendar(token, "POST", "/freeBusy", { corpo: { timeMin: inicio.toISOString(), timeMax: fim.toISOString(), timeZone: fuso, items: [{ id: calendarId }] } });
      const agenda = resposta?.calendars?.[calendarId] ?? Object.values(resposta?.calendars ?? {})[0];
      if (!agenda || agenda.errors?.length) throw new Error("FreeBusy sem dados da agenda");
      return (agenda.busy ?? []).map((p) => ({ inicio: new Date(p.start), fim: new Date(p.end) })).filter((p) => !Number.isNaN(p.inicio.getTime()) && p.fim > p.inicio);
    });
  } catch (error) {
    console.error(new Date().toISOString(), "[google] FreeBusy indisponível", `imobiliaria=${imobiliariaId}`, String(error.message).slice(0, 200));
    return [];
  }
}
