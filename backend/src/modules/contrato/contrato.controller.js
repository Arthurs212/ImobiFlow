import * as service from "./contrato.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const criar = asyncHandler(async (req, res) => res.status(201).json({ contrato: await service.criarContrato(req.body, req.imobiliaria.id) }));
export const listar = asyncHandler(async (req, res) => res.json(await service.listarContratos(req.imobiliaria.id, req.query)));
export const buscarPorId = asyncHandler(async (req, res) => res.json({ contrato: await service.buscarContratoPorId(req.params.id, req.imobiliaria.id) }));
export const atualizar = asyncHandler(async (req, res) => res.json({ contrato: await service.atualizarContrato(req.params.id, req.body, req.imobiliaria.id) }));
export const excluir = asyncHandler(async (req, res) => { await service.excluirContrato(req.params.id, req.imobiliaria.id); res.status(204).end(); });
export const cancelar = asyncHandler(async (req, res) => res.json({ contrato: await service.cancelarContrato(req.params.id, req.imobiliaria.id) }));
export const finalizar = asyncHandler(async (req, res) => res.json({ contrato: await service.finalizarContrato(req.params.id, req.imobiliaria.id) }));
