import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import prisma from "../../config/prisma.js";

export async function loginImobiliaria(email, senha) {
  const imobiliaria = await prisma.imobiliaria.findUnique({
    where: {
      email
    }
  });

  if (!imobiliaria) {
    throw new Error("E-mail ou senha inválidos.");
  }

  const senhaValida = await bcrypt.compare(
    senha,
    imobiliaria.senha
  );

  if (!senhaValida) {
    throw new Error("E-mail ou senha inválidos.");
  }

  const token = jwt.sign(
    {
      id: imobiliaria.id,
      email: imobiliaria.email
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "1d"
    }
  );

  return {
    token,
    imobiliaria: {
      id: imobiliaria.id,
      nome: imobiliaria.nome,
      email: imobiliaria.email
    }
  };
}