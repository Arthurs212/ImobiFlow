import "dotenv/config";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import http from "node:http";
import mariadb from "mariadb";

const databaseName = `imobflow_test_${Date.now()}_${randomBytes(3).toString("hex")}`;
const port = 38000 + Math.floor(Math.random() * 10000);
const baseUrl = `http://127.0.0.1:${port}`;
const jwtSecret = randomBytes(48).toString("hex");
const suffix = randomBytes(4).toString("hex");
// ViaCEP falso: respostas fixas para os testes não dependerem da internet.
const cepPort = 48000 + Math.floor(Math.random() * 10000);
const fakeCeps = {
  "01310100": { cep: "01310-100", logradouro: "Avenida Paulista", complemento: "", bairro: "Bela Vista", localidade: "São Paulo", uf: "SP" },
  "13000000": { cep: "13000-000", logradouro: "", complemento: "", bairro: "", localidade: "Campinas", uf: "SP" },
  "99999999": { erro: true }
};
const cepServer = http.createServer((req, res) => {
  const cep = (req.url.match(/^\/(\d{8})\/json\/$/) || [])[1];
  if (cep === "88888888") { res.writeHead(500); return res.end(); }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(fakeCeps[cep] || { erro: true }));
});
let createdDatabase = false;
let server;
let checks = 0;

function check(condition, message) {
  assert.ok(condition, message);
  checks += 1;
}

function pass(message) {
  checks += 1;
  process.stdout.write(`OK ${message}\n`);
}

function databaseOptions() {
  const source = process.env.DATABASE_URL;
  if (!source) throw new Error("DATABASE_URL não está configurado.");
  const url = new URL(source);
  return {
    host: process.env.DATABASE_HOST || url.hostname,
    port: Number(process.env.DATABASE_PORT || url.port || 3306),
    user: process.env.DATABASE_USER || decodeURIComponent(url.username),
    password: process.env.DATABASE_PASSWORD || decodeURIComponent(url.password)
  };
}

function cliEnvironment() {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${databaseName}`;
  return { ...process.env, DATABASE_URL: url.toString(), DATABASE_NAME: databaseName, PORT: String(port), JWT_SECRET: jwtSecret, NODE_ENV: "test", SISTEMA_ADMIN_EMAILS: `a-${suffix}@example.test`, CEP_API_URL: `http://127.0.0.1:${cepPort}` };
}

function runMigrations(env) {
  const prismaCli = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  const result = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], { cwd: process.cwd(), env, encoding: "utf8", timeout: 120000 });
  if (result.status !== 0) throw new Error(`Migrations de teste falharam (${result.status ?? "sem status"}). Veja a configuração local do MySQL.`);
}

