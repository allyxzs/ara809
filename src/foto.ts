// foto.ts — núcleo do ARA 809 Fotografia: parser EXIF de JPEG escrito
// à mão (APP1/TIFF), profundidade de campo e distância hiperfocal,
// equivalência de exposição (EV), curadoria de ensaios (sessões +
// nitidez aproximada via PPM/PGM) e folha de contato SVG com grade de
// terços. Zero dependências; nada sai desta máquina.

// ---------- EXIF ----------

export interface Exif {
  fabricante?: string;
  modelo?: string;
  lente?: string;
  iso?: number;
  abertura?: number; // f-number
  velocidadeSeg?: number; // tempo de exposição em segundos
  distanciaFocalMm?: number;
  dataHora?: string; // "AAAA:MM:DD HH:MM:SS" como gravado
  largura?: number;
  altura?: number;
}

const TAMANHO_TIPO: Record<number, number> = {
  1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8,
};

class LeitorTIFF {
  private vista: DataView;
  private base: number;
  private little: boolean;

  constructor(vista: DataView, base: number, little: boolean) {
    this.vista = vista;
    this.base = base;
    this.little = little;
  }

  u16(off: number): number {
    return this.vista.getUint16(this.base + off, this.little);
  }
  u32(off: number): number {
    return this.vista.getUint32(this.base + off, this.little);
  }
  i32(off: number): number {
    return this.vista.getInt32(this.base + off, this.little);
  }

  // Lê uma entrada de IFD e devolve string, número ou racional já resolvido.
  valor(entrada: number): string | number | undefined {
    const tipo = this.u16(entrada + 2);
    const qtd = this.u32(entrada + 4);
    const tam = (TAMANHO_TIPO[tipo] ?? 1) * qtd;
    const off = tam <= 4 ? entrada + 8 : this.u32(entrada + 8);
    if (tipo === 2) {
      // ASCII
      let s = "";
      for (let i = 0; i < qtd; i++) {
        const c = this.vista.getUint8(this.base + off + i);
        if (c === 0) break;
        s += String.fromCharCode(c);
      }
      return s.trim();
    }
    if (tipo === 3) return this.u16(off); // SHORT
    if (tipo === 4) return this.u32(off); // LONG
    if (tipo === 9) return this.i32(off); // SLONG
    if (tipo === 5 || tipo === 10) {
      // RATIONAL / SRATIONAL
      const num = tipo === 5 ? this.u32(off) : this.i32(off);
      const den = tipo === 5 ? this.u32(off + 4) : this.i32(off + 4);
      return den === 0 ? undefined : num / den;
    }
    if (tipo === 1 || tipo === 7) return this.vista.getUint8(this.base + off);
    return undefined;
  }

  // Percorre um IFD chamando fn(tag, valor) para cada entrada.
  percorrerIFD(off: number, fn: (tag: number, valor: string | number | undefined) => void): void {
    if (off <= 0) return;
    const n = this.u16(off);
    for (let i = 0; i < n; i++) {
      const entrada = off + 2 + i * 12;
      fn(this.u16(entrada), this.valor(entrada));
    }
  }
}

