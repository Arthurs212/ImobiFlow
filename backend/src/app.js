import express from "express";
import cors from "cors";
import prisma from "./config/prisma.js";
import imobiliariaRoutes from "./modules/imobiliaria/imobiliaria.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import imovelRoutes from "./modules/imovel/imovel.routes.js";
import proprietarioRoutes from "./modules/proprietario/proprietario.routes.js";
import clienteRoutes from "./modules/cliente/cliente.routes.js";
import contratoRoutes from "./modules/contrato/contrato.routes.js";
import pagamentoRoutes from "./modules/pagamento/pagamento.routes.js";
import parcelaRoutes from "./modules/parcela/parcela.routes.js";
import cidadeRoutes from "./modules/cidade/cidade.routes.js";
import bairroRoutes from "./modules/bairro/bairro.routes.js";
import portalRoutes from "./modules/portal/portal.routes.js";
import clienteAuthRoutes from "./modules/cliente-auth/cliente-auth.routes.js";
import cepRoutes from "./modules/cep/cep.routes.js";

const app = express();
const origins = (process.env.CORS_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
app.disable("x-powered-by");
// Atrás de proxy (Nginx, Render...), TRUST_PROXY=1 faz req.ip usar o IP real do visitante (usado no rate limit).
if (process.env.TRUST_PROXY) app.set("trust proxy", /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY);
app.use(cors({ origin(origin, callback) {
  if (!origin || origins.includes("*") || origins.includes(origin) || (!origins.length && process.env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) return callback(null, true);
  return callback(null, false);
}, methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization"] }));
app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    if (req.body === undefined) req.body = {};
    else if (req.body === null || typeof req.body !== "object" || Array.isArray(req.body)) return res.status(400).json({ mensagem: "O corpo deve ser um objeto JSON." });
  }
  next();
});

app.get("/", (_req, res) => res.json({ mensagem: "API ImobFlow ativa." }));
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/ready", async (_req, res, next) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({ status: "ready" }); } catch (error) { next(error); }
});
app.use("/imobiliarias", imobiliariaRoutes);
app.use("/auth", authRoutes);
app.use("/imoveis", imovelRoutes);
app.use("/proprietarios", proprietarioRoutes);
app.use("/clientes", clienteRoutes);
app.use("/contratos", contratoRoutes);
app.use("/pagamentos", pagamentoRoutes);
app.use("/parcelas", parcelaRoutes);
app.use("/cidades", cidadeRoutes);
app.use("/bairros", bairroRoutes);
app.use("/portal", portalRoutes);
app.use("/cliente-auth", clienteAuthRoutes);
app.use("/cep", cepRoutes);

app.use((req, res) => res.status(404).json({ mensagem: "Rota não encontrada." }));
app.use((error, req, res, _next) => {
  const prismaCode = error?.code;
  let status = Number.isInteger(error?.status) ? error.status : 500;
  let mensagem = status < 500 || error?.expose ? error.message : "Erro interno do servidor.";
  if (prismaCode === "P2002") { status = 409; mensagem = "Registro duplicado."; }
  else if (prismaCode === "P2025" || prismaCode === "P2003") { status = 404; mensagem = "Registro relacionado não encontrado."; }
  else if (error?.type === "entity.parse.failed") { status = 400; mensagem = "JSON inválido."; }
  // Sempre registra erros internos (inclusive em produção) para saber o que quebrou; o cliente só recebe a mensagem genérica.
  if (status >= 500) console.error(new Date().toISOString(), "Erro interno da API", `${req.method} ${req.originalUrl}`, { name: error?.name, code: error?.code, message: error?.message, ...(process.env.NODE_ENV !== "production" ? { stack: error?.stack } : {}) });
  res.status(status).json({ mensagem });
});

export default app;
