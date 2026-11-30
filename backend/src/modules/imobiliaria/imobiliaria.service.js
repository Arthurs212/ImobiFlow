import bcrypt from "bcrypt";
import prisma from "../../config/prisma.js";

export async function criarImobiliaria(dados) {
  const { nome, cnpj, email, senha, telefone } = dados;

  const imobiliariaExistente = await prisma.imobiliaria.findFirst({
    where: {
      OR: [
        { email },
        { cnpj }
      ]
    }
  });

  if (imobiliariaExistente) {
    throw new Error("E-mail ou CNPJ já cadastrado.");
  }

   const senhaCriptografada = await bcrypt.hash(senha, 10);

  const imobiliaria = await prisma.imobiliaria.create({
    data: {
      nome,
      cnpj,
      email,
      senha: senhaCriptografada,
      telefone
    }
  });

  return imobiliaria;
}