import prisma from "../../config/prisma.js";

export async function criarContrato(dados, imobiliariaId) {
  const {
    clienteId,
    imovelId,
    tipo,
    dataInicio,
    dataFim,
    valorTotal,
    quantidadeParcelas,
    diaVencimento,
    pdfContrato
  } = dados;

  // Verifica se o cliente pertence à imobiliária
  const cliente = await prisma.cliente.findFirst({
    where: {
      id: Number(clienteId),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }

  // Verifica se o imóvel pertence à imobiliária
  const imovel = await prisma.imovel.findFirst({
    where: {
      id: Number(imovelId),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!imovel) {
    throw new Error("Imóvel não encontrado.");
  }

  const contrato = await prisma.contrato.create({
    data: {
      imobiliariaId,
      clienteId: Number(clienteId),
      imovelId: Number(imovelId),
      tipo,
      dataInicio: new Date(dataInicio),
      dataFim: dataFim ? new Date(dataFim) : null,
      valorTotal,
      quantidadeParcelas: Number(quantidadeParcelas),
      diaVencimento: Number(diaVencimento),
      pdfContrato
    }
  });

  return contrato;
}
export async function listarContratos(imobiliariaId) {
  const contratos = await prisma.contrato.findMany({
    where: {
      imobiliariaId,
      deletedAt: null
    },
    include: {
      cliente: true,
      imovel: true
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return contratos;
}

export async function buscarContratoPorId(id, imobiliariaId) {
  const contrato = await prisma.contrato.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    },
    include: {
      cliente: true,
      imovel: true,
      parcelas: true
    }
  });

  if (!contrato) {
    throw new Error("Contrato não encontrado.");
  }

  return contrato;
}

export async function atualizarContrato(id, dados, imobiliariaId) {
  const contrato = await prisma.contrato.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!contrato) {
    throw new Error("Contrato não encontrado.");
  }

  const cliente = await prisma.cliente.findFirst({
    where: {
      id: Number(dados.clienteId),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }

  const imovel = await prisma.imovel.findFirst({
    where: {
      id: Number(dados.imovelId),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!imovel) {
    throw new Error("Imóvel não encontrado.");
  }

  const contratoAtualizado = await prisma.contrato.update({
    where: {
      id: Number(id)
    },
    data: {
      clienteId: Number(dados.clienteId),
      imovelId: Number(dados.imovelId),
      tipo: dados.tipo,
      dataInicio: new Date(dados.dataInicio),
      dataFim: dados.dataFim
        ? new Date(dados.dataFim)
        : null,
      valorTotal: dados.valorTotal,
      quantidadeParcelas: Number(dados.quantidadeParcelas),
      diaVencimento: Number(dados.diaVencimento),
      pdfContrato: dados.pdfContrato
    }
  });

  return contratoAtualizado;
}

export async function excluirContrato(id, imobiliariaId) {
  const contrato = await prisma.contrato.findFirst({
    where: {
      id: Number(id),
      imobiliariaId,
      deletedAt: null
    }
  });

  if (!contrato) {
    throw new Error("Contrato não encontrado.");
  }

  const contratoExcluido = await prisma.contrato.update({
    where: {
      id: Number(id)
    },
    data: {
      deletedAt: new Date()
    }
  });

  return contratoExcluido;
}