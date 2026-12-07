import bcrypt from "bcrypt";
import prisma from "../../config/prisma.js";
import { conflict, invalid, requiredString } from "../../utils/errors.js";
import { consultarCep } from "../cep/cep.service.js";

// Dados da imobiliária que podem ser devolvidos pela API (nunca a senha).
export const camposPublicos = { id: true, nome: true, cnpj: true, email: true, telefone: true, slug: true, cep: true, endereco: true, numero: true, complemento: true, bairro: true, cidade: true, estado: true };

const textoOpcional = (value, label) => {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > 191) throw invalid(`${label} deve ter até 191 caracteres.`);
  return value.trim() || null;
};

// Monta o endereço a partir do CEP: a API traz rua, bairro, cidade e estado; número e complemento vêm do usuário.
async function enderecoPorCep(dados) {
  const consulta = await consultarCep(dados.cep);
  const endereco = textoOpcional(dados.endereco, "Endereço") || consulta.logradouro;
  return { cep: consulta.cep, endereco, numero: textoOpcional(dados.numero, "Número"), complemento: textoOpcional(dados.complemento, "Complemento"), bairro: consulta.bairro, cidade: consulta.cidade, estado: consulta.estado };
}

const slugify = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function criarImobiliaria(dados = {}) {
  const nome = requiredString(dados.nome, "Nome");
  const cnpj = requiredString(dados.cnpj, "CNPJ").replace(/\D/g, "");
  const email = requiredString(dados.email, "E-mail").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid("E-mail inválido.");
  if (cnpj.length !== 14) throw invalid("CNPJ inválido.");
  if (typeof dados.senha !== "string" || dados.senha.length < 10) throw invalid("A senha deve ter no mínimo 10 caracteres.");
  const existing = await prisma.imobiliaria.findFirst({ where: { OR: [{ email }, { cnpj }] }, select: { id: true } });
  if (existing) throw conflict("E-mail ou CNPJ já cadastrado.");
  const slug = slugify(dados.slug || nome);
  if (slug) {
    const slugUsed = await prisma.imobiliaria.findUnique({ where: { slug }, select: { id: true } });
    if (slugUsed) throw conflict("Identificador público já utilizado.");
  }
  const endereco = dados.cep ? await enderecoPorCep(dados) : {};
  const senha = await bcrypt.hash(dados.senha, 12);
  return prisma.imobiliaria.create({ data: { nome, cnpj, email, senha, telefone: dados.telefone || null, slug: slug || null, ...endereco }, select: camposPublicos });
}

export async function atualizarSlug(imobiliariaId, value) {
  const slug = slugify(requiredString(value, "Identificador público", 100));
  if (!slug) throw invalid("Identificador público inválido.");
  const existing = await prisma.imobiliaria.findFirst({ where: { slug, id: { not: imobiliariaId }, deletedAt: null }, select: { id: true } });
  if (existing) throw conflict("Identificador público já utilizado.");
  return prisma.imobiliaria.update({ where: { id: imobiliariaId }, data: { slug }, select: { id: true, nome: true, slug: true } });
}

export async function buscarMinhaImobiliaria(imobiliariaId) {
  return prisma.imobiliaria.findUnique({ where: { id: imobiliariaId }, select: camposPublicos });
}

export async function atualizarEndereco(imobiliariaId, dados = {}) {
  if (!dados.cep) throw invalid("Informe o CEP.");
  return prisma.imobiliaria.update({ where: { id: imobiliariaId }, data: await enderecoPorCep(dados), select: camposPublicos });
}
