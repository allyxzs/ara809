// grafico.ts — curva de profundidade de campo por abertura (50 mm,
// foco a 3 m, full-frame), gerada pelo próprio código, determinística.

import { profundidadeCampo } from "./foto.ts";

export const ABERTURAS_GRAFICO = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];

export function gerarGrafico(): string {
  const L = 820, A = 360;
  const x0 = 80, x1 = 780, y0 = 300, y1 = 70;
  const pontos = ABERTURAS_GRAFICO.map((abertura) => ({
    abertura,
    total: profundidadeCampo(50, abertura, 3, "full-frame").totalM,
  }));
  const maxTotal = Math.max(...pontos.map((p) => p.total)) * 1.15;
  const px = (i: number) => x0 + ((x1 - x0) * i) / (pontos.length - 1);
  const py = (v: number) => y0 - ((y0 - y1) * v) / maxTotal;
  const f2 = (v: number) => v.toFixed(2);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">\n`;
  svg += `<rect width="${L}" height="${A}" fill="#1a0f0d"/>\n`;
  svg += `<text x="40" y="42" font-family="Georgia,serif" font-size="24" fill="#f3d9c8">Profundidade de campo por abertura</text>\n`;
  svg += `<text x="40" y="66" font-family="monospace" font-size="13" fill="#d8a88f">50 mm · foco a 3 m · full-frame (círculo de confusão 0,029 mm)</text>\n`;
  for (let g = 0; g <= 4; g++) {
    const v = (maxTotal * g) / 4;
    const y = py(v);
    svg += `<line x1="${x0}" y1="${f2(y)}" x2="${x1}" y2="${f2(y)}" stroke="#4a2c24" stroke-dasharray="3 4"/>\n`;
    svg += `<text x="${x0 - 8}" y="${f2(y + 4)}" text-anchor="end" font-family="monospace" font-size="12" fill="#d8a88f">${v.toFixed(1).replace(".", ",")} m</text>\n`;
  }
  const linha = pontos.map((p, i) => `${f2(px(i))},${f2(py(p.total))}`).join(" ");
  svg += `<polyline points="${linha}" fill="none" stroke="#ff5a3c" stroke-width="3"/>\n`;
  pontos.forEach((p, i) => {
    svg += `<circle cx="${f2(px(i))}" cy="${f2(py(p.total))}" r="5" fill="#ffb84d"/>\n`;
    svg += `<text x="${f2(px(i))}" y="${f2(py(p.total) - 12)}" text-anchor="middle" font-family="monospace" font-size="12" fill="#f3d9c8">${String(p.total).replace(".", ",")} m</text>\n`;
    svg += `<text x="${f2(px(i))}" y="${y0 + 24}" text-anchor="middle" font-family="monospace" font-size="13" fill="#d8a88f">f/${p.abertura}</text>\n`;
  });
  svg += `<text x="40" y="${A - 16}" font-family="monospace" font-size="12" fill="#a87a64">ARA 809 · Fotografia — gráfico gerado pelo próprio código (comando grafico)</text>\n`;
  svg += "</svg>\n";
  return svg;
}
