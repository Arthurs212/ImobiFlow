import { criarCliente, 
    listarClientes,
     buscarClientePorId,
    atualizarCliente,
    excluirCliente
} from "./cliente.service.js";

export async function criar(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const cliente = await criarCliente(
      req.body,
      imobiliariaId
    );

    return res.status(201).json({
      mensagem: "Cliente cadastrado com sucesso!",
      cliente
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

    const clientes = await listarClientes(imobiliariaId);

    return res.status(200).json({
      clientes
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      mensagem: "Erro ao buscar clientes."
    });
  }
}
export async function buscarPorId(req, res) {
  try {
    const imobiliariaId = req.imobiliaria.id;

    const cliente = await buscarClientePorId(
      req.params.id,
      imobiliariaId
    );

    return res.status(200).json({
      cliente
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

    const cliente = await atualizarCliente(
      req.params.id,
      req.body,
      imobiliariaId
    );

    return res.status(200).json({
      mensagem: "Cliente atualizado com sucesso!",
      cliente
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

    await excluirCliente(
      req.params.id,
      imobiliariaId
    );

    return res.status(200).json({
      mensagem: "Cliente excluído com sucesso!"
    });

  } catch (error) {
    console.error(error);

    return res.status(404).json({
      mensagem: error.message
    });
  }
}