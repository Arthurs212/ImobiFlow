import test from "node:test";
import assert from "node:assert/strict";
import { parcelasPara } from "../src/modules/contrato/contrato.service.js";
import { moneyToCents } from "../src/utils/errors.js";

test("distribui centavos restantes sem alterar o valor total", () => {
  const parcelas = parcelasPara("100.00", 3, new Date("2026-01-10T00:00:00.000Z"), 10);
  assert.deepEqual(parcelas.map((item) => item.valor), ["33.34", "33.33", "33.33"]);
  assert.equal(parcelas.reduce((sum, item) => sum + Math.round(Number(item.valor) * 100), 0), 10000);
});

test("limita vencimento ao último dia dos meses curtos", () => {
  const parcelas = parcelasPara("3.00", 3, new Date("2026-01-31T00:00:00.000Z"), 31);
  assert.deepEqual(parcelas.map((item) => item.vencimento.toISOString().slice(0, 10)), ["2026-01-31", "2026-02-28", "2026-03-31"]);
});

test("valida valores monetários em centavos sem aceitar frações de centavo", () => {
  assert.deepEqual(moneyToCents("125.09"), { cents: 12509, decimal: "125.09" });
  assert.throws(() => moneyToCents("1.001"), /duas casas decimais/);
});

test("parcela só fica atrasada depois do dia do vencimento no fuso de Brasília", async () => {
  const { statusParcelaEmAberto } = await import("../src/utils/parcelas.js");
  const vencimento = new Date("2026-03-10T00:00:00.000Z");
  assert.equal(statusParcelaEmAberto(vencimento, new Date("2026-03-10T23:30:00-03:00")), "PENDENTE");
  assert.equal(statusParcelaEmAberto(vencimento, new Date("2026-03-11T00:10:00-03:00")), "ATRASADO");
});
