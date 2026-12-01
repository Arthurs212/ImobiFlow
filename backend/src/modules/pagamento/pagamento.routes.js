import { Router } from "express";
import { criar, listar, estornar } from "./pagamento.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";
const router = Router();
router.use(autenticar, tenantAtivo);
router.post("/", criar); router.get("/", listar); router.post("/:id/estornar", estornar);
export default router;
