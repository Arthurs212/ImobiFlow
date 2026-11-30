import { criarImobiliaria } from "./imobiliaria.service.js";

export async function cadastrar(req, res) {
  try {
    const imobiliaria = await criarImobiliaria(req.body);

    res.status(201).json({
      mensagem: "Imobiliária cadastrada com sucesso!",
      imobiliaria: {
        id: imobiliaria.id,
        nome: imobiliaria.nome,
        cnpj: imobiliaria.cnpj,
        email: imobiliaria.email,
        telefone: imobiliaria.telefone
      }
    });
  } catch (error) {
    console.error(error);

    res.status(400).json({
      mensagem: error.message
    });
  }
}