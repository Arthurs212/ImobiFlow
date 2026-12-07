import { Router } from "express";
import { criar, listar, buscarPorId, atualizar, excluir, cancelar, finalizar } from "./contrato.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";
const router = Router();
router.use(autenticar, tenantAtivo);
router.post("/", criar); router.get("/", listar); router.get("/:id", buscarPorId); router.put("/:id", atualizar); router.patch("/:id", atualizar); router.delete("/:id", excluir);
router.post("/:id/cancelar", cancelar); router.post("/:id/finalizar", finalizar);
export default router;
