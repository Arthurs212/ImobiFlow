import * as service from "./pagamento.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const criar = asyncHandler(async (req, res) => res.status(201).json({ pagamento: await service.registrarPagamento(req.body, req.imobiliaria.id) }));
export const listar = asyncHandler(async (req, res) => res.json(await service.listarPagamentos(req.imobiliaria.id, req.query)));
export const estornar = asyncHandler(async (req, res) => res.json({ pagamento: await service.estornarPagamento(req.params.id, req.imobiliaria.id) }));