function arred(v: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

/**
 * Extrai EXIF de um JPEG: procura o segmento APP1 "Exif\0\0", interpreta
 * o cabeçalho TIFF (little ou big endian), o IFD0 e o sub-IFD Exif.
 * Também lê as dimensões do marcador SOF0/SOF2. Lança erro se não for JPEG.
 */
export function lerExif(dados: Uint8Array): Exif {
  if (dados.length < 4 || dados[0] !== 0xff || dados[1] !== 0xd8) {
    throw new Error("arquivo não é um JPEG (sem marcador SOI)");
  }
  const vista = new DataView(dados.buffer, dados.byteOffset, dados.byteLength);
  const exif: Exif = {};
  let pos = 2;
  while (pos + 4 <= dados.length) {
    if (dados[pos] !== 0xff) break;
    const marcador = dados[pos + 1];
    if (marcador === 0xda || marcador === 0xd9) break; // SOS / EOI
    const tam = vista.getUint16(pos + 2, false);
    const corpo = pos + 4;
    if (
      marcador === 0xe1 &&
      dados[corpo] === 0x45 && dados[corpo + 1] === 0x78 && // "Ex"
      dados[corpo + 2] === 0x69 && dados[corpo + 3] === 0x66 && // "if"
      dados[corpo + 4] === 0 && dados[corpo + 5] === 0
    ) {
      lerTIFF(vista, corpo + 6, exif);
    } else if (marcador === 0xc0 || marcador === 0xc2) {
      exif.altura = vista.getUint16(corpo + 1, false);
      exif.largura = vista.getUint16(corpo + 3, false);
    }
    pos += 2 + tam;
  }
  return exif;
}

function lerTIFF(vista: DataView, base: number, exif: Exif): void {
  const ordem = String.fromCharCode(vista.getUint8(base), vista.getUint8(base + 1));
  const little = ordem === "II";
  if (!little && ordem !== "MM") throw new Error("cabeçalho TIFF inválido no EXIF");
  const t = new LeitorTIFF(vista, base, little);
  if (t.u16(2) !== 42) throw new Error("número mágico TIFF diferente de 42");
  let subExif = 0;
  t.percorrerIFD(t.u32(4), (tag, valor) => {
    if (tag === 0x010f && typeof valor === "string") exif.fabricante = valor;
    else if (tag === 0x0110 && typeof valor === "string") exif.modelo = valor;
    else if (tag === 0x0132 && typeof valor === "string") exif.dataHora = valor;
    else if (tag === 0x8769 && typeof valor === "number") subExif = valor;
  });
  t.percorrerIFD(subExif, (tag, valor) => {
    if (typeof valor !== "number" && typeof valor !== "string") return;
    if (tag === 0x829a && typeof valor === "number") exif.velocidadeSeg = valor;
    else if (tag === 0x829d && typeof valor === "number") exif.abertura = arred(valor, 2);
    else if (tag === 0x8827 && typeof valor === "number") exif.iso = valor;
    else if (tag === 0x920a && typeof valor === "number") exif.distanciaFocalMm = arred(valor, 1);
    else if (tag === 0xa434 && typeof valor === "string") exif.lente = valor;
    else if (tag === 0x9003 && typeof valor === "string") exif.dataHora = valor;
  });
}

// JPEG 1x1 válido (miniatura) sobre o qual inserimos o APP1 EXIF.
const JPEG_1X1_B64 =
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////" +
  "2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==";

/**
 * Gera um JPEG válido (1x1) com EXIF completo, montando o segmento
 * APP1/TIFF à mão (little endian). É o arquivo de exemplo da demo —
 * os valores são os mesmos conferidos nos testes.
 */
export function gerarJpegExifExemplo(): Uint8Array {
  const base = Uint8Array.from(atob(JPEG_1X1_B64), (c) => c.charCodeAt(0));
  // Entradas: [tag, tipo, valores] — ASCII(2), SHORT(3), LONG(4), RATIONAL(5)
  type Entrada = [number, number, string | number | [number, number]];
  const ifd0: Entrada[] = [
    [0x010f, 2, "Canon\0"],
    [0x0110, 2, "Canon EOS R6\0"],
    [0x0132, 2, "2026:12:10 16:42:10\0"],
  ];
  const sub: Entrada[] = [
    [0x829a, 5, [1, 250]],
    [0x829d, 5, [4, 1]],
    [0x8827, 3, 400],
    [0x9003, 2, "2026:12:10 16:42:10\0"],
    [0x920a, 5, [50, 1]],
    [0xa434, 2, "RF24-105mm F4 L\0"],
  ];
  const tamIFD = (n: number) => 2 + n * 12 + 4;
  const offIFD0 = 8;
  const offSub = offIFD0 + tamIFD(ifd0.length + 1); // +1: ponteiro 0x8769
  let cursor = offSub + tamIFD(sub.length);
  const extras: { off: number; bytes: Uint8Array }[] = [];
  const codificar = (e: Entrada): Uint8Array => {
    const [tag, tipo, valor] = e;
    const buf = new DataView(new ArrayBuffer(12));
    buf.setUint16(0, tag, true);
    buf.setUint16(2, tipo, true);
    if (tipo === 2 && typeof valor === "string") {
      buf.setUint32(4, valor.length, true);
      const bytes = Uint8Array.from(valor, (c) => c.charCodeAt(0));
      if (bytes.length <= 4) {
        bytes.forEach((b, i) => buf.setUint8(8 + i, b));
      } else {
        buf.setUint32(8, cursor, true);
        extras.push({ off: cursor, bytes });
        cursor += bytes.length + (bytes.length % 2);
      }
    } else if (tipo === 3 && typeof valor === "number") {
      buf.setUint32(4, 1, true);
      buf.setUint16(8, valor, true);
    } else if (tipo === 4 && typeof valor === "number") {
      buf.setUint32(4, 1, true);
      buf.setUint32(8, valor, true);
    } else if (tipo === 5 && Array.isArray(valor)) {
      buf.setUint32(4, 1, true);
      buf.setUint32(8, cursor, true);
      const r = new DataView(new ArrayBuffer(8));
      r.setUint32(0, valor[0], true);
      r.setUint32(4, valor[1], true);
      extras.push({ off: cursor, bytes: new Uint8Array(r.buffer) });
      cursor += 8;
    }
    return new Uint8Array(buf.buffer);
  };
  const entradas0 = [...ifd0, [0x8769, 4, offSub] as Entrada].sort((a, b) => a[0] - b[0]);
  const entradasSub = [...sub].sort((a, b) => a[0] - b[0]);
  const cod0 = entradas0.map(codificar);
  const codSub = entradasSub.map(codificar);
  const tiff = new Uint8Array(cursor);
  const tv = new DataView(tiff.buffer);
  tiff.set([0x49, 0x49], 0); // "II"
  tv.setUint16(2, 42, true);
  tv.setUint32(4, offIFD0, true);
  tv.setUint16(offIFD0, entradas0.length, true);
  cod0.forEach((b, i) => tiff.set(b, offIFD0 + 2 + i * 12));
  tv.setUint16(offSub, entradasSub.length, true);
  codSub.forEach((b, i) => tiff.set(b, offSub + 2 + i * 12));
  for (const { off, bytes } of extras) tiff.set(bytes, off);
  const app1Tam = 2 + 6 + tiff.length;
  const saida = new Uint8Array(2 + 2 + app1Tam + (base.length - 2));
  saida.set(base.subarray(0, 2), 0);
  saida.set([0xff, 0xe1, (app1Tam >> 8) & 0xff, app1Tam & 0xff], 2);
  saida.set(Uint8Array.from("Exif\0\0", (c) => c.charCodeAt(0)), 6);
  saida.set(tiff, 12);
  saida.set(base.subarray(2), 12 + tiff.length);
  return saida;
}

// ---------- Profundidade de campo / hiperfocal ----------

export type Sensor = "full-frame" | "aps-c" | "micro-4/3";

/** Círculo de confusão (mm) por formato de sensor. */
export const CIRCULO_CONFUSAO: Record<Sensor, number> = {
  "full-frame": 0.029,
  "aps-c": 0.019,
  "micro-4/3": 0.015,
};

export interface ProfundidadeCampo {
  hiperfocalM: number;
  pertoM: number;
  longeM: number; // Infinity quando o foco passa da hiperfocal
  totalM: number;
}

/**
 * Profundidade de campo clássica: H = f²/(N·c) + f;
 * perto = s(H−f)/(H+s−2f); longe = s(H−f)/(H−s).
 */
export function profundidadeCampo(
  focalMm: number,
  abertura: number,
  distanciaM: number,
  sensor: Sensor = "full-frame",
): ProfundidadeCampo {
  if (focalMm <= 0 || abertura <= 0 || distanciaM <= 0) {
    throw new Error("focal, abertura e distância devem ser positivos");
  }
  const c = CIRCULO_CONFUSAO[sensor];
  const H = (focalMm * focalMm) / (abertura * c) + focalMm; // mm
  const s = distanciaM * 1000;
  const perto = (s * (H - focalMm)) / (H + s - 2 * focalMm);
  const longe = s >= H ? Infinity : (s * (H - focalMm)) / (H - s);
  return {
    hiperfocalM: arred(H / 1000, 2),
    pertoM: arred(perto / 1000, 2),
    longeM: longe === Infinity ? Infinity : arred(longe / 1000, 2),
    totalM: longe === Infinity ? Infinity : arred((longe - perto) / 1000, 2),
  };
}

// ---------- Exposição (EV) ----------

/** EV100 = log2(N²/t). */
export function ev100(abertura: number, velocidadeSeg: number): number {
  if (abertura <= 0 || velocidadeSeg <= 0) throw new Error("abertura e velocidade positivas");
  return arred(Math.log2((abertura * abertura) / velocidadeSeg), 2);
}

/** Tempo (s) para uma abertura, dado o EV100 da cena. */
export function velocidadeParaEV(ev: number, abertura: number): number {
  return (abertura * abertura) / 2 ** ev;
}

/** Pares equivalentes (abertura, velocidade) para o mesmo EV100. */
export function paresEquivalentes(ev: number): { abertura: number; velocidadeSeg: number }[] {
  return [1.4, 2, 2.8, 4, 5.6, 8, 11, 16].map((abertura) => ({
    abertura,
    velocidadeSeg: velocidadeParaEV(ev, abertura),
  }));
}

/** Formata velocidade como fração fotográfica: 0.004 → "1/250". */
export function formatarVelocidade(seg: number): string {
  if (seg >= 1) return `${arred(seg, 1)}s`;
  return `1/${Math.round(1 / seg)}`;
}

// ---------- PPM/PGM, nitidez e curadoria ----------

export interface ImagemCinza {
  largura: number;
  altura: number;
  pixels: Uint8Array; // 0–255, linha a linha
  corMedia: [number, number, number];
}

/** Parser PPM/PGM (P6/P5 binário e P3/P2 ASCII), maxval até 255. */
export function lerPPM(dados: Uint8Array): ImagemCinza {
  const texto = new TextDecoder("latin1").decode(dados);
  const tokens: string[] = [];
  let i = 0;
  while (tokens.length < 4 && i < texto.length) {
    const c = texto[i];
    if (c === "#") {
      while (i < texto.length && texto[i] !== "\n") i++;
    } else if (/\s/.test(c)) {
      i++;
    } else {
      let j = i;
      while (j < texto.length && !/\s/.test(texto[j])) j++;
      tokens.push(texto.slice(i, j));
      i = j;
    }
  }
  const [magica, largS, altS, maxS] = tokens;
  if (!["P6", "P5", "P3", "P2"].includes(magica)) {
    throw new Error(`formato ${magica} não suportado (use PPM/PGM P6/P5/P3/P2)`);
  }
  const largura = Number(largS);
  const altura = Number(altS);
  const maxval = Number(maxS);
  if (!(largura > 0 && altura > 0 && maxval > 0 && maxval <= 255)) {
    throw new Error("cabeçalho PPM/PGM inválido");
  }
  const canais = magica === "P6" || magica === "P3" ? 3 : 1;
  const total = largura * altura;
  const pixels = new Uint8Array(total);
  let somaR = 0, somaG = 0, somaB = 0;
  const registrar = (idx: number, r: number, g: number, b: number) => {
    const esc = 255 / maxval;
    pixels[idx] = Math.round((0.299 * r + 0.587 * g + 0.114 * b) * esc);
    somaR += r * esc; somaG += g * esc; somaB += b * esc;
  };
  if (magica === "P6" || magica === "P5") {
    i++; // um único whitespace separa cabeçalho e dados binários
    for (let p = 0; p < total; p++) {
      const off = i + p * canais;
      if (canais === 3) registrar(p, dados[off] ?? 0, dados[off + 1] ?? 0, dados[off + 2] ?? 0);
      else registrar(p, dados[off] ?? 0, dados[off] ?? 0, dados[off] ?? 0);
    }
  } else {
    const nums = texto.slice(i).trim().split(/\s+/).map(Number);
    for (let p = 0; p < total; p++) {
      if (canais === 3) registrar(p, nums[p * 3] ?? 0, nums[p * 3 + 1] ?? 0, nums[p * 3 + 2] ?? 0);
      else registrar(p, nums[p] ?? 0, nums[p] ?? 0, nums[p] ?? 0);
    }
  }
  return {
    largura, altura, pixels,
    corMedia: [Math.round(somaR / total), Math.round(somaG / total), Math.round(somaB / total)],
  };
}

/** Gera um PPM P6 sintético determinístico (para demo/exemplos). */
export function gerarPPM(
  largura: number, altura: number,
  pixel: (x: number, y: number) => [number, number, number],
): Uint8Array {
  const cab = new TextEncoder().encode(`P6\n${largura} ${altura}\n255\n`);
  const corpo = new Uint8Array(largura * altura * 3);
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const [r, g, b] = pixel(x, y);
      const off = (y * largura + x) * 3;
      corpo[off] = r; corpo[off + 1] = g; corpo[off + 2] = b;
    }
  }
  const saida = new Uint8Array(cab.length + corpo.length);
  saida.set(cab, 0);
  saida.set(corpo, cab.length);
  return saida;
}

