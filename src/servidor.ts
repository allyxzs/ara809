// servidor.ts — laboratório web só em 127.0.0.1, sem log de
// requisições, Cache-Control: no-store em tudo.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { executarDemo, imagensDemo } from "./demo.ts";
import {
  analisarNitidez,
  folhaContatoSVG,
  formatarVelocidade,
  profundidadeCampo,
  type Sensor,
} from "./foto.ts";
import { PAGINA_HTML } from "./pagina.ts";

export const PORTA_PADRAO = 8090;

function json(res: ServerResponse, status: number, valor: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(valor) + "\n");
}

function erro(res: ServerResponse, status: number, msg: string): void {
  json(res, status, { erro: msg });
}

function demoJSON() {
  const d = executarDemo();
  return {
    exif: { ...d.exif, velocidade: formatarVelocidade(d.exif.velocidadeSeg ?? 0) },
    dof: d.dof,
    ev: d.ev,
    pares: d.pares.map((p) => ({
      abertura: p.abertura,
      velocidade: formatarVelocidade(p.velocidadeSeg),
    })),
    imagens: d.imagens,
    sessoes: d.sessoes,
  };
}

async function lerCorpo(req: IncomingMessage): Promise<string> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    total += (parte as Buffer).length;
    if (total > 16 * 1024) throw new Error("corpo grande demais (máx. 16 KB)");
    partes.push(parte as Buffer);
  }
  return Buffer.concat(partes).toString("utf8");
}

export function criarServidor() {
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'",
    );
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const rota = url.pathname;
    const metodo = req.method ?? "GET";
    try {
      if (rota === "/") {
        if (metodo !== "GET") return erro(res, 405, "use GET nesta rota");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(PAGINA_HTML);
      }
      if (rota === "/api/health" || rota === "/api/saude") {
        if (metodo !== "GET") return erro(res, 405, "use GET nesta rota");
        return json(res, 200, { status: "ok", agente: "ara809", nome: "Fotografia", versao: "1.0.0" });
      }
      if (rota === "/api/demo") {
        if (metodo !== "GET") return erro(res, 405, "use GET nesta rota");
        return json(res, 200, demoJSON());
      }
      if (rota === "/api/contato") {
        if (metodo !== "GET") return erro(res, 405, "use GET nesta rota");
        const fotos = imagensDemo().map(({ nome, imagem }) => ({
          nome,
          corMedia: imagem.corMedia,
          nitidez: analisarNitidez(imagem).nitidez,
        }));
        res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
        return res.end(folhaContatoSVG(fotos));
      }
      if (rota === "/api/dof") {
        if (metodo !== "POST") return erro(res, 405, "use POST nesta rota");
        const corpo = JSON.parse(await lerCorpo(req)) as {
          focal?: number; abertura?: number; distancia?: number; sensor?: Sensor;
        };
        const dof = profundidadeCampo(
          Number(corpo.focal), Number(corpo.abertura), Number(corpo.distancia),
          corpo.sensor ?? "full-frame",
        );
        return json(res, 200, {
          hiperfocalM: dof.hiperfocalM,
          pertoM: dof.pertoM,
          longeM: dof.longeM === Infinity ? null : dof.longeM,
          totalM: dof.totalM === Infinity ? null : dof.totalM,
        });
      }
      return erro(res, 404, "rota não encontrada neste laboratório");
    } catch (e) {
      return erro(res, 400, e instanceof Error ? e.message : "erro inesperado");
    }
  });
}

export function servir(porta: number = PORTA_PADRAO): void {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(
      `ARA 809 — laboratório aceso em http://127.0.0.1:${porta} (só nesta máquina; Ctrl+C apaga a luz vermelha)`,
    );
  });
}
