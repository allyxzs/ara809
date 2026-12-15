import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

const servidor = criarServidor();
let base = "";

before(async () => {
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(() => servidor.close());

test("página do laboratório e health", async () => {
  const pagina = await fetch(`${base}/`);
  assert.equal(pagina.status, 200);
  assert.equal(pagina.headers.get("cache-control"), "no-store");
  const html = await pagina.text();
  assert.match(html, /LUZ VERMELHA/);
  assert.match(html, /bandeja/i);
  const saude = await (await fetch(`${base}/api/health`)).json() as { status: string };
  assert.equal(saude.status, "ok");
});

test("demo e contato pela API", async () => {
  const demo = await (await fetch(`${base}/api/demo`)).json() as {
    exif: { modelo: string; velocidade: string };
    dof: { hiperfocalM: number };
    sessoes: unknown[];
  };
  assert.equal(demo.exif.modelo, "Canon EOS R6");
  assert.equal(demo.exif.velocidade, "1/250");
  assert.equal(demo.dof.hiperfocalM, 30.84);
  assert.equal(demo.sessoes.length, 2);
  const contato = await fetch(`${base}/api/contato`);
  assert.match(contato.headers.get("content-type") ?? "", /svg/);
  assert.match(await contato.text(), /grade de terços/);
});

test("POST /api/dof e erros", async () => {
  const ok = await fetch(`${base}/api/dof`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ focal: 50, abertura: 2.8, distancia: 3 }),
  });
  const dof = await ok.json() as { pertoM: number; longeM: number };
  assert.equal(ok.status, 200);
  assert.equal(dof.pertoM, 2.74);
  assert.equal(dof.longeM, 3.32);
  const ruim = await fetch(`${base}/api/dof`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ focal: -1, abertura: 2.8, distancia: 3 }),
  });
  assert.equal(ruim.status, 400);
  assert.equal((await fetch(`${base}/nada`)).status, 404);
  assert.equal((await fetch(`${base}/api/health`, { method: "POST" })).status, 405);
});
