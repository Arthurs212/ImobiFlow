export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
    this.expose = true; // mensagem escrita por nós: pode ser mostrada a quem chamou a API
  }
}

export const notFound = (message = "Registro não encontrado.") => new AppError(message, 404);
export const conflict = (message) => new AppError(message, 409);
export const invalid = (message) => new AppError(message, 400);

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function assertId(value, label = "ID") {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw invalid(`${label} inválido.`);
  return id;
}

export function requiredString(value, label, max = 191) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw invalid(`${label} é obrigatório e deve ter até ${max} caracteres.`);
  }
  return value.trim();
}

export function moneyToCents(value, label = "Valor", { positive = true } = {}) {
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string" || !/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) throw invalid(`${label} deve ser positivo e ter no máximo duas casas decimais.`);
  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || (positive ? cents <= 0 : cents < 0)) throw invalid(`${label} inválido.`);
  return { cents, decimal: `${whole}.${fraction.padEnd(2, "0")}` };
}

export function safeUser(imobiliaria) {
  const { senha, ...safe } = imobiliaria;
  return safe;
}