async function startServer(env) {
  server = spawn(process.execPath, ["src/server.js"], { cwd: process.cwd(), env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  server.stdout.on("data", (chunk) => { output += chunk.toString(); });
  server.stderr.on("data", (chunk) => { output += chunk.toString(); });
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Servidor de teste encerrou antes de iniciar: ${output.slice(-500)}`);
    try {
      const response = await fetch(`${baseUrl}/ready`);
      if (response.ok) return;
    } catch { /* aguarda o socket */ }
    await delay(500);
  }
  throw new Error(`Servidor de teste não ficou pronto: ${output.slice(-500)}`);
}

async function request(route, { method = "GET", token, body, expected = 200 } = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const data = response.status === 204 ? null : await response.json();
  assert.equal(response.status, expected, `${method} ${route}: esperado ${expected}, recebido ${response.status}; ${JSON.stringify(data)}`);
  checks += 1;
  return data;
}

async function main() {
  const connection = await mariadb.createConnection(databaseOptions());
  try {
    await connection.query(`CREATE DATABASE \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    createdDatabase = true;
  } finally {
    await connection.end();
  }

  await new Promise((resolve) => cepServer.listen(cepPort, "127.0.0.1", resolve));
  const env = cliEnvironment();
  runMigrations(env);
  await startServer(env);
  pass("MySQL temporário migrado e servidor pronto");

  const registerTenant = async (label, offset) => {
    const response = await request("/imobiliarias", { method: "POST", expected: 201, body: { nome: `ImobFlow Teste ${label} ${suffix}`, cnpj: `${String(Date.now() + offset).slice(-14).padStart(14, "0")}`, email: `${label.toLowerCase()}-${suffix}@example.test`, senha: "Senha-de-teste-903!" } });
    check(!Object.hasOwn(response.imobiliaria, "senha"), "cadastro não retorna senha");
    const login = await request("/auth/login", { method: "POST", body: { email: response.imobiliaria.email, senha: "Senha-de-teste-903!" } });
    check(!Object.hasOwn(login.imobiliaria, "senha"), "login não retorna senha");
    return { ...response.imobiliaria, token: login.token };
  };

  const tenantA = await registerTenant("A", 0);
  const tenantB = await registerTenant("B", 1);

  // CEP
  await request("/cep/01310100", { expected: 401 });
  const cepResult = (await request("/cep/01310-100", { token: tenantA.token })).endereco;
  check(cepResult.logradouro === "Avenida Paulista" && cepResult.cidade.nome === "São Paulo" && cepResult.cidade.estado === "SP" && cepResult.bairro.nome === "Bela Vista", "CEP traz rua, bairro, cidade e estado");
  const cepAgain = (await request("/cep/01310100", { token: tenantB.token })).endereco;
  check(cepAgain.cidade.id === cepResult.cidade.id && cepAgain.bairro.id === cepResult.bairro.id, "mesmo CEP não duplica cidade nem bairro");
  await request("/cep/123", { token: tenantA.token, expected: 400 });
  await request("/cep/99999999", { token: tenantA.token, expected: 404 });
  const cepDown = await request("/cep/88888888", { token: tenantA.token, expected: 503 });
  check(/indisponível/.test(cepDown.mensagem), "falha da API de CEP vira mensagem clara");
  const tenantC = await request("/imobiliarias", { method: "POST", expected: 201, body: { nome: `ImobFlow Teste C ${suffix}`, cnpj: String(Date.now() + 2).slice(-14).padStart(14, "0"), email: `c-${suffix}@example.test`, senha: "Senha-de-teste-903!", cep: "01310100", numero: "1000", complemento: "Sala 5" } });
  check(tenantC.imobiliaria.endereco === "Avenida Paulista" && tenantC.imobiliaria.cidade === "São Paulo" && tenantC.imobiliaria.numero === "1000" && !("senha" in tenantC.imobiliaria), "cadastro da imobiliária com CEP");
  const addressUpdate = await request("/imobiliarias/endereco", { method: "PATCH", token: tenantB.token, body: { cep: "13000-000", endereco: "Rua do Escritório", numero: "42" } });
  check(addressUpdate.imobiliaria.cidade === "Campinas" && addressUpdate.imobiliaria.endereco === "Rua do Escritório" && addressUpdate.imobiliaria.bairro === null, "endereço da imobiliária atualizado pelo CEP");
  const me = await request("/imobiliarias/me", { token: tenantB.token });
  check(me.imobiliaria.cep === "13000000" && !("senha" in me.imobiliaria), "consulta dos próprios dados sem senha");
  const changedSlug = `imob-teste-${suffix}`;
  const slugUpdate = await request("/imobiliarias/slug", { method: "PATCH", token: tenantA.token, body: { slug: changedSlug } });
  tenantA.slug = slugUpdate.imobiliaria.slug;
  check(tenantA.slug === changedSlug, "slug público alterado pela própria imobiliária");
  const ownerA = (await request("/proprietarios", { method: "POST", token: tenantA.token, expected: 201, body: { nome: "Proprietário Teste A", cpfCnpj: `111${suffix}111` } })).proprietario;
  const ownerB = (await request("/proprietarios", { method: "POST", token: tenantB.token, expected: 201, body: { nome: "Proprietário Teste B", cpfCnpj: `222${suffix}222` } })).proprietario;
  const disposableOwner = (await request("/proprietarios", { method: "POST", token: tenantA.token, expected: 201, body: { nome: "Proprietário descartável", cpfCnpj: `333${suffix}333` } })).proprietario;
  await request(`/proprietarios/${disposableOwner.id}`, { token: tenantA.token });
  await request(`/proprietarios/${disposableOwner.id}`, { method: "PATCH", token: tenantA.token, body: { nome: "Proprietário atualizado" } });
  await request(`/proprietarios/${disposableOwner.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  await request(`/proprietarios/${disposableOwner.id}`, { token: tenantA.token, expected: 404 });
  await request(`/proprietarios/${ownerA.id}`, { token: tenantB.token, expected: 404 });

  const clientA = (await request("/clientes", { method: "POST", token: tenantA.token, expected: 201, body: { nome: "Cliente Teste A", cpf: `444${suffix}`, email: `cliente-a-${suffix}@example.test` } })).cliente;
  const clientA2 = (await request("/clientes", { method: "POST", token: tenantA.token, expected: 201, body: { nome: "Cliente Teste A2", cpf: `555${suffix}`, email: `cliente-a2-${suffix}@example.test` } })).cliente;
  const clientB = (await request("/clientes", { method: "POST", token: tenantB.token, expected: 201, body: { nome: "Cliente Teste B", cpf: `666${suffix}`, email: `cliente-b-${suffix}@example.test` } })).cliente;
  await request(`/clientes/${clientA.id}`, { token: tenantA.token });
  await request(`/clientes/${clientA.id}`, { token: tenantB.token, expected: 404 });
  await request(`/clientes/${clientA.id}`, { method: "PATCH", token: tenantA.token, body: { telefone: "11999990000" } });

  const city = (await request("/cidades", { method: "POST", token: tenantA.token, expected: 201, body: { nome: `Cidade ${suffix}`, estado: "SP" } })).cidade;
  const otherCity = (await request("/cidades", { method: "POST", token: tenantA.token, expected: 201, body: { nome: `Outra Cidade ${suffix}`, estado: "RJ" } })).cidade;
  const neighborhood = (await request("/bairros", { method: "POST", token: tenantA.token, expected: 201, body: { nome: `Bairro ${suffix}`, cidadeId: city.id } })).bairro;
  await request(`/bairros?cidadeId=${city.id}`, { token: tenantB.token });

  const wrongLocation = await request("/imoveis", { method: "POST", token: tenantA.token, expected: 400, body: { proprietarioId: ownerA.id, titulo: "Imóvel localização inválida", descricao: "Teste", tipo: "Casa", finalidade: "ALUGUEL", valorAluguel: "100.00", endereco: "Rua teste", cidadeId: city.id, bairroId: (await request("/bairros", { method: "POST", token: tenantA.token, expected: 201, body: { nome: `Bairro distante ${suffix}`, cidadeId: otherCity.id } })).bairro.id } });
  check(Boolean(wrongLocation.mensagem), "bairro de outra cidade rejeitado");

  const property = (await request("/imoveis", { method: "POST", token: tenantA.token, expected: 201, body: {
    proprietarioId: ownerA.id, titulo: `Casa publicada ${suffix}`, descricao: "Casa para aluguel de teste", tipo: "Casa", finalidade: "ALUGUEL", valorAluguel: "100.00",
    quartos: 3, suites: 1, banheiros: 2, vagasGaragem: 1, areaConstruida: "90.50", areaTerreno: "120.00", mobiliado: true,
    piscina: true, varanda: true, elevador: false, permiteAnimais: true, endereco: "Rua privada, 123", numero: "123", cep: "01000000", cidadeId: city.id, bairroId: neighborhood.id,
    fotos: ["https://example.test/foto.jpg"], documentos: ["documento-privado.pdf"]
  } })).imovel;
  await request(`/imoveis/${property.id}`, { token: tenantA.token });
  const cepProperty = (await request("/imoveis", { method: "POST", token: tenantA.token, expected: 201, body: { proprietarioId: ownerA.id, titulo: "Apartamento pelo CEP", descricao: "Teste", tipo: "Apartamento", finalidade: "VENDA", valorVenda: "500000.00", cep: "01310-100", numero: "1500" } })).imovel;
  check(cepProperty.endereco === "Avenida Paulista" && cepProperty.cidadeId === cepResult.cidade.id && cepProperty.bairroId === cepResult.bairro.id && cepProperty.estado === "SP" && cepProperty.cep === "01310100", "imóvel preenchido pelo CEP");
  await request("/imoveis", { method: "POST", token: tenantA.token, expected: 400, body: { proprietarioId: ownerA.id, titulo: "Sem rua", descricao: "Teste", tipo: "Casa", finalidade: "VENDA", valorVenda: "1.00", cep: "13000000" } });
  const noStreet = (await request("/imoveis", { method: "POST", token: tenantA.token, expected: 201, body: { proprietarioId: ownerA.id, titulo: "CEP geral", descricao: "Teste", tipo: "Casa", finalidade: "VENDA", valorVenda: "1.00", cep: "13000000", endereco: "Rua digitada" } })).imovel;
  check(noStreet.endereco === "Rua digitada" && noStreet.cidadeNome === "Campinas" && noStreet.bairroId === null, "CEP sem rua usa o endereço digitado");
  const movedProperty = (await request(`/imoveis/${noStreet.id}`, { method: "PATCH", token: tenantA.token, body: { cep: "01310100" } })).imovel;
  check(movedProperty.cidadeId === cepResult.cidade.id && movedProperty.endereco === "Avenida Paulista", "trocar o CEP atualiza o endereço do imóvel");
  await request("/imoveis", { method: "POST", token: tenantA.token, expected: 400, body: { proprietarioId: ownerA.id, titulo: "Sem nada", descricao: "Teste", tipo: "Casa", finalidade: "VENDA", valorVenda: "1.00" } });
  await request(`/imoveis/${property.id}`, { token: tenantB.token, expected: 404 });
  await request(`/imoveis/${property.id}`, { method: "PATCH", token: tenantB.token, expected: 404, body: { titulo: "Tentativa cross tenant" } });
  await request("/imoveis", { method: "POST", token: tenantA.token, expected: 404, body: { proprietarioId: ownerB.id, titulo: "Proprietário alheio", descricao: "Teste", tipo: "Casa", finalidade: "ALUGUEL", valorAluguel: "10.00", endereco: "Rua" } });
  const privateBeforePublish = await request(`/portal/imobiliaria/${tenantA.slug}/imoveis`);
  check(!privateBeforePublish.imoveis.some((item) => item.id === property.id), "imóvel não aparece antes de publicação");
  await request(`/imoveis/${property.id}`, { method: "PATCH", token: tenantA.token, body: { publicarPortalProprio: true } });
  const ownPortal = await request(`/portal/imobiliaria/${tenantA.slug}/imoveis?cidadeId=${city.id}&bairroId=${neighborhood.id}&finalidade=ALUGUEL&valorMin=90&valorMax=110&quartos=3&suites=1&banheiros=2&vagasGaragem=1&areaMin=80&mobiliado=true&piscina=true&varanda=true&permiteAnimais=true`);
  check(ownPortal.imoveis.some((item) => item.id === property.id), "filtros combinados do portal próprio");
  await request("/portal/geral/imoveis", { expected: 404 });
  const otherPortal = await request(`/portal/imobiliaria/${tenantB.slug}/imoveis`);
  check(!otherPortal.imoveis.some((item) => item.id === property.id), "vitrine da B não mostra imóvel da A");
  await request(`/portal/imobiliaria/${tenantB.slug}/imoveis/${property.id}`, { expected: 404 });
  const generalPortal = await request(`/portal/imobiliaria/${tenantA.slug}/imoveis/${property.id}`);
  check(!("documentos" in generalPortal.imovel) && !("proprietario" in generalPortal.imovel) && !("endereco" in generalPortal.imovel), "projeção pública omite dados privados");
  const options = await request(`/portal/imobiliaria/${tenantA.slug}/filtros`);
  check(options.cidades.some((item) => item.id === city.id) && options.bairros.some((item) => item.id === neighborhood.id), "opções refletem imóveis publicados");

  const contract = (await request("/contratos", { method: "POST", token: tenantA.token, expected: 201, body: { clienteId: clientA.id, imovelId: property.id, tipo: "ALUGUEL", dataInicio: "2026-01-31", valorTotal: "100.00", quantidadeParcelas: 3, diaVencimento: 31 } })).contrato;
  check(contract.parcelas.length === 3 && contract.parcelas.map((item) => item.valor).join(",") === "33.34,33.33,33.33", "contrato cria parcelas com soma exata");
  check(contract.parcelas[1].vencimento.slice(0, 10) === "2026-02-28", "vencimento ajustado para fevereiro");
  await request(`/contratos/${contract.id}`, { token: tenantA.token });
  const rentedProperty = await request(`/imoveis/${property.id}`, { token: tenantA.token });
  check(rentedProperty.imovel.status === "ALUGADO", "contrato de aluguel marca o imóvel como ALUGADO");
  await request("/contratos", { method: "POST", token: tenantA.token, expected: 409, body: { clienteId: clientA2.id, imovelId: property.id, tipo: "ALUGUEL", dataInicio: "2026-01-31", valorTotal: "100.00", quantidadeParcelas: 1, diaVencimento: 31 } });
  await request(`/portal/imobiliaria/${tenantA.slug}/imoveis/${property.id}`, { expected: 404 });
  await request(`/imoveis/${property.id}`, { method: "PATCH", token: tenantA.token, expected: 409, body: { status: "DISPONIVEL" } });
  await request(`/imoveis/${property.id}`, { method: "DELETE", token: tenantA.token, expected: 409 });
  await request(`/contratos/${contract.id}`, { method: "PATCH", token: tenantA.token, expected: 409, body: { tipo: "VENDA" } });
  await request("/contratos?status=XYZ", { token: tenantA.token, expected: 400 });
  await request("/imoveis?status=XYZ", { token: tenantA.token, expected: 400 });
  const overdue = await request(`/parcelas?contratoId=${contract.id}&status=ATRASADO`, { token: tenantA.token });
  check(overdue.parcelas.length === 3, "parcelas vencidas aparecem como ATRASADO");
  const contractList = await request("/contratos", { token: tenantA.token });
  check(contractList.contratos.some((item) => item.id === contract.id), "listagem administrativa de contratos");
  await request(`/contratos/${contract.id}`, { method: "PATCH", token: tenantA.token, body: { pdfContrato: "contrato-teste.pdf" } });
  await request("/contratos", { method: "POST", token: tenantA.token, expected: 404, body: { clienteId: clientB.id, imovelId: property.id, tipo: "ALUGUEL", dataInicio: "2026-01-31", valorTotal: "100.00", quantidadeParcelas: 1, diaVencimento: 31 } });
  await request(`/contratos/${contract.id}`, { token: tenantB.token, expected: 404 });
  await request(`/contratos/${contract.id}`, { method: "PATCH", token: tenantA.token, expected: 409, body: { valorTotal: "200.00" } });
  const adminInstallments = await request(`/parcelas?contratoId=${contract.id}`, { token: tenantA.token });
  check(adminInstallments.parcelas.length === 3, "listagem administrativa de parcelas");
  await request(`/parcelas/${contract.parcelas[0].id}`, { token: tenantB.token, expected: 404 });

  await request("/cliente-auth/ativar", { method: "POST", token: tenantA.token, expected: 201, body: { clienteId: clientA.id, senha: "Senha-cliente-teste-903!" } });
  await request("/cliente-auth/ativar", { method: "POST", token: tenantA.token, expected: 201, body: { clienteId: clientA2.id, senha: "Senha-cliente-teste-903!" } });
  await request("/cliente-auth/ativar", { method: "POST", token: tenantB.token, expected: 201, body: { clienteId: clientB.id, senha: "Senha-cliente-teste-903!" } });
  const customerLogin = await request("/cliente-auth/login", { method: "POST", body: { imobiliariaSlug: tenantA.slug, email: clientA.email, senha: "Senha-cliente-teste-903!" } });
  const customerLogin2 = await request("/cliente-auth/login", { method: "POST", body: { imobiliariaSlug: tenantA.slug, email: clientA2.email, senha: "Senha-cliente-teste-903!" } });
  const customerLoginB = await request("/cliente-auth/login", { method: "POST", body: { imobiliariaSlug: tenantB.slug, email: clientB.email, senha: "Senha-cliente-teste-903!" } });
  const myContracts = await request("/cliente-auth/me/contratos", { token: customerLogin.token });
  const otherCustomerContracts = await request("/cliente-auth/me/contratos", { token: customerLogin2.token });
  check(myContracts.contratos.some((item) => item.id === contract.id) && otherCustomerContracts.contratos.length === 0, "isolamento entre contas de cliente");
  const otherTenantContracts = await request("/cliente-auth/me/contratos", { token: customerLoginB.token });
  check(otherTenantContracts.contratos.length === 0, "isolamento entre imobiliárias na área do cliente");
  await request("/cliente-auth/me/contratos", { token: tenantA.token, expected: 401 });

  const payment = (await request("/pagamentos", { method: "POST", token: tenantA.token, expected: 201, body: { parcelaId: contract.parcelas[0].id, valor: "33.34", forma: "PIX" } })).pagamento;
  await request("/pagamentos", { method: "POST", token: tenantA.token, expected: 409, body: { parcelaId: contract.parcelas[0].id, valor: "0.01", forma: "PIX" } });
  const paymentHistory = await request(`/pagamentos?parcelaId=${contract.parcelas[0].id}`, { token: tenantA.token });
  check(paymentHistory.pagamentos.some((item) => item.id === payment.id), "histórico de pagamento");
  const customerWithPayment = await request("/cliente-auth/me/contratos", { token: customerLogin.token });
  check(customerWithPayment.contratos[0].parcelas[0].pagamentos.some((item) => item.id === payment.id), "cliente consulta próprio pagamento confirmado");
  await request("/pagamentos", { method: "POST", token: tenantB.token, expected: 404, body: { parcelaId: contract.parcelas[0].id, valor: "1.00", forma: "PIX" } });
  await request(`/pagamentos/${payment.id}/estornar`, { method: "POST", token: tenantB.token, expected: 404 });
  await request(`/pagamentos/${payment.id}/estornar`, { method: "POST", token: tenantA.token });
  await request(`/pagamentos/${payment.id}/estornar`, { method: "POST", token: tenantA.token, expected: 409 });
  const afterReversal = await request(`/parcelas/${contract.parcelas[0].id}`, { token: tenantA.token });
  check(afterReversal.parcela.status === "ATRASADO", "estorno reabre parcela vencida");
  const customerAfterPayment = await request("/cliente-auth/me/contratos", { token: customerLogin.token });
  check(customerAfterPayment.contratos[0].parcelas[0].pagamentos.length === 0, "cliente não vê pagamento estornado como confirmado");

  const canceled = await request(`/contratos/${contract.id}/cancelar`, { method: "POST", token: tenantA.token });
  check(canceled.contrato.status === "CANCELADO", "contrato cancelado");
  await request(`/contratos/${contract.id}/cancelar`, { method: "POST", token: tenantA.token, expected: 409 });
  await request(`/contratos/${contract.id}/cancelar`, { method: "POST", token: tenantB.token, expected: 404 });
  await request("/pagamentos", { method: "POST", token: tenantA.token, expected: 409, body: { parcelaId: contract.parcelas[1].id, valor: "1.00", forma: "PIX" } });
  check((await request(`/imoveis/${property.id}`, { token: tenantA.token })).imovel.status === "DISPONIVEL", "cancelamento libera o imóvel");
  const secondContract = (await request("/contratos", { method: "POST", token: tenantA.token, expected: 201, body: { clienteId: clientA2.id, imovelId: property.id, tipo: "ALUGUEL", dataInicio: "2027-01-10", valorTotal: "50.00", quantidadeParcelas: 2, diaVencimento: 10 } })).contrato;
  check(secondContract.parcelas.every((item) => item.status === "PENDENTE"), "parcelas futuras continuam PENDENTE");
  const finished = await request(`/contratos/${secondContract.id}/finalizar`, { method: "POST", token: tenantA.token });
  check(finished.contrato.status === "FINALIZADO", "contrato finalizado");
  check((await request(`/imoveis/${property.id}`, { token: tenantA.token })).imovel.status === "DISPONIVEL", "fim do aluguel libera o imóvel");

  await request(`/clientes/${clientA.id}`, { method: "DELETE", token: tenantA.token, expected: 409 });
  await request(`/contratos/${contract.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  await request(`/contratos/${contract.id}`, { token: tenantA.token, expected: 404 });
  const afterContractDelete = await request("/cliente-auth/me/contratos", { token: customerLogin.token });
  check(afterContractDelete.contratos.length === 0, "contrato excluído não aparece ao cliente");
  await request(`/imoveis/${property.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  const portalAfterDelete = await request(`/portal/imobiliaria/${tenantA.slug}/imoveis/${property.id}`, { expected: 404 });
  check(Boolean(portalAfterDelete.mensagem), "imóvel excluído some do portal");
  await request(`/imoveis/${property.id}`, { token: tenantA.token, expected: 404 });
  for (const item of [cepProperty, noStreet]) await request(`/imoveis/${item.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  await request(`/proprietarios/${ownerA.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  await request(`/proprietarios/${ownerA.id}`, { token: tenantA.token, expected: 404 });
  const deletedClient = (await request("/clientes", { method: "POST", token: tenantA.token, expected: 201, body: { nome: "Cliente descartável", cpf: `777${suffix}` } })).cliente;
  await request(`/clientes/${deletedClient.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  await request(`/clientes/${deletedClient.id}`, { token: tenantA.token, expected: 404 });
  await request(`/cidades/${city.id}`, { method: "PATCH", token: tenantB.token, expected: 403, body: { nome: "Renomeada por outra imobiliária" } });
  await request(`/bairros/${neighborhood.id}`, { method: "DELETE", token: tenantB.token, expected: 403 });
  await request(`/bairros/${neighborhood.id}`, { method: "DELETE", token: tenantA.token, expected: 409 });
  const disposableNeighborhood = (await request("/bairros", { method: "POST", token: tenantA.token, expected: 201, body: { nome: `Bairro removível ${suffix}`, cidadeId: otherCity.id } })).bairro;
  await request(`/bairros/${disposableNeighborhood.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });
  const disposableCity = (await request("/cidades", { method: "POST", token: tenantA.token, expected: 201, body: { nome: `Cidade removível ${suffix}`, estado: "MG" } })).cidade;
  await request(`/cidades/${disposableCity.id}`, { method: "PATCH", token: tenantA.token, body: { nome: `Cidade editada ${suffix}` } });
  await request(`/cidades/${disposableCity.id}`, { method: "DELETE", token: tenantA.token, expected: 204 });

  pass(`integração completa: ${checks} verificações passaram`);
}

try {
  await main();
} catch (error) {
  process.stderr.write(`FALHOU: ${error.stack || error.message}\n`);
  process.exitCode = 1;
} finally {
  cepServer.close();
  if (server && server.exitCode === null) {
    server.kill();
    await new Promise((resolve) => server.once("exit", resolve));
  }
  if (createdDatabase && /^imobflow_test_\d+_[a-f0-9]+$/.test(databaseName)) {
    const connection = await mariadb.createConnection(databaseOptions());
    try { await connection.query(`DROP DATABASE \`${databaseName}\``); }
    finally { await connection.end(); }
  }
}
