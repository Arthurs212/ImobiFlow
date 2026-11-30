import { Router } from "express";
import { criar, listar, buscarPorId, atualizar, excluir } from "./imovel.controller.js";
import { autenticar } from "../../middlewares/auth.middleware.js";

const router = Router();

router.post("/", autenticar, criar);
router.put("/:id", autenticar, atualizar);
router.get("/", autenticar, listar);
router.get("/:id", autenticar, buscarPorId);
router.delete("/:id", autenticar, excluir);


export default router;