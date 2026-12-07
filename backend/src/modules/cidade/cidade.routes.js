import { Router } from "express";
import * as controller from "./cidade.controller.js";
import { autenticar, tenantAtivo, somenteAdminSistema } from "../../middlewares/auth.middleware.js";
const router = Router(); router.use(autenticar, tenantAtivo);
router.get("/", controller.listar); router.post("/", controller.criar); router.get("/:id", controller.buscar);
router.put("/:id", somenteAdminSistema, controller.atualizar); router.patch("/:id", somenteAdminSistema, controller.atualizar); router.delete("/:id", somenteAdminSistema, controller.excluir);
export default router;
