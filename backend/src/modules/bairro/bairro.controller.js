import * as service from "./bairro.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const listar = asyncHandler(async (req, res) => res.json(await service.listar(req.query)));
export const buscar = asyncHandler(async (req, res) => res.json({ bairro: await service.buscar(req.params.id) }));
export const criar = asyncHandler(async (req, res) => res.status(201).json({ bairro: await service.criar(req.body) }));
export const atualizar = asyncHandler(async (req, res) => res.json({ bairro: await service.atualizar(req.params.id, req.body) }));
export const excluir = asyncHandler(async (req, res) => { await service.excluir(req.params.id); res.status(204).end(); });
