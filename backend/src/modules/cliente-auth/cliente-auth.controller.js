import * as service from "./cliente-auth.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const login = asyncHandler(async (req, res) => res.json(await service.loginCliente(req.body?.imobiliariaSlug, req.body?.email, req.body?.senha)));
export const ativar = asyncHandler(async (req, res) => res.status(201).json({ conta: await service.ativarConta(req.body?.clienteId, req.body?.senha, req.imobiliaria.id) }));
export const meusContratos = asyncHandler(async (req, res) => res.json({ contratos: await service.listarContratosCliente(req.cliente) }));
