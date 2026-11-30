import prisma from "../../config/prisma.js";

export async function criarCliente(dados, imobiliariaId) {
  const {
    nome,
    cpf,
    telefone,
    email
  } = dados;

  const clienteExistente = await prisma.cliente.findFirst({
    where: {
      imobiliariaId,
      cpf,
      deletedAt: null
    }
  });

  if (clienteExistente) {
    throw new Error("Cliente já cadastrado.");
  }

  const cliente = await prisma.cliente.create({
    data: {
      imobiliariaId,
      nome,
      cpf,
      telefone,
      email
    }
  });

  return cliente;
}

export async function listarClientes(imobiliariaId) {
  const clientes = await prisma.cliente.findMany({
    where: {
      imobiliariaId,
      deletedAt: null
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return clientes;
}
export async function buscarClientePorId(id, imobiliariaId) {
  const cliente = await prisma.cliente.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }

  return cliente;
}

export async function atualizarCliente(id, dados, imobiliariaId) {
  const cliente = await prisma.cliente.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }

  const clienteAtualizado = await prisma.cliente.update({
    where: {
      id: Number(id)
    },
    data: {
      nome: dados.nome,
      cpf: dados.cpf,
      telefone: dados.telefone,
      email: dados.email
    }
  });

  return clienteAtualizado;
}

export async function excluirCliente(id, imobiliariaId) {
  const cliente = await prisma.cliente.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }

  await prisma.cliente.update({
    where: {
      id: Number(id)
    },
    data: {
      deletedAt: new Date()
    }
  });
}