/**
 * Nitidez aproximada: variância do laplaciano (bordas fortes = foto
 * nítida; borrão derruba a variância). Também devolve exposição média
 * e fração de pixels estourados/esmagados.
 */
export function analisarNitidez(img: ImagemCinza): {
  nitidez: number; media: number; estouradosPct: number; esmagadosPct: number;
} {
  const { largura: L, altura: A, pixels } = img;
  let soma = 0, estourados = 0, esmagados = 0;
  for (const p of pixels) {
    soma += p;
    if (p >= 250) estourados++;
    if (p <= 5) esmagados++;
  }
  let somaLap = 0, somaLap2 = 0, n = 0;
  for (let y = 1; y < A - 1; y++) {
    for (let x = 1; x < L - 1; x++) {
      const i = y * L + x;
      const lap = 4 * pixels[i] - pixels[i - 1] - pixels[i + 1] - pixels[i - L] - pixels[i + L];
      somaLap += lap;
      somaLap2 += lap * lap;
      n++;
    }
  }
  const mediaLap = n ? somaLap / n : 0;
  const variancia = n ? somaLap2 / n - mediaLap * mediaLap : 0;
  return {
    nitidez: arred(variancia, 1),
    media: arred(soma / pixels.length, 1),
    estouradosPct: arred((estourados / pixels.length) * 100, 1),
    esmagadosPct: arred((esmagados / pixels.length) * 100, 1),
  };
}

