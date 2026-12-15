import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  agruparSessoes,
  analisarNitidez,
  ev100,
  folhaContatoSVG,
  formatarVelocidade,
  gerarJpegExifExemplo,
  lerExif,
  lerPPM,
  paresEquivalentes,
  profundidadeCampo,
  velocidadeParaEV,
} from "../src/foto.ts";
import { executarDemo, fotosDemo, imagensDemo, relatorioDemo } from "../src/demo.ts";
import { gerarGrafico } from "../src/grafico.ts";

test("EXIF do JPEG gerado pelo próprio código", () => {
  const exif = lerExif(gerarJpegExifExemplo());
  assert.equal(exif.fabricante, "Canon");
  assert.equal(exif.modelo, "Canon EOS R6");
  assert.equal(exif.lente, "RF24-105mm F4 L");
  assert.equal(exif.iso, 400);
  assert.equal(exif.abertura, 4);
  assert.equal(exif.velocidadeSeg, 1 / 250);
  assert.equal(exif.distanciaFocalMm, 50);
  assert.equal(exif.dataHora, "2026:12:10 16:42:10");
  assert.equal(exif.largura, 1);
  assert.equal(exif.altura, 1);
});

test("EXIF do arquivo de exemplo confere com o gerado", () => {
  const caminho = new URL("../exemplo/foto-exemplo.jpg", import.meta.url);
  const doArquivo = lerExif(new Uint8Array(readFileSync(caminho)));
  assert.deepEqual(doArquivo, lerExif(gerarJpegExifExemplo()));
  assert.throws(() => lerExif(new Uint8Array([1, 2, 3])), /não é um JPEG/);
});

test("profundidade de campo e hiperfocal (50 mm f/2.8 a 3 m)", () => {
  const d = profundidadeCampo(50, 2.8, 3, "full-frame");
  assert.equal(d.hiperfocalM, 30.84);
  assert.equal(d.pertoM, 2.74);
  assert.equal(d.longeM, 3.32);
  assert.equal(d.totalM, 0.58);
  // fechar a abertura aumenta a profundidade; APS-C (c menor) também
  assert.ok(profundidadeCampo(50, 8, 3).totalM > d.totalM);
  assert.ok(profundidadeCampo(50, 2.8, 3, "aps-c").hiperfocalM > d.hiperfocalM);
  // foco além da hiperfocal: longe vira infinito
  assert.equal(profundidadeCampo(24, 8, 10).longeM, Infinity);
  assert.throws(() => profundidadeCampo(0, 2.8, 3));
});

test("EV e pares equivalentes", () => {
  assert.equal(ev100(4, 1 / 250), 11.97);
  assert.equal(formatarVelocidade(1 / 250), "1/250");
  assert.equal(formatarVelocidade(2), "2s");
  const pares = paresEquivalentes(Math.log2(16 / (1 / 250)));
  const f8 = pares.find((p) => p.abertura === 8);
  assert.equal(formatarVelocidade(f8!.velocidadeSeg), "1/63");
  // ida e volta: velocidade para o EV devolve o tempo original
  assert.ok(Math.abs(velocidadeParaEV(ev100(4, 1 / 250), 4) - 1 / 250) < 0.0001);
});

test("PPM, nitidez e curadoria da demo", () => {
  const imagens = imagensDemo();
  const analises = imagens.map(({ nome, imagem }) => ({ nome, ...analisarNitidez(imagem) }));
  assert.equal(analises[0].nitidez, 512656); // xadrez: bordas máximas
  assert.equal(analises[1].nitidez, 2.5); // degradê borrado
  assert.ok(analises[0].nitidez > analises[2].nitidez);
  assert.ok(analises[2].nitidez > analises[1].nitidez);
  assert.equal(analises[2].media, 23); // cena escura
  // PPM de exemplo em disco lê igual ao gerado
  const doDisco = lerPPM(new Uint8Array(readFileSync(new URL("../exemplo/ensaio-01.ppm", import.meta.url))));
  assert.equal(analisarNitidez(doDisco).nitidez, 512656);
  assert.throws(() => lerPPM(new TextEncoder().encode("P9\n1 1\n255\nx")), /não suportado/);
});

test("sessões do ensaio", () => {
  const sessoes = agruparSessoes(fotosDemo(), 2);
  assert.equal(sessoes.length, 2);
  assert.equal(sessoes[0].fotos.length, 3);
  assert.equal(sessoes[0].melhor, "ensaio-01.ppm");
  assert.equal(sessoes[1].fotos.length, 2);
  assert.equal(sessoes[1].melhor, "ensaio-05.ppm");
});

test("folha de contato com grade de terços", () => {
  const fotos = imagensDemo().map(({ nome, imagem }) => ({
    nome,
    corMedia: imagem.corMedia,
    nitidez: analisarNitidez(imagem).nitidez,
  }));
  const svg = folhaContatoSVG(fotos);
  assert.match(svg, /Folha de contato/);
  assert.match(svg, /ensaio-01\.ppm · nitidez 512656/);
  assert.equal((svg.match(/stroke-dasharray/g) ?? []).length, 12); // 4 linhas × 3 fotos
});

test("demo determinística e gráfico", () => {
  assert.equal(relatorioDemo(), relatorioDemo());
  const texto = relatorioDemo();
  assert.match(texto, /hiperfocal 30\.84 m/);
  assert.match(texto, /EV100 11\.97/);
  assert.equal(executarDemo().sessoes.length, 2);
  assert.equal(gerarGrafico(), gerarGrafico());
  assert.match(gerarGrafico(), /f\/16/);
});
