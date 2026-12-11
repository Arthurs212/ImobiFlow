import { Router } from "express";
import * as c from "./agenda.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";

// Configurações da agenda, bloqueios de horário e notificações internas (painel da imobiliária).
const router = Router();
router.use(autenticar, tenantAtivo);
router.get("/configuracao", c.buscarConfiguracao);
router.put("/configuracao", c.atualizarConfiguracao);
router.patch("/configuracao", c.atualizarConfiguracao);
router.get("/bloqueios", c.listarBloqueios);
router.post("/bloqueios", c.criarBloqueio);
router.put("/bloqueios/:id", c.atualizarBloqueio);
router.patch("/bloqueios/:id", c.atualizarBloqueio);
router.delete("/bloqueios/:id", c.excluirBloqueio);
router.get("/notificacoes", c.listarNotificacoes);
router.post("/notificacoes/:id/lida", c.marcarNotificacaoLida);
export default router;
