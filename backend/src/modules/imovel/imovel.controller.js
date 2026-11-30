import { criarImovel, listarImoveis, buscarImovelPorId, atualizarImovel, excluirImovel } from "./imovel.service.js";

export async function criar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const imovel = await criarImovel(
      req.body,
      imobiliariaId
    );

    return res.status(201).json({
      mensagem: "Imóvel cadastrado com sucesso!",
      imovel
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
    const imoveis = await listarImoveis(imobiliariaId);

    return res.status(200).json({ imoveis });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      mensagem: "Erro ao buscar imóveis."
    });
  }

}

export async function buscarPorId(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const imovel = await buscarImovelPorId(
      req.params.id,
      imobiliariaId
    );

    return res.status(200).json({
      imovel
    });

  } catch (error) {va
    console.error(error);

    return res.status(404).json({
      mensagem: error.message
    });
  }
}

export async function atualizar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const imovel = await atualizarImovel(
      req.params.id,
      req.body,
      imobiliariaId
    );

    return res.status(200).json({
      mensagem: "Imóvel atualizado com sucesso!",
      imovel
    });

  } catch (error) {
    console.error(error);

    return res.status(400).json({
      mensagem: error.message
    });
  }
}

export async function excluir(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    await excluirImovel(
      req.params.id,
      imobiliariaId
    );

    return res.status(200).json({
      mensagem: "Imóvel excluído com sucesso!"
    });

  } catch (error) {
    console.error(error);

    return res.status(404).json({
      mensagem: error.message
    });
  }
}