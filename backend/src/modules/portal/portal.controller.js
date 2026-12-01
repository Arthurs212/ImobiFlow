import * as service from "./portal.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const listarGeral = asyncHandler(async (req, res) => res.json(await service.buscarImoveisPublicos(null, req.query)));
export const opcoesGerais = asyncHandler(async (req, res) => res.json(await service.opcoesFiltros(null)));
export const detalheGeral = asyncHandler(async (req, res) => res.json({ imovel: await service.buscarImovelPublico(req.params.id, null) }));
export const listarImobiliaria = asyncHandler(async (req, res) => res.json(await service.buscarImoveisPublicos(req.params.slug, req.query)));
export const opcoesImobiliaria = asyncHandler(async (req, res) => res.json(await service.opcoesFiltros(req.params.slug)));
export const detalheImobiliaria = asyncHandler(async (req, res) => res.json({ imovel: await service.buscarImovelPublico(req.params.id, req.params.slug) }));
