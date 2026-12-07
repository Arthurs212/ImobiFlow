import { Router } from "express";
import { cadastrar, atualizarIdentificador, minhaImobiliaria, alterarEndereco } from "./imobiliaria.controller.js";
import { rateLimit } from "../../middlewares/rate-limit.middleware.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";

const router = Router();
router.post("/", rateLimit({ max: 5 }), cadastrar);
router.get("/me", autenticar, tenantAtivo, minhaImobiliaria);
router.patch("/slug", autenticar, tenantAtivo, atualizarIdentificador);
router.patch("/endereco", autenticar, tenantAtivo, alterarEndereco);
export default router;
