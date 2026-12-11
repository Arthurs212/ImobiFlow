import { Router } from "express";
import * as c from "./integracao-google.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";
import { rateLimit } from "../../middlewares/rate-limit.middleware.js";

const router = Router();
// Público: é o navegador voltando do Google. A segurança vem do "state" assinado.
router.get("/callback", rateLimit({ max: 30 }), c.callback);
router.use(autenticar, tenantAtivo);
router.get("/conectar", c.conectar);
router.get("/status", c.status);
router.post("/sincronizar", c.sincronizar);
router.delete("/", c.desconectar);
export default router;
