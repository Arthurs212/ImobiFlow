import prisma from "../../config/prisma.js";

export async function criarImovel(dados, imobiliariaId) {
  const {
    proprietarioId,
    titulo,
    descricao,
    tipo,
    finalidade,
    valorVenda,
    valorAluguel,
    endereco,
    fotos,
    documentos
  } = dados;

  const proprietario = await prisma.proprietario.findUnique({
    where: { id: Number(proprietarioId) }
  });

  if (!proprietario) {
    throw new Error("Proprietário não encontrado.");
  }

  return prisma.imovel.create({
    data: {
      imobiliariaId,
      proprietarioId: Number(proprietarioId),
      titulo,
      descricao,
      tipo,
      finalidade,
      valorVenda,
      valorAluguel,
      endereco,
      fotos,
      documentos
    }
  });
}

export async function listarImoveis(imobiliariaId) {
  return prisma.imovel.findMany({
    where: {
      imobiliariaId,
      deletedAt: null
    },
    include: {
      proprietario: true
    },
    orderBy: {
      createdAt: "desc"
    }
  });

}

export async function buscarImovelPorId(id, imobiliariaId) {
  const imovel = await prisma.imovel.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    },
    include: {
      proprietario: true
    }
  });

  if (!imovel) {
    throw new Error("Imóvel não encontrado.");
  }



  return imovel;
}
export async function atualizarImovel(id, dados, imobiliariaId) {
  const imovel = await prisma.imovel.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!imovel) {
    throw new Error("Imóvel não encontrado.");
  }

  const proprietario = await prisma.proprietario.findUnique({
    where: {
      id: Number(dados.proprietarioId)
    }
  });

  if (!proprietario) {
    throw new Error("Proprietário não encontrado.");
  }

  const imovelAtualizado = await prisma.imovel.update({
    where: {
      id: Number(id)
    },
    data: {
      proprietarioId: Number(dados.proprietarioId),
      titulo: dados.titulo,
      descricao: dados.descricao,
      tipo: dados.tipo,
      finalidade: dados.finalidade,
      valorVenda: dados.valorVenda,
      valorAluguel: dados.valorAluguel,
      endereco: dados.endereco,
      fotos: dados.fotos,
      documentos: dados.documentos
    }
  });

  return imovelAtualizado;
}

export async function excluirImovel(id, imobiliariaId) {
  const imovel = await prisma.imovel.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!imovel) {
    throw new Error("Imóvel não encontrado.");
  }

  const imovelExcluido = await prisma.imovel.update({
    where: {
      id: Number(id)
    },
    data: {
      deletedAt: new Date()
    }
  });

  return imovelExcluido;
}
