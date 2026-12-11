// Regras de disponibilidade da agenda. Funções puras (sem banco) para facilitar os testes.
import { dataLocal, diaDaSemana, localParaUtc, minutosLocais, minutosParaHora, somarDias } from "../../utils/fuso.js";

const MINUTO = 60_000;

// Há conflito quando os períodos se cruzam, contando o intervalo obrigatório entre visitas.
export function cruza(lista, inicio, fim, folgaMinutos = 0) {
  const folga = folgaMinutos * MINUTO;
  return lista.some((item) => item.inicio.getTime() < fim.getTime() + folga && item.fim.getTime() + folga > inicio.getTime());
}

// Tira dos períodos ocupados do Google os períodos que são das próprias visitas do ImobFlow.
export function subtrairPeriodos(ocupados, proprios) {
  let resultado = ocupados.map((p) => ({ inicio: p.inicio.getTime(), fim: p.fim.getTime() }));
  for (const proprio of proprios) {
    const pi = proprio.inicio.getTime(); const pf = proprio.fim.getTime();
    resultado = resultado.flatMap((p) => {
      if (pf <= p.inicio || pi >= p.fim) return [p];
      return [...(pi > p.inicio ? [{ inicio: p.inicio, fim: pi }] : []), ...(pf < p.fim ? [{ inicio: pf, fim: p.fim }] : [])];
    });
  }
  return resultado.filter((p) => p.fim > p.inicio).map((p) => ({ inicio: new Date(p.inicio), fim: new Date(p.fim) }));
}

function faixasDoDia(horarios, data) {
  const dia = diaDaSemana(data);
  return horarios.filter((h) => h.diaSemana === dia).sort((a, b) => a.inicioMinutos - b.inicioMinutos);
}

/**
 * Diz se um horário pode ser agendado. Devolve null (pode) ou { status, mensagem }.
 * ctx: { config, horarios, bloqueios, ocupados, externos, agora }
 * opcoes.publico: aplica antecedência, limite de dias e exige um dos horários oferecidos.
 * opcoes.permitirForaDoExpediente: só para a imobiliária.
 */
export function avaliarHorario(ctx, inicio, duracaoMinutos, { publico = false, permitirForaDoExpediente = false } = {}) {
  const { config, agora } = ctx;
  const fuso = config.fusoHorario;
  const fim = new Date(inicio.getTime() + duracaoMinutos * MINUTO);
  if (inicio.getTime() <= agora.getTime()) return { status: 400, mensagem: "Não é possível agendar em data ou horário que já passou." };
  if (publico) {
    if (inicio.getTime() < agora.getTime() + config.antecedenciaMinimaMinutos * MINUTO) return { status: 409, mensagem: `A visita precisa ser marcada com pelo menos ${config.antecedenciaMinimaMinutos} minutos de antecedência.` };
    if (dataLocal(inicio, fuso) > somarDias(dataLocal(agora, fuso), config.limiteDiasFuturos)) return { status: 409, mensagem: `Só é possível agendar até ${config.limiteDiasFuturos} dias à frente.` };
  }
  if (publico || !permitirForaDoExpediente) {
    const data = dataLocal(inicio, fuso);
    const minutoInicio = minutosLocais(inicio, fuso);
    const minutoFim = minutoInicio + duracaoMinutos;
    const passo = config.duracaoVisitaMinutos + config.intervaloMinutos;
    const faixa = faixasDoDia(ctx.horarios, data).find((h) => minutoInicio >= h.inicioMinutos && minutoFim <= h.fimMinutos);
    if (!faixa) return { status: 409, mensagem: "Horário fora do expediente de atendimento." };
    if (publico && ((minutoInicio - faixa.inicioMinutos) % passo !== 0 || inicio.getUTCSeconds() || inicio.getUTCMilliseconds())) return { status: 409, mensagem: "Horário indisponível. Escolha um dos horários oferecidos." };
  }
  if (cruza(ctx.bloqueios, inicio, fim)) return { status: 409, mensagem: "Este horário está bloqueado na agenda." };
  if (cruza(ctx.ocupados, inicio, fim, config.intervaloMinutos)) return { status: 409, mensagem: "Já existe uma visita marcada neste horário." };
  if (cruza(ctx.externos ?? [], inicio, fim, config.intervaloMinutos)) return { status: 409, mensagem: "Este horário está ocupado no Google Calendar da imobiliária." };
  return null;
}

// Lista os horários livres de cada dia, no fuso da imobiliária.
export function calcularHorariosLivres(ctx, datas) {
  const { config } = ctx;
  const duracao = config.duracaoVisitaMinutos;
  const passo = duracao + config.intervaloMinutos;
  return datas.map((data) => {
    const horarios = [];
    for (const faixa of faixasDoDia(ctx.horarios, data)) {
      for (let minuto = faixa.inicioMinutos; minuto + duracao <= faixa.fimMinutos; minuto += passo) {
        const inicio = localParaUtc(data, minuto, config.fusoHorario);
        if (!inicio || avaliarHorario(ctx, inicio, duracao, { publico: true })) continue;
        horarios.push({ inicio, fim: new Date(inicio.getTime() + duracao * MINUTO), hora: minutosParaHora(minuto) });
      }
    }
    return { data, horarios };
  });
}
