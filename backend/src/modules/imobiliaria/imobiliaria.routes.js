import { Router } from "express";
import { cadastrar, atualizarIdentificador } from "./imobiliaria.controller.js";
import { rateLimit } from "../../middlewares/rate-limit.middleware.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";

const router = Router();
router.post("/", rateLimit({ max: 5 }), cadastrar);
router.patch("/slug", autenticar, tenantAtivo, atualizarIdentificador);
export default router;
