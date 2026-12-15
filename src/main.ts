// main.ts — CLI do ARA 809 Fotografia (TypeScript no Node 22+,
// type stripping nativo, zero dependências).

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { imagensDemo, relatorioDemo } from "./demo.ts";
import {
  analisarNitidez,
  ev100,
  folhaContatoSVG,
  formatarVelocidade,
  lerExif,
  paresEquivalentes,
  profundidadeCampo,
  type Sensor,
} from "./foto.ts";
import { gerarGrafico } from "./grafico.ts";
import { PORTA_PADRAO, servir } from "./servidor.ts";

export const VERSAO = "1.0.0";

const AJUDA = `ARA 809 · Fotografia ${VERSAO}
A luz vermelha acende, o ensaio se revela — tudo nesta máquina.

Uso:
  ./bin/ara809 demo                    demonstração determinística
  ./bin/ara809 exif <foto.jpg>         lê o EXIF (parser próprio APP1/TIFF)
  ./bin/ara809 dof [--focal 50] [--abertura 2.8] [--distancia 3]
                   [--sensor full-frame|aps-c|micro-4/3]
  ./bin/ara809 ev [--abertura 4] [--velocidade 1/250]
  ./bin/ara809 contato [arquivo.svg]   folha de contato com grade de terços
  ./bin/ara809 serve [--porta ${PORTA_PADRAO}]   laboratório em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara809 grafico [arquivo]       curva de profundidade de campo (SVG)
  ./bin/ara809 --version               mostra a versão
  ./bin/ara809 --help                  esta ajuda

Nada sai desta máquina: sem nuvem, sem conta, sem telemetria.
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

function numero(texto: string | undefined, padrao: number, nome: string): number {
  if (texto === undefined) return padrao;
  const v = Number(texto.replace(",", "."));
  if (!Number.isFinite(v) || v <= 0) throw new Error(`${nome} inválido: ${texto}`);
  return v;
}

export function executar(argv: string[]): number {
  const [comando, ...args] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "-h":
      case "--help":
      case "ajuda":
        process.stdout.write(AJUDA);
        return 0;
      case "--version":
      case "-v":
      case "versao":
        console.log(`ara809-fotografia ${VERSAO}`);
        return 0;
      case "demo":
        process.stdout.write(relatorioDemo());
        return 0;
      case "grafico": {
        const svg = gerarGrafico();
        if (args[0]) {
          writeFileSync(args[0], svg);
          console.log(`gráfico gravado em ${args[0]}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "exif": {
        if (!args[0]) throw new Error("uso: ara809 exif <foto.jpg>");
        const exif = lerExif(new Uint8Array(readFileSync(args[0])));
        const linhas = [
          `câmera: ${[exif.fabricante, exif.modelo].filter(Boolean).join(" ") || "—"}`,
          `lente: ${exif.lente ?? "—"}`,
          `ISO ${exif.iso ?? "—"} · f/${exif.abertura ?? "—"} · ${
            exif.velocidadeSeg ? formatarVelocidade(exif.velocidadeSeg) : "—"
          } · ${exif.distanciaFocalMm ?? "—"} mm`,
          `data/hora: ${exif.dataHora ?? "—"}`,
          `dimensões do arquivo: ${exif.largura ?? "—"}x${exif.altura ?? "—"}`,
        ];
        if (exif.abertura && exif.velocidadeSeg) {
          linhas.push(`EV100 da foto: ${ev100(exif.abertura, exif.velocidadeSeg)}`);
        }
        console.log(linhas.join("\n"));
        return 0;
      }
      case "dof": {
        const focal = numero(opcao(args, "--focal"), 50, "focal");
        const abertura = numero(opcao(args, "--abertura"), 2.8, "abertura");
        const distancia = numero(opcao(args, "--distancia"), 3, "distância");
        const sensor = (opcao(args, "--sensor") ?? "full-frame") as Sensor;
        if (!["full-frame", "aps-c", "micro-4/3"].includes(sensor)) {
          throw new Error(`sensor inválido: ${sensor} (full-frame, aps-c ou micro-4/3)`);
        }
        const d = profundidadeCampo(focal, abertura, distancia, sensor);
        const fmt = (v: number) => (v === Infinity ? "∞" : `${v} m`);
        console.log(
          `${focal} mm · f/${abertura} · foco a ${distancia} m · ${sensor}\n` +
            `hiperfocal ${d.hiperfocalM} m · nítido de ${d.pertoM} m a ${fmt(d.longeM)} · total ${fmt(d.totalM)}`,
        );
        return 0;
      }
      case "ev": {
        const abertura = numero(opcao(args, "--abertura"), 4, "abertura");
        const velTexto = opcao(args, "--velocidade") ?? "1/250";
        const velocidade = velTexto.includes("/")
          ? Number(velTexto.split("/")[0]) / Number(velTexto.split("/")[1])
          : numero(velTexto, 0.004, "velocidade");
        const ev = ev100(abertura, velocidade);
        console.log(`f/${abertura} a ${formatarVelocidade(velocidade)} → EV100 ${ev}`);
        console.log(
          "pares equivalentes: " +
            paresEquivalentes(Math.log2((abertura * abertura) / velocidade))
              .map((p) => `f/${p.abertura} ${formatarVelocidade(p.velocidadeSeg)}`)
              .join(" · "),
        );
        return 0;
      }
      case "contato": {
        const fotos = imagensDemo().map(({ nome, imagem }) => ({
          nome,
          corMedia: imagem.corMedia,
          nitidez: analisarNitidez(imagem).nitidez,
        }));
        const svg = folhaContatoSVG(fotos);
        if (args[0]) {
          writeFileSync(args[0], svg);
          console.log(`folha de contato gravada em ${args[0]}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "serve":
      case "servir": {
        const porta = numero(opcao(args, "--porta") ?? args[0], PORTA_PADRAO, "porta");
        servir(Math.trunc(porta));
        return 0;
      }
      default:
        console.error(`comando desconhecido: ${comando}\n\n${AJUDA}`);
        return 2;
    }
  } catch (e) {
    console.error(`erro: ${e instanceof Error ? e.message : e}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = executar(process.argv.slice(2));
}
