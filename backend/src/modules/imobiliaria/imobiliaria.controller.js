import { criarImobiliaria, atualizarSlug } from "./imobiliaria.service.js";
import { asyncHandler } from "../../utils/errors.js";

export const cadastrar = asyncHandler(async (req, res) => {
  const item = await criarImobiliaria(req.body);
  res.status(201).json({ mensagem: "Imobiliária cadastrada com sucesso.", imobiliaria: { id: item.id, nome: item.nome, cnpj: item.cnpj, email: item.email, telefone: item.telefone, slug: item.slug } });
});

export const atualizarIdentificador = asyncHandler(async (req, res) => {
  res.json({ imobiliaria: await atualizarSlug(req.imobiliaria.id, req.body?.slug) });
});
