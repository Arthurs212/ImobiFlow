import { Router } from "express";
import { buscar } from "./cep.controller.js";
import { autenticar, tenantAtivo } from "../../middlewares/auth.middleware.js";



const router = Router();
  router.use(autenticar, tenantAtivo);
  router.get("/:cep", buscar);
export default router;