export interface FotoCuradoria {
  nome: string;
  dataHora: string; // ISO
  nitidez: number;
  media: number;
}

export interface Sessao {
  inicio: string;
  fotos: FotoCuradoria[];
  melhor: string; // nome da foto mais nítida da sessão
}

/** Agrupa fotos em sessões: nova sessão quando o intervalo passa do limite. */
export function agruparSessoes(fotos: FotoCuradoria[], intervaloHoras = 2): Sessao[] {
  const ordenadas = [...fotos].sort((a, b) => a.dataHora.localeCompare(b.dataHora));
  const sessoes: Sessao[] = [];
  for (const foto of ordenadas) {
    const atual = sessoes[sessoes.length - 1];
    const anterior = atual?.fotos[atual.fotos.length - 1];
    const gapH = anterior
      ? (Date.parse(foto.dataHora) - Date.parse(anterior.dataHora)) / 3600000
      : Infinity;
    if (!atual || gapH > intervaloHoras) {
      sessoes.push({ inicio: foto.dataHora, fotos: [foto], melhor: foto.nome });
    } else {
      atual.fotos.push(foto);
      if (foto.nitidez > Math.max(...atual.fotos.map((f) => f.nitidez))) {
        atual.melhor = foto.nome;
      } else {
        atual.melhor = atual.fotos.reduce((m, f) => (f.nitidez > m.nitidez ? f : m)).nome;
      }
    }
  }
  return sessoes;
}

/**
 * Folha de contato SVG: grade de fotos (cor média de cada uma) com a
 * grade de terços sobreposta e legenda com nome/nitidez.
 */
export function folhaContatoSVG(
  fotos: { nome: string; corMedia: [number, number, number]; nitidez: number }[],
  colunas = 3,
): string {
  const celL = 240, celA = 180, margem = 24, legenda = 30;
  const linhas = Math.ceil(fotos.length / colunas);
  const L = margem * 2 + colunas * celL + (colunas - 1) * 14;
  const A = 64 + linhas * (celA + legenda) + margem;
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">\n`;
  svg += `<rect width="${L}" height="${A}" fill="#1a0f0d"/>\n`;
  svg += `<text x="${margem}" y="40" font-family="Georgia,serif" font-size="24" fill="#f3d9c8">Folha de contato — grade de terços</text>\n`;
  fotos.forEach((foto, i) => {
    const x = margem + (i % colunas) * (celL + 14);
    const y = 64 + Math.floor(i / colunas) * (celA + legenda);
    const [r, g, b] = foto.corMedia;
    svg += `<rect x="${x}" y="${y}" width="${celL}" height="${celA}" fill="rgb(${r},${g},${b})"/>\n`;
    // paisagem esquemática: sol no ponto de terço e horizonte
    svg += `<circle cx="${x + celL / 3}" cy="${y + celA / 3}" r="17" fill="rgba(255,240,200,.9)"/>\n`;
    svg += `<path d="M${x} ${y + (2 * celA) / 3} L${x + celL / 3} ${y + celA / 2} L${x + (2 * celL) / 3} ${y + (2 * celA) / 3} L${x + celL} ${y + celA / 2} L${x + celL} ${y + celA} L${x} ${y + celA} Z" fill="rgba(20,10,8,.45)"/>\n`;
    for (const fx of [1 / 3, 2 / 3]) {
      svg += `<line x1="${x + celL * fx}" y1="${y}" x2="${x + celL * fx}" y2="${y + celA}" stroke="rgba(255,255,255,.75)" stroke-dasharray="5 4"/>\n`;
      svg += `<line x1="${x}" y1="${y + celA * fx}" x2="${x + celL}" y2="${y + celA * fx}" stroke="rgba(255,255,255,.75)" stroke-dasharray="5 4"/>\n`;
    }
    svg += `<rect x="${x}" y="${y}" width="${celL}" height="${celA}" fill="none" stroke="#f3d9c8" stroke-width="2"/>\n`;
    svg += `<text x="${x}" y="${y + celA + 20}" font-family="monospace" font-size="13" fill="#f3d9c8">${esc(foto.nome)} · nitidez ${foto.nitidez}</text>\n`;
  });
  svg += "</svg>\n";
  return svg;
}
