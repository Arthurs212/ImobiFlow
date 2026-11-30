import { criarProprietario, listarProprietarios } from "./proprietario.service.js";

export async function criar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const proprietario = await criarProprietario(
      req.body,
      imobiliariaId
    );

    return res.status(201).json({
      mensagem: "Proprietário cadastrado com sucesso!",
      proprietario
    });

  } catch (error) {
    console.error(error);

    return res.status(400).json({
      mensagem: error.message
    });
  }
}

export async function listar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const proprietarios = await listarProprietarios(imobiliariaId);

    return res.status(200).json({
      proprietarios
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      mensagem: "Erro ao buscar imóveis."
    });
  }
}
