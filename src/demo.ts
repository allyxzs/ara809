// demo.ts — demonstração determinística do ARA 809: EXIF do JPEG de
// exemplo gerado pelo próprio código, profundidade de campo, EV,
// curadoria com PPMs sintéticos e sessões de ensaio.

import {
  agruparSessoes,
  analisarNitidez,
  ev100,
  formatarVelocidade,
  gerarJpegExifExemplo,
  gerarPPM,
  lerExif,
  lerPPM,
  paresEquivalentes,
  profundidadeCampo,
  type FotoCuradoria,
} from "./foto.ts";

/** PPMs sintéticos da demo: xadrez nítido, degradê borrado e cena escura. */
export function imagensDemo() {
  const nitida = lerPPM(gerarPPM(64, 48, (x, y) => {
    const v = (x + y) % 2 === 0 ? 235 : 25;
    return [v, Math.round(v * 0.82), Math.round(v * 0.64)];
  }));
  const borrada = lerPPM(gerarPPM(64, 48, (x, y) => {
    const v = Math.round(90 + 90 * Math.sin(x / 18) * Math.cos(y / 14));
    return [v, Math.round(v * 0.8), Math.round(v * 0.62)];
  }));
  const escura = lerPPM(gerarPPM(64, 48, (x, y) => {
    const v = 12 + ((x * 7 + y * 13) % 22);
    return [v, v, Math.round(v * 1.2)];
  }));
  return [
    { nome: "ensaio-01.ppm", imagem: nitida },
    { nome: "ensaio-02.ppm", imagem: borrada },
    { nome: "ensaio-03.ppm", imagem: escura },
  ];
}

export function fotosDemo(): FotoCuradoria[] {
  const imagens = imagensDemo();
  const base = imagens.map(({ nome, imagem }) => {
    const a = analisarNitidez(imagem);
    return { nome, nitidez: a.nitidez, media: a.media };
  });
  return [
    { ...base[0], dataHora: "2026-12-10T16:42:10" },
    { ...base[1], dataHora: "2026-12-10T16:47:03" },
    { ...base[2], dataHora: "2026-12-10T17:05:44" },
    { nome: "ensaio-04.ppm", dataHora: "2026-12-11T09:12:00", nitidez: base[1].nitidez, media: base[1].media },
    { nome: "ensaio-05.ppm", dataHora: "2026-12-11T09:20:31", nitidez: base[0].nitidez, media: base[0].media },
  ];
}

export function executarDemo() {
  const exif = lerExif(gerarJpegExifExemplo());
  const dof = profundidadeCampo(50, 2.8, 3, "full-frame");
  const ev = ev100(4, 1 / 250);
  const imagens = imagensDemo().map(({ nome, imagem }) => ({
    nome,
    corMedia: imagem.corMedia,
    ...analisarNitidez(imagem),
  }));
  const sessoes = agruparSessoes(fotosDemo(), 2);
  return { exif, dof, ev, pares: paresEquivalentes(Math.log2(16 / (1 / 250))), imagens, sessoes };
}

export function relatorioDemo(): string {
  const d = executarDemo();
  const e = d.exif;
  const linhas: string[] = [];
  linhas.push("ARA 809 — Fotografia · demonstração (valores fixos, tudo local)");
  linhas.push("");
  linhas.push("EXIF do JPEG de exemplo (parser próprio, APP1/TIFF):");
  linhas.push(`  câmera: ${e.fabricante} ${e.modelo} · lente ${e.lente}`);
  linhas.push(
    `  ISO ${e.iso} · f/${e.abertura} · ${formatarVelocidade(e.velocidadeSeg ?? 0)} · ${e.distanciaFocalMm} mm · ${e.dataHora}`,
  );
  linhas.push("");
  linhas.push("Profundidade de campo (50 mm, f/2.8, foco a 3 m, full-frame):");
  linhas.push(
    `  hiperfocal ${d.dof.hiperfocalM} m · nítido de ${d.dof.pertoM} m a ${d.dof.longeM} m · total ${d.dof.totalM} m`,
  );
  linhas.push("");
  linhas.push(`Exposição da foto do exemplo: EV100 ${d.ev} (f/4 a 1/250)`);
  linhas.push(
    "  pares equivalentes: " +
      d.pares.map((p) => `f/${p.abertura} ${formatarVelocidade(p.velocidadeSeg)}`).join(" · "),
  );
  linhas.push("");
  linhas.push("Curadoria (nitidez aproximada = variância do laplaciano):");
  for (const img of d.imagens) {
    linhas.push(
      `  ${img.nome}: nitidez ${img.nitidez} · média ${img.media} · estourados ${img.estouradosPct}% · esmagados ${img.esmagadosPct}%`,
    );
  }
  linhas.push("");
  linhas.push(`Sessões do ensaio (intervalo > 2 h abre sessão nova): ${d.sessoes.length}`);
  d.sessoes.forEach((s, i) => {
    linhas.push(
      `  sessão ${i + 1} (${s.inicio}): ${s.fotos.length} fotos · melhor ${s.melhor}`,
    );
  });
  return linhas.join("\n") + "\n";
}
