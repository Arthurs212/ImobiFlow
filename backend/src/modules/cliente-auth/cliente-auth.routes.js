import { Router } from "express";
import { login, ativar, meusContratos } from "./cliente-auth.controller.js";
import { autenticar, autenticarCliente, tenantAtivo } from "../../middlewares/auth.middleware.js";
import { rateLimit } from "../../middlewares/rate-limit.middleware.js";
const router = Router();
router.post("/login", rateLimit({ max: 8 }), login);
router.post("/ativar", autenticar, tenantAtivo, ativar);
router.get("/me/contratos", autenticarCliente, meusContratos);
export default router;
