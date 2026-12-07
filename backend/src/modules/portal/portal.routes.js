import { Router } from "express";
import { listarImobiliaria, opcoesImobiliaria, detalheImobiliaria } from "./portal.controller.js";
// Cada imobiliária tem a sua vitrine pública, identificada pelo slug. Não existe portal geral.
const router = Router();
router.get("/imobiliaria/:slug/filtros", opcoesImobiliaria);
router.get("/imobiliaria/:slug/imoveis", listarImobiliaria);
router.get("/imobiliaria/:slug/imoveis/:id", detalheImobiliaria);
export default router;
