import { Router } from "express";
import { login } from "./auth.controller.js";
import { rateLimit } from "../../middlewares/rate-limit.middleware.js";

const router = Router();

router.post("/login", rateLimit({ max: 8 }), login);

export default router;
