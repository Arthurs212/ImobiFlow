// Envio de mensagens externas. Nenhum provedor real vem ligado: escolha em EMAIL_PROVIDER.
//   desativado (padrão) → a mensagem fica registrada como IGNORADA, sem erro.
//   log                 → escreve no console do servidor (útil em desenvolvimento), sem o endereço completo.
// Para ligar um provedor real (SMTP, Resend, SendGrid...), acrescente um caso em enviarEmail.

const mascarar = (email) => String(email || "").replace(/^(.).*(@.*)$/, "$1***$2");

export async function enviarEmail({ para, assunto, texto }) {
  const provedor = String(process.env.EMAIL_PROVIDER || "desativado").toLowerCase();
  if (provedor === "desativado") return { status: "IGNORADA", motivo: "Envio de e-mail não configurado (EMAIL_PROVIDER)." };
  if (provedor === "log") {
    console.log(new Date().toISOString(), "[email]", `para=${mascarar(para)}`, `assunto="${assunto}"`, `${texto.length} caracteres`);
    return { status: "ENVIADA" };
  }
  throw Object.assign(new Error(`EMAIL_PROVIDER desconhecido: ${provedor}`), { permanente: true });
}

// WhatsApp só por integração oficial (WhatsApp Business Platform). Ainda não configurado.
export async function enviarWhatsApp() {
  return { status: "IGNORADA", motivo: "Integração oficial com WhatsApp ainda não configurada." };
}
