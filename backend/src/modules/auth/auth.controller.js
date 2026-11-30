import { loginImobiliaria } from "./auth.service.js";

export async function login(req, res) {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({
        mensagem: "E-mail e senha são obrigatórios."
      });
    }

    const resultado = await loginImobiliaria(email, senha);

    res.status(200).json(resultado);
  } catch (error) {
    console.error(error);

    res.status(401).json({
      mensagem: error.message
    });
  }
}