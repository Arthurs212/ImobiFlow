import { Router } from "express";
import { cadastrar } from "./imobiliaria.controller.js";
import { autenticar} from "../../middlewares/auth.middleware.js";
import { criarImobiliaria } from "./imobiliaria.service.js";

const router = Router();

router.post("/", autenticar, cadastrar);

export default router;