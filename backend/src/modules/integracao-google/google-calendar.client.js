// Cliente mínimo das APIs oficiais do Google (OAuth 2.0 + Calendar v3), usando fetch nativo.
// As URLs podem ser trocadas por variáveis de ambiente (os testes usam um servidor falso local).

export const ESCOPOS = ["openid", "email", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.freebusy"];

const urls = () => ({
  autorizacao: process.env.GOOGLE_OAUTH_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth",
  token: process.env.GOOGLE_OAUTH_TOKEN_URL || "https://oauth2.googleapis.com/token",
  revogar: process.env.GOOGLE_OAUTH_REVOKE_URL || "https://oauth2.googleapis.com/revoke",
  calendar: (process.env.GOOGLE_CALENDAR_API_URL || "https://www.googleapis.com/calendar/v3").replace(/\/$/, "")
});

export const googleConfigurado = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);

export class GoogleApiError extends Error {
  constructor(message, { status = 0, temporario = false, revogado = false, codigo } = {}) {
    super(message);
    this.status = status;
    this.temporario = temporario; // vale tentar de novo depois (rede, 429, 5xx)
    this.revogado = revogado;     // acesso revogado: só reconectando
    this.permanente = !temporario;
    this.codigo = codigo;
  }
}

async function chamar(url, opcoes, contexto) {
  let resposta;
  try {
    resposta = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(Number(process.env.GOOGLE_TIMEOUT_MS) || 8000) });
  } catch (error) {
    throw new GoogleApiError(`${contexto}: falha de rede (${error.name})`, { temporario: true });
  }
  const texto = await resposta.text();
  let corpo = null;
  try { corpo = texto ? JSON.parse(texto) : null; } catch { corpo = null; }
  if (resposta.ok) return corpo;
  const motivo = corpo?.error?.errors?.[0]?.reason || corpo?.error?.status || corpo?.error;
  const codigo = typeof motivo === "string" ? motivo : undefined;
  const limite = resposta.status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(codigo || "");
  throw new GoogleApiError(`${contexto}: HTTP ${resposta.status}${codigo ? ` (${codigo})` : ""}`, {
    status: resposta.status,
    codigo,
    temporario: resposta.status === 429 || resposta.status >= 500 || limite,
    revogado: codigo === "invalid_grant"
  });
}

export function urlAutorizacao(state) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: ESCOPOS.join(" "),
    access_type: "offline", // devolve refresh token
    prompt: "consent",
    include_granted_scopes: "true",
    state
  });
  return `${urls().autorizacao}?${params}`;
}

const formulario = (dados) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(dados).toString() });

export function trocarCodigo(code) {
  return chamar(urls().token, formulario({ grant_type: "authorization_code", code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: process.env.GOOGLE_REDIRECT_URI }), "Troca do código OAuth");
}

export function renovarToken(refreshToken) {
  return chamar(urls().token, formulario({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET }), "Renovação do token");
}

export async function revogarToken(token) {
  try { await chamar(urls().revogar, formulario({ token }), "Revogação"); } catch { /* melhor esforço */ }
}

// E-mail da conta, lido do id_token devolvido pelo próprio endpoint de token do Google (canal TLS direto).
export function emailDoIdToken(idToken) {
  try { return JSON.parse(Buffer.from(String(idToken).split(".")[1], "base64url").toString("utf8")).email || null; } catch { return null; }
}

export function calendar(accessToken, metodo, caminho, { query, corpo } = {}) {
  const qs = query ? `?${new URLSearchParams(query)}` : "";
  return chamar(`${urls().calendar}${caminho}${qs}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${accessToken}`, ...(corpo ? { "Content-Type": "application/json" } : {}) },
    ...(corpo ? { body: JSON.stringify(corpo) } : {})
  }, `Google Calendar ${metodo}`);
}
