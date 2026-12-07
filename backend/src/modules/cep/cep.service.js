import prisma from "../../config/prisma.js";
import { AppError, invalid, notFound } from "../../utils/errors.js";

// Endereço da API de CEP. Padrão: ViaCEP (gratuita). Nos testes aponta para um servidor falso local.
const apiUrl = () => (process.env.CEP_API_URL || "https://viacep.com.br/ws").replace(/\/$/, "");

export function normalizarCep(value) {
  const cep = String(value ?? "").replace(/\D/g, "");
  if (cep.length !== 8) throw invalid("CEP inválido. Informe 8 números.");
  return cep;
}

// Consulta o CEP na API externa e devolve o endereço em formato simples.
export async function consultarCep(value) {
  const cep = normalizarCep(value);
  let dados;
  try {
    const resposta = await fetch(`${apiUrl()}/${cep}/json/`, { signal: AbortSignal.timeout(5000) });
    if (resposta.status === 400) throw invalid("CEP inválido.");
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    dados = await resposta.json();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Serviço de CEP indisponível no momento. Tente novamente.", 503);
  }
  if (!dados || dados.erro) throw notFound("CEP não encontrado.");
  const estado = String(dados.uf || "").toUpperCase();
  const cidade = String(dados.localidade || "").trim();
  if (!/^[A-Z]{2}$/.test(estado) || !cidade) throw notFound("CEP não encontrado.");
  return { cep, logradouro: String(dados.logradouro || "").trim() || null, complemento: String(dados.complemento || "").trim() || null, bairro: String(dados.bairro || "").trim() || null, cidade, estado };
}

// Procura um registro; se não existir, cria. Se outro pedido criar ao mesmo tempo (P2002), busca de novo.
async function buscarOuCriar(model, where, data) {
  const existente = await model.findFirst({ where });
  if (existente) return existente;
  try { return await model.create({ data }); }
  catch (error) { if (error?.code === "P2002") return model.findFirst({ where }); throw error; }
}

// Consulta o CEP e garante que a cidade e o bairro existam no cadastro global.
export async function resolverCep(value) {
  const endereco = await consultarCep(value);
  const cidade = await buscarOuCriar(prisma.cidade, { nome: endereco.cidade, estado: endereco.estado }, { nome: endereco.cidade, estado: endereco.estado });
  const bairro = endereco.bairro ? await buscarOuCriar(prisma.bairro, { cidadeId: cidade.id, nome: endereco.bairro }, { cidadeId: cidade.id, nome: endereco.bairro }) : null;
  return {
    cep: endereco.cep,
    logradouro: endereco.logradouro,
    complemento: endereco.complemento,
    cidade: { id: cidade.id, nome: cidade.nome, estado: cidade.estado },
    bairro: bairro ? { id: bairro.id, nome: bairro.nome } : null
  };
}
