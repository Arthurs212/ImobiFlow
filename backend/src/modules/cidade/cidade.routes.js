import { Router } from "express";
import * as controller from "./cidade.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";
const router = Router(); router.use(autenticar, tenantAtivo);
router.get("/", controller.listar); router.post("/", controller.criar); router.get("/:id", controller.buscar); router.put("/:id", controller.atualizar); router.patch("/:id", controller.atualizar); router.delete("/:id", controller.excluir);
export default router;
