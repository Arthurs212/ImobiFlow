import { resolverCep } from "./cep.service.js";
import { asyncHandler } from "../../utils/errors.js";
export const buscar = asyncHandler(async (req, res) => res.json({ endereco: await resolverCep(req.params.cep) }));
