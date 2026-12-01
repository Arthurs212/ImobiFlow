import * as service from "./imovel.service.js";
import { asyncHandler } from "../../utils/errors.js";

export const criar = asyncHandler(async (req, res) => res.status(201).json({ imovel: await service.criarImovel(req.body, req.imobiliaria.id) }));
export const listar = asyncHandler(async (req, res) => res.json(await service.listarImoveis(req.imobiliaria.id, req.query)));
export const buscarPorId = asyncHandler(async (req, res) => res.json({ imovel: await service.buscarImovelPorId(req.params.id, req.imobiliaria.id) }));
export const atualizar = asyncHandler(async (req, res) => res.json({ imovel: await service.atualizarImovel(req.params.id, req.body, req.imobiliaria.id) }));
export const excluir = asyncHandler(async (req, res) => { await service.excluirImovel(req.params.id, req.imobiliaria.id); res.status(204).end(); });
