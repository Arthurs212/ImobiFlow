import prisma from "../../config/prisma.js";
import { invalid } from "../../utils/errors.js";
import { fusoValido, horaParaMinutos, minutosParaHora } from "../../utils/fuso.js";

const LIMITES = {
  duracaoVisitaMinutos: [15, 480],
  intervaloMinutos: [0, 240],
  antecedenciaMinimaMinutos: [0, 43_200],
  limiteDiasFuturos: [1, 365]
};
const BOOLEANOS = ["confirmacaoAutomatica", "agendamentoPublicoAtivo", "notificarVisitanteEmail", "notificarImobiliariaEmail"];
const fusoPadrao = () => (fusoValido(process.env.FUSO_NEGOCIO) ? process.env.FUSO_NEGOCIO : "America/Sao_Paulo");

// Busca a configuração da imobiliária; na primeira vez cria com os valores padrão.
export async function obterConfiguracao(imobiliariaId, client = prisma) {
  const existente = await client.configuracaoAgenda.findUnique({ where: { imobiliariaId } });
  if (existente) return existente;
  try {
    return await client.configuracaoAgenda.create({ data: { imobiliariaId, fusoHorario: fusoPadrao(), lembretesMinutos: [1440] } });
  } catch (error) {
    if (error?.code === "P2002") return client.configuracaoAgenda.findUnique({ where: { imobiliariaId } });
    throw error;
  }
}

export const listarHorarios = (imobiliariaId, client = prisma) => client.horarioAtendimento.findMany({ where: { imobiliariaId, responsavelId: null }, orderBy: [{ diaSemana: "asc" }, { inicioMinutos: "asc" }] });

export function lembretesDe(config) {
  return Array.isArray(config.lembretesMinutos) ? config.lembretesMinutos.filter((m) => Number.isInteger(m) && m > 0) : [];
}

export function formatarConfiguracao(config, horarios) {
  const { id, imobiliariaId, createdAt, ...dados } = config;
  return { ...dados, lembretesMinutos: lembretesDe(config), horarios: horarios.map((h) => ({ diaSemana: h.diaSemana, inicio: minutosParaHora(h.inicioMinutos), fim: minutosParaHora(h.fimMinutos) })) };
}

export async function buscarConfiguracao(imobiliariaId) {
  const config = await obterConfiguracao(imobiliariaId);
  return formatarConfiguracao(config, await listarHorarios(imobiliariaId));
}

function validarHorarios(lista) {
  if (!Array.isArray(lista) || lista.length > 50) throw invalid("horarios deve ser uma lista com até 50 faixas.");
  const faixas = lista.map((item, index) => {
    if (!item || typeof item !== "object") throw invalid(`Faixa ${index + 1} inválida.`);
    const diaSemana = Number(item.diaSemana);
    if (!Number.isInteger(diaSemana) || diaSemana < 0 || diaSemana > 6) throw invalid(`Faixa ${index + 1}: diaSemana deve ser de 0 (domingo) a 6 (sábado).`);
    const inicio = horaParaMinutos(item.inicio); const fim = horaParaMinutos(item.fim);
    if (inicio === null || fim === null || inicio >= fim) throw invalid(`Faixa ${index + 1}: informe início e fim no formato HH:MM, com o início antes do fim.`);
    return { diaSemana, inicioMinutos: inicio, fimMinutos: fim };
  });
  const ordenadas = [...faixas].sort((a, b) => a.diaSemana - b.diaSemana || a.inicioMinutos - b.inicioMinutos);
  for (let i = 1; i < ordenadas.length; i += 1) {
    if (ordenadas[i].diaSemana === ordenadas[i - 1].diaSemana && ordenadas[i].inicioMinutos < ordenadas[i - 1].fimMinutos) throw invalid("Há faixas de horário sobrepostas no mesmo dia.");
  }
  return ordenadas;
}

export async function atualizarConfiguracao(imobiliariaId, input = {}) {
  const data = {};
  if (input.fusoHorario !== undefined) {
    if (!fusoValido(input.fusoHorario)) throw invalid("Fuso horário inválido. Use o formato IANA, ex.: America/Sao_Paulo.");
    data.fusoHorario = input.fusoHorario;
  }
  for (const [campo, [min, max]] of Object.entries(LIMITES)) if (input[campo] !== undefined) {
    const valor = Number(input[campo]);
    if (!Number.isInteger(valor) || valor < min || valor > max) throw invalid(`${campo} deve ser um número inteiro entre ${min} e ${max}.`);
    data[campo] = valor;
  }
  for (const campo of BOOLEANOS) if (input[campo] !== undefined) {
    if (typeof input[campo] !== "boolean") throw invalid(`${campo} deve ser verdadeiro ou falso.`);
    data[campo] = input[campo];
  }
  if (input.escopoConflito !== undefined) {
    if (!["IMOBILIARIA", "IMOVEL"].includes(input.escopoConflito)) throw invalid("escopoConflito deve ser IMOBILIARIA ou IMOVEL.");
    data.escopoConflito = input.escopoConflito;
  }
  if (input.lembretesMinutos !== undefined) {
    const lista = input.lembretesMinutos;
    if (!Array.isArray(lista) || lista.length > 5 || lista.some((m) => !Number.isInteger(m) || m < 5 || m > 10_080)) throw invalid("lembretesMinutos deve ter até 5 valores entre 5 e 10080 minutos (7 dias).");
    data.lembretesMinutos = [...new Set(lista)].sort((a, b) => b - a);
  }
  const horarios = input.horarios !== undefined ? validarHorarios(input.horarios) : null;
  await obterConfiguracao(imobiliariaId);
  await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length) await tx.configuracaoAgenda.update({ where: { imobiliariaId }, data });
    if (horarios) {
      await tx.horarioAtendimento.deleteMany({ where: { imobiliariaId, responsavelId: null } });
      if (horarios.length) await tx.horarioAtendimento.createMany({ data: horarios.map((h) => ({ ...h, imobiliariaId })) });
    }
  });
  return buscarConfiguracao(imobiliariaId);
}
