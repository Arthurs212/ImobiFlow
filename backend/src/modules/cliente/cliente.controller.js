import * as service from "./cliente.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const criar = asyncHandler(async (req, res) => res.status(201).json({ cliente: await service.criarCliente(req.body, req.imobiliaria.id) }));
export const listar = asyncHandler(async (req, res) => res.json(await service.listarClientes(req.imobiliaria.id, req.query)));
export const buscarPorId = asyncHandler(async (req, res) => res.json({ cliente: await service.buscarClientePorId(req.params.id, req.imobiliaria.id) }));
export const atualizar = asyncHandler(async (req, res) => res.json({ cliente: await service.atualizarCliente(req.params.id, req.body, req.imobiliaria.id) }));
export const excluir = asyncHandler(async (req, res) => { await service.excluirCliente(req.params.id, req.imobiliaria.id); res.status(204).end(); });
