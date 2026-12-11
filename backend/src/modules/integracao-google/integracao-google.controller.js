import { asyncHandler } from "../../utils/errors.js";
import * as service from "./integracao-google.service.js";

export const conectar = asyncHandler(async (req, res) => res.json(service.iniciarConexao(req.imobiliaria.id)));
export const status = asyncHandler(async (req, res) => res.json({ integracao: await service.statusIntegracao(req.imobiliaria.id) }));
export const sincronizar = asyncHandler(async (req, res) => res.status(202).json(await service.sincronizarTudo(req.imobiliaria.id)));
export const desconectar = asyncHandler(async (req, res) => res.json({ integracao: await service.desconectar(req.imobiliaria.id) }));

// O Google redireciona o navegador para cá. Se GOOGLE_OAUTH_RETORNO_URL existir, volta para o frontend.
export const callback = async (req, res) => {
  const retorno = process.env.GOOGLE_OAUTH_RETORNO_URL;
  const responder = (ok, mensagem, status) => {
    if (retorno) {
      const url = new URL(retorno);
      url.searchParams.set("google", ok ? "conectado" : "erro");
      if (!ok) url.searchParams.set("motivo", mensagem);
      return res.redirect(302, url.toString());
    }
    return res.status(status).json({ mensagem });
  };
  if (req.query.error) return responder(false, "Acesso não autorizado na conta Google.", 400);
  try {
    await service.concluirConexao(req.query.code, req.query.state);
    return responder(true, "Google Calendar conectado.", 200);
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500;
    if (status >= 500 && !error?.expose) console.error(new Date().toISOString(), "[google] erro no retorno OAuth:", error?.message);
    return responder(false, error?.expose ? error.message : "Erro ao conectar com o Google.", status);
  }
};
