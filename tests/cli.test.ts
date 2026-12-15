import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { gerarGrafico } from "../src/grafico.ts";

const BIN = new URL("../bin/ara809", import.meta.url).pathname;
const RAIZ = new URL("..", import.meta.url).pathname;

function rodar(args: string[]): string {
  return execFileSync(BIN, args, { encoding: "utf8", cwd: RAIZ });
}

test("help e --version", () => {
  assert.match(rodar(["--help"]), /luz vermelha/);
  assert.match(rodar(["--help"]), /127\.0\.0\.1:8090/);
  assert.match(rodar(["--version"]), /ara809-fotografia 1\.0\.0/);
});

test("demo, dof, ev e exif pela CLI", () => {
  assert.match(rodar(["demo"]), /Canon EOS R6/);
  assert.match(rodar(["demo"]), /nítido de 2\.74 m a 3\.32 m/);
  assert.match(rodar(["dof", "--focal", "50", "--abertura", "2.8", "--distancia", "3"]),
    /hiperfocal 30\.84 m/);
  assert.match(rodar(["dof", "--sensor", "aps-c"]), /aps-c/);
  assert.match(rodar(["ev", "--abertura", "4", "--velocidade", "1/250"]), /EV100 11\.97/);
  assert.match(rodar(["exif", "exemplo/foto-exemplo.jpg"]), /ISO 400 · f\/4 · 1\/250 · 50 mm/);
});

test("grafico e contato imprimem SVG determinístico", () => {
  assert.equal(rodar(["grafico"]), gerarGrafico());
  assert.match(rodar(["contato"]), /Folha de contato/);
});

test("comando desconhecido sai com código 2", () => {
  assert.throws(
    () => rodar(["revelar-tudo"]),
    (e: unknown) => (e as { status?: number }).status === 2,
  );
});
