import * as service from "./cidade.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const listar = asyncHandler(async (req, res) => res.json(await service.listar(req.query)));
export const buscar = asyncHandler(async (req, res) => res.json({ cidade: await service.buscar(req.params.id) }));
export const criar = asyncHandler(async (req, res) => res.status(201).json({ cidade: await service.criar(req.body) }));
export const atualizar = asyncHandler(async (req, res) => res.json({ cidade: await service.atualizar(req.params.id, req.body) }));
export const excluir = asyncHandler(async (req, res) => { await service.excluir(req.params.id); res.status(204).end(); });
