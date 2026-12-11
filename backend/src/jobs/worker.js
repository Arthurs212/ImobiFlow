import { processarTarefas, quandoEnfileirar } from "./tarefas.js";
import { enviarNotificacao, gerarLembretes } from "../modules/notificacao/notificacao.service.js";
import { sincronizarAgendamento } from "../modules/integracao-google/integracao-google.service.js";

// Worker em processo: roda junto com a API (server.js), sem Redis nem fila externa.
// Pode haver mais de uma instância: cada tarefa é reservada no banco antes de rodar.
const handlers = { GOOGLE_SYNC: sincronizarAgendamento, ENVIAR_NOTIFICACAO: enviarNotificacao };

let timer = null;
let rodando = false;
let pedirDeNovo = false;
let ultimoLembrete = 0;

async function ciclo() {
  if (rodando) { pedirDeNovo = true; return; }
  rodando = true;
  try {
    do {
      pedirDeNovo = false;
      await processarTarefas(handlers);
      const intervaloLembretes = Number(process.env.WORKER_LEMBRETES_INTERVALO_MS) || 60_000;
      if (Date.now() - ultimoLembrete >= intervaloLembretes) { ultimoLembrete = Date.now(); await gerarLembretes(); }
    } while (pedirDeNovo);
  } catch (error) {
    console.error(new Date().toISOString(), "[worker] erro no ciclo:", error?.message);
  } finally {
    rodando = false;
  }
}

export function iniciarWorker() {
  if (process.env.WORKER_ATIVO === "false" || timer) return;
  const intervalo = Math.max(200, Number(process.env.WORKER_INTERVALO_MS) || 10_000);
  timer = setInterval(ciclo, intervalo);
  timer.unref();
  // Uma tarefa nova acorda o worker na hora, sem esperar o próximo ciclo.
  quandoEnfileirar(() => setTimeout(ciclo, 150).unref());
  setTimeout(ciclo, 1000).unref();
  console.log(`Worker de segundo plano ativo (a cada ${intervalo} ms).`);
}

export function pararWorker() {
  if (timer) clearInterval(timer);
  timer = null;
}
