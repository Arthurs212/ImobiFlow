import { Router } from "express";
import { criar, } from "./proprietario.controller.js";
import { autenticar } from "../../middlewares/auth.middleware.js";

const router = Router();

router.post("/", autenticar, criar);

export default router;