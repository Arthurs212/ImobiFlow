import { Router } from "express";
import { listar, buscar } from "./parcela.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";
const router = Router(); router.use(autenticar, tenantAtivo);
router.get("/", listar); router.get("/:id", buscar);
export default router;
