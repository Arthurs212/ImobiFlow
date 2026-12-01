import { loginImobiliaria } from "./auth.service.js";
import { asyncHandler } from "../../utils/errors.js";

export const login = asyncHandler(async (req, res) => {
  res.status(200).json(await loginImobiliaria(req.body?.email, req.body?.senha));
});
