import { Router } from "express";
import { criar, listar, buscarPorId, atualizar, excluir } from "./imovel.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";

const router = Router();
router.use(autenticar, tenantAtivo);

router.post("/", criar);
router.put("/:id", atualizar);
router.patch("/:id", atualizar);
router.get("/", listar);
router.get("/:id", buscarPorId);
router.delete("/:id", excluir);


export default router;
