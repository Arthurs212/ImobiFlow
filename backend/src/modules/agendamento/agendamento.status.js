import { conflict } from "../../utils/errors.js";

export const STATUS_AGENDAMENTO = ["SOLICITADA", "PENDENTE", "CONFIRMADA", "REAGENDAMENTO_SOLICITADO", "REAGENDADA", "EM_ANDAMENTO", "CONCLUIDA", "CANCELAMENTO_SOLICITADO", "CANCELADA", "NAO_COMPARECEU"];
export const RESULTADOS_VISITA = ["GOSTOU", "SEM_INTERESSE", "DESEJA_PROPOSTA", "NOVA_VISITA", "OUTRO"];

// Aguardando a imobiliária aprovar (pedido do site ou agendamento manual ainda não confirmado).
export const AGUARDANDO_CONFIRMACAO = ["SOLICITADA", "PENDENTE"];
// Visita marcada e aprovada.
export const CONFIRMADOS = ["CONFIRMADA", "REAGENDADA"];
// Precisam de uma ação da imobiliária.
export const PENDENTES_DE_ACAO = ["SOLICITADA", "PENDENTE", "REAGENDAMENTO_SOLICITADO", "CANCELAMENTO_SOLICITADO"];
// Só o cancelamento concluído libera o horário. Uma solicitação de cancelamento ainda ocupa a agenda.
export const STATUS_QUE_LIBERAM_HORARIO = ["CANCELADA"];
export const FINAIS = ["CONCLUIDA", "CANCELADA", "NAO_COMPARECEU"];

const ABERTOS = ["CONFIRMADA", "REAGENDADA", "REAGENDAMENTO_SOLICITADO", "CANCELAMENTO_SOLICITADO", "CANCELADA"];
const TRANSICOES = {
  SOLICITADA: ["CONFIRMADA", "REAGENDADA", ...ABERTOS],
  PENDENTE: ["CONFIRMADA", "REAGENDADA", ...ABERTOS],
  CONFIRMADA: ["REAGENDADA", "REAGENDAMENTO_SOLICITADO", "CANCELAMENTO_SOLICITADO", "CANCELADA", "EM_ANDAMENTO", "CONCLUIDA", "NAO_COMPARECEU"],
  REAGENDADA: ["REAGENDADA", "REAGENDAMENTO_SOLICITADO", "CANCELAMENTO_SOLICITADO", "CANCELADA", "EM_ANDAMENTO", "CONCLUIDA", "NAO_COMPARECEU"],
  // A recusa de uma solicitação devolve o status anterior (tratado à parte em recusarSolicitacao).
  REAGENDAMENTO_SOLICITADO: ["REAGENDADA", "CANCELAMENTO_SOLICITADO", "CANCELADA"],
  CANCELAMENTO_SOLICITADO: ["CANCELADA"],
  EM_ANDAMENTO: ["CONCLUIDA"],
  CONCLUIDA: [],
  CANCELADA: [],
  NAO_COMPARECEU: []
};

const NOMES = { SOLICITADA: "solicitada", PENDENTE: "pendente", CONFIRMADA: "confirmada", REAGENDAMENTO_SOLICITADO: "com reagendamento solicitado", REAGENDADA: "reagendada", EM_ANDAMENTO: "em andamento", CONCLUIDA: "concluída", CANCELAMENTO_SOLICITADO: "com cancelamento solicitado", CANCELADA: "cancelada", NAO_COMPARECEU: "marcada como não compareceu" };

export const podeMudar = (de, para) => Boolean(TRANSICOES[de]?.includes(para));

export function exigirTransicao(de, para) {
  if (!podeMudar(de, para)) throw conflict(`Não é possível deixar a visita ${NOMES[para] ?? para}: ela está ${NOMES[de] ?? de}.`);
}
