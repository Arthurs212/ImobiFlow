import { asyncHandler } from "../../utils/errors.js";
import * as configuracao from "./configuracao.service.js";
import * as bloqueios from "./bloqueio.service.js";
import * as notificacoes from "../notificacao/notificacao.service.js";

export const buscarConfiguracao = asyncHandler(async (req, res) => res.json({ configuracao: await configuracao.buscarConfiguracao(req.imobiliaria.id) }));
export const atualizarConfiguracao = asyncHandler(async (req, res) => res.json({ configuracao: await configuracao.atualizarConfiguracao(req.imobiliaria.id, req.body) }));

export const listarBloqueios = asyncHandler(async (req, res) => res.json({ bloqueios: await bloqueios.listarBloqueios(req.imobiliaria.id, req.query) }));
export const criarBloqueio = asyncHandler(async (req, res) => res.status(201).json({ bloqueio: await bloqueios.criarBloqueio(req.body, req.imobiliaria.id) }));
export const atualizarBloqueio = asyncHandler(async (req, res) => res.json({ bloqueio: await bloqueios.atualizarBloqueio(req.params.id, req.body, req.imobiliaria.id) }));
export const excluirBloqueio = asyncHandler(async (req, res) => { await bloqueios.excluirBloqueio(req.params.id, req.imobiliaria.id); res.status(204).end(); });

export const listarNotificacoes = asyncHandler(async (req, res) => res.json(await notificacoes.listarNotificacoesInternas(req.imobiliaria.id, req.query)));
export const marcarNotificacaoLida = asyncHandler(async (req, res) => res.json({ notificacao: await notificacoes.marcarComoLida(req.params.id, req.imobiliaria.id) }));
