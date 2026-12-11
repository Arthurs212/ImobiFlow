// Conversões de data/hora por fuso horário (IANA), sem bibliotecas externas.
// No banco tudo fica em UTC; a agenda de cada imobiliária usa o próprio fuso.

const formatadores = new Map();

function formatador(fuso) {
  if (!formatadores.has(fuso)) {
    formatadores.set(fuso, new Intl.DateTimeFormat("en-US", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short" }));
  }
  return formatadores.get(fuso);
}

export function fusoValido(fuso) {
  if (typeof fuso !== "string" || !fuso || fuso.length > 64) return false;
  try { formatador(fuso); return true; } catch { return false; }
}

export function partesLocais(date, fuso) {
  const partes = Object.fromEntries(formatador(fuso).formatToParts(date).map((p) => [p.type, p.value]));
  return { ano: Number(partes.year), mes: Number(partes.month), dia: Number(partes.day), hora: Number(partes.hour), minuto: Number(partes.minute), segundo: Number(partes.second) };
}

// Diferença (ms) entre o horário local do fuso e o UTC naquele instante.
function deslocamento(ms, fuso) {
  const segundos = Math.floor(ms / 1000) * 1000;
  const p = partesLocais(new Date(segundos), fuso);
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - segundos;
}

const pad = (n) => String(n).padStart(2, "0");

export function dataValida(texto) {
  if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(`${texto}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

// "2026-12-10" + 540 minutos (09:00) no fuso → instante UTC. Devolve null para horário inexistente (horário de verão).
export function localParaUtc(data, minutos, fuso) {
  const [ano, mes, dia] = data.split("-").map(Number);
  const palpite = Date.UTC(ano, mes - 1, dia, 0, minutos);
  let ms = palpite - deslocamento(palpite, fuso);
  ms = palpite - deslocamento(ms, fuso);
  const resultado = new Date(ms);
  const p = partesLocais(resultado, fuso);
  const esperado = new Date(palpite);
  if (p.ano !== esperado.getUTCFullYear() || p.mes !== esperado.getUTCMonth() + 1 || p.dia !== esperado.getUTCDate() || p.hora * 60 + p.minuto !== esperado.getUTCHours() * 60 + esperado.getUTCMinutes()) return null;
  return resultado;
}

export function dataLocal(date, fuso) {
  const p = partesLocais(date, fuso);
  return `${p.ano}-${pad(p.mes)}-${pad(p.dia)}`;
}

export function minutosLocais(date, fuso) {
  const p = partesLocais(date, fuso);
  return p.hora * 60 + p.minuto;
}

export const diaDaSemana = (data) => new Date(`${data}T00:00:00.000Z`).getUTCDay();

export function somarDias(data, dias) {
  const d = new Date(`${data}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const diasEntre = (de, ate) => Math.round((new Date(`${ate}T00:00:00Z`) - new Date(`${de}T00:00:00Z`)) / 86_400_000);

export const minutosParaHora = (minutos) => `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`;

export function horaParaMinutos(texto) {
  const m = typeof texto === "string" && texto.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return texto === "24:00" ? 1440 : null;
}

// Ex.: "10/12/2026 às 09:00"
export function formatarDataHora(date, fuso) {
  const p = partesLocais(date, fuso);
  return `${pad(p.dia)}/${pad(p.mes)}/${p.ano} às ${pad(p.hora)}:${pad(p.minuto)}`;
}
