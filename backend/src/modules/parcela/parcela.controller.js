import * as service from "./parcela.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const listar = asyncHandler(async (req, res) => res.json(await service.listarParcelas(req.imobiliaria.id, req.query)));
export const buscar = asyncHandler(async (req, res) => res.json({ parcela: await service.buscarParcela(req.params.id, req.imobiliaria.id) }));
