import prisma from "../../config/prisma.js";

export async function criarProprietario(dados, imobiliariaId) {
  const {
    nome,
    cpfCnpj,
    telefone,
    email
  } = dados;

  const proprietarioExistente = await prisma.proprietario.findFirst({
    where: {
      imobiliariaId,
      cpfCnpj,
      deletedAt: null
    }
  });

  if (proprietarioExistente) {
    throw new Error("Proprietário já cadastrado.");
  }

  const proprietario = await prisma.proprietario.create({
    data: {
      imobiliariaId,
      nome,
      cpfCnpj,
      telefone,
      email
    }
  });

  return proprietario;
}

export async function listarProprietarios(imobiliariaId) {
  return prisma.proprietario.findMany({
    where: {
      imobiliariaId,
      deletedAt: null
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}
