import { criarImobiliaria, atualizarSlug, buscarMinhaImobiliaria, atualizarEndereco } from "./imobiliaria.service.js";
import { asyncHandler } from "../../utils/errors.js";

export const cadastrar = asyncHandler(async (req, res) => {
  res.status(201).json({ mensagem: "Imobiliária cadastrada com sucesso.", imobiliaria: await criarImobiliaria(req.body) });
});

export const atualizarIdentificador = asyncHandler(async (req, res) => {
  res.json({ imobiliaria: await atualizarSlug(req.imobiliaria.id, req.body?.slug) });
});

export const minhaImobiliaria = asyncHandler(async (req, res) => {
  res.json({ imobiliaria: await buscarMinhaImobiliaria(req.imobiliaria.id) });
});

export const alterarEndereco = asyncHandler(async (req, res) => {
  res.json({ imobiliaria: await atualizarEndereco(req.imobiliaria.id, req.body) });
});
