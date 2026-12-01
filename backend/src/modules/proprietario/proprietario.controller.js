import * as service from "./proprietario.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const criar = asyncHandler(async (req, res) => res.status(201).json({ proprietario: await service.criarProprietario(req.body, req.imobiliaria.id) }));
export const listar = asyncHandler(async (req, res) => res.json(await service.listarProprietarios(req.imobiliaria.id, req.query)));
export const buscarPorId = asyncHandler(async (req, res) => res.json({ proprietario: await service.buscarProprietario(req.params.id, req.imobiliaria.id) }));
export const atualizar = asyncHandler(async (req, res) => res.json({ proprietario: await service.atualizarProprietario(req.params.id, req.body, req.imobiliaria.id) }));
export const excluir = asyncHandler(async (req, res) => { await service.excluirProprietario(req.params.id, req.imobiliaria.id); res.status(204).end(); });
