import { invalid } from "../../utils/errors.js";

const ISO_COM_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

// Data e hora com fuso explícito (ex.: 2026-12-10T09:00:00-03:00 ou ...Z), para não haver ambiguidade.
export function lerDataHora(valor, campo = "dataInicio") {
  if (typeof valor !== "string" || !ISO_COM_FUSO.test(valor)) throw invalid(`${campo} deve estar no formato ISO com fuso, ex.: 2026-12-10T09:00:00-03:00.`);
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) throw invalid(`${campo} inválida.`);
  return data;
}

export function textoOpcional(valor, campo, max = 2000) {
  if (valor === undefined) return undefined;
  if (valor === null || valor === "") return null;
  if (typeof valor !== "string" || valor.trim().length > max) throw invalid(`${campo} deve ter até ${max} caracteres.`);
  return valor.trim() || null;
}

export function lerNome(valor) {
  if (typeof valor !== "string" || valor.trim().length < 2 || valor.trim().length > 191) throw invalid("Informe o nome completo (2 a 191 caracteres).");
  return valor.trim().replace(/\s+/g, " ");
}

export function lerTelefone(valor, obrigatorio = true) {
  if ((valor === undefined || valor === null || valor === "") && !obrigatorio) return null;
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length < 10 || digitos.length > 13) throw invalid("Telefone inválido. Informe DDD e número.");
  return digitos;
}

export function lerEmail(valor, obrigatorio = true) {
  if ((valor === undefined || valor === null || valor === "") && !obrigatorio) return null;
  const email = String(valor ?? "").trim().toLowerCase();
  if (email.length > 191 || !EMAIL.test(email)) throw invalid("E-mail inválido.");
  return email;
}

export function lerResponsavel(valor) {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id < 1) throw invalid("Responsável inválido.");
  return id;
}
