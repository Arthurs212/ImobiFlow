import { 
    criarContrato,
    listarContratos,
    buscarContratoPorId,
    atualizarContrato,
    excluirContrato
 } from "./contrato.service.js";

export async function criar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const contrato = await criarContrato(
      req.body,
      imobiliariaId
    );

    return res.status(201).json({
      mensagem: "Contrato criado com sucesso!",
      contrato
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

    const contratos = await listarContratos(imobiliariaId);

    return res.status(200).json({
      contratos
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      mensagem: "Erro ao buscar contratos."
    });
  }
}

export async function buscarPorId(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const contrato = await buscarContratoPorId(
      req.params.id,
      imobiliariaId
    );

    return res.status(200).json({
      contrato
    });

  } catch (error) {
    console.error(error);

    return res.status(404).json({
      mensagem: error.message
    });
  }
}

export async function atualizar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const contrato = await atualizarContrato(
      req.params.id,
      req.body,
      imobiliariaId
    );

    return res.status(200).json({
      mensagem: "Contrato atualizado com sucesso!",
      contrato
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

    await excluirContrato(
      req.params.id,
      imobiliariaId
    );

    return res.status(200).json({
      mensagem: "Contrato excluído com sucesso!"
    });

  } catch (error) {
    console.error(error);

    return res.status(404).json({
      mensagem: error.message
    });
  }
}