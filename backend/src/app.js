import express from "express";
import prisma from "./config/prisma.js";
import imobiliariaRoutes from "./modules/imobiliaria/imobiliaria.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import imovelRoutes from "./modules/imovel/imovel.routes.js";
import proprietarioRoutes from "./modules/proprietario/proprietario.routes.js"
import clienteRoutes from "./modules/cliente/cliente.routes.js";
import contratoRoutes from "./modules/contrato/contrato.routes.js";

const app = express();

app.use(express.json());


app.get("/", (req, res) => {
  res.json({
    mensagem: "API da imobiliária funcionando!"
  });
});

app.get("/teste-banco", async (req, res) => {
  try {
    const imobiliarias = await prisma.imobiliaria.findMany();

    res.json({
      mensagem: "Banco conectado com sucesso!",
      imobiliarias
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      mensagem: "Erro ao conectar com o banco."
    });
  }
});

 app.use("/imobiliarias", imobiliariaRoutes);
 app.use("/auth", authRoutes);
 app.use("/imoveis", imovelRoutes);
 app.use("/proprietarios", proprietarioRoutes);
 app.use("/clientes", clienteRoutes);
 app.use("/contratos", contratoRoutes); 
export default app;
