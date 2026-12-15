<p align="center">
  <img src="assets/logo.svg" width="96" alt="Luz vermelha de laboratório sobre fotos penduradas no varal">
</p>

<h1 align="center">ARA 809 — Fotografia</h1>

<p align="center"><em>A luz vermelha acende, o ensaio se revela.</em></p>

<p align="center">
  <img src="assets/demo.gif" width="820" alt="Laboratório de revelação: a luz vermelha pulsa e as fotos balançam no varal sobre as bandejas">
</p>

<p align="center">
  <img src="assets/print.png" width="820" alt="Varal com três fotos do ensaio, grade de terços, bandejas de revelador, interruptor e fixador">
</p>

O **Fotografia** cuida da **direção de foto, edição e curadoria de
ensaios** 100% na sua máquina: **parser EXIF de JPEG escrito à mão**
(segmento APP1/TIFF), calculadora de **profundidade de campo e
distância hiperfocal**, **equivalência de exposição (EV)**, curadoria
com **nitidez aproximada** e agrupamento em sessões, e **folha de
contato SVG** com grade de terços. Nada sai do computador — sem nuvem,
sem conta, sem telemetria.

É o agente **809** da família ARA 8xx (Criação & Mídia): TypeScript
no Node 22+ (type stripping nativo), zero dependências.

## A demonstração

`./bin/ara809 demo` lê o EXIF do JPEG de exemplo gerado pelo próprio
código, calcula o foco e faz a curadoria de três imagens sintéticas —
sempre os mesmos valores, em qualquer máquina:

- **EXIF**: Canon EOS R6, lente RF24-105mm F4 L, **ISO 400 · f/4 ·
  1/250 · 50 mm**, em 2026:12:10 16:42:10.
- **Profundidade de campo** (50 mm, f/2.8, foco a 3 m, full-frame):
  hiperfocal **30,84 m**, nítido de **2,74 m a 3,32 m**, total
  **0,58 m**.
- **Exposição**: f/4 a 1/250 → **EV100 11,97**; pares equivalentes
  f/1.4 1/2041 · f/2 1/1000 · f/2.8 1/510 · f/4 1/250 · f/5.6 1/128 ·
  f/8 1/63 · f/11 1/33 · f/16 1/16.

| Imagem sintética | Nitidez (variância do laplaciano) | Média | Leitura |
|---|---|---|---|
| `ensaio-01.ppm` (xadrez) | 512656 | 111,5 | bordas máximas, foto "nítida" |
| `ensaio-02.ppm` (degradê) | 2,5 | 73 | borrão: a variância desaba |
| `ensaio-03.ppm` (escura) | 1529 | 23 | cena subexposta |

- **Sessões do ensaio** (intervalo maior que 2 h abre sessão nova):
  **2 sessões** — 3 fotos em 2026-12-10 (melhor: `ensaio-01.ppm`) e
  2 fotos em 2026-12-11 (melhor: `ensaio-05.ppm`).

<p align="center">
  <img src="assets/grafico.svg" width="820" alt="Curva de profundidade de campo por abertura, de f/1.4 a f/16, para 50 mm com foco a 3 m">
</p>

## Como rodar

Pré-requisito: Node 22.18+ (type stripping nativo; zero dependências,
nada para instalar).

```sh
./bin/ara809 demo                          # demonstração determinística
./bin/ara809 exif exemplo/foto-exemplo.jpg # lê o EXIF de um JPEG seu
./bin/ara809 dof --focal 50 --abertura 2.8 --distancia 3
./bin/ara809 dof --sensor aps-c            # círculo de confusão do APS-C
./bin/ara809 ev --abertura 4 --velocidade 1/250
./bin/ara809 contato folha.svg             # folha de contato com terços
./bin/ara809 serve                         # laboratório em http://127.0.0.1:8090
./bin/ara809 grafico                       # curva de DoF em SVG
./bin/ara809 --help                        # ajuda completa
```

Também dá para usar o `Makefile`: `make demo`, `make serve`,
`make test`, `make check`.

### O que cada peça faz

- **EXIF à mão**: percorre os marcadores do JPEG, acha o APP1
  `Exif\0\0`, interpreta o cabeçalho TIFF (little ou big endian), o
  IFD0 e o sub-IFD Exif — tipos ASCII, SHORT, LONG e RATIONAL — e lê
  fabricante, modelo, lente, ISO, abertura, velocidade, distância
  focal, data/hora e as dimensões do marcador SOF. O
  `exemplo/foto-exemplo.jpg` é um JPEG válido de 1×1 com o EXIF
  montado byte a byte pelo próprio código (é miniatura de propósito:
  o que importa é o EXIF, não a imagem).
- **Profundidade de campo**: H = f²/(N·c) + f, com círculo de confusão
  de 0,029 mm (full-frame), 0,019 mm (APS-C) ou 0,015 mm (micro 4/3);
  perto/longe pelas fórmulas clássicas — foco além da hiperfocal
  devolve longe infinito.
- **EV**: EV100 = log2(N²/t), com pares equivalentes de f/1.4 a f/16.
- **Curadoria**: parser PPM/PGM (P6/P5 binário, P3/P2 ASCII), nitidez
  aproximada pela variância do laplaciano (borrão derruba o número),
  exposição média e percentuais de pixels estourados/esmagados,
  sessões por intervalo de tempo e folha de contato SVG com a grade
  de terços sobre a cor média de cada foto. Os PPMs de exemplo estão
  em `exemplo/`.

## O laboratório web

`./bin/ara809 serve` acende a luz vermelha em
**http://127.0.0.1:8090** — só nesta máquina, nunca na rede. A
interface é um **laboratório de revelação**: placa de luz vermelha,
**varal com as fotos do ensaio penduradas por prendedores** (clique
numa foto para ver a ficha de nitidez/exposição) e três **bandejas** —
revelador (controles de focal/abertura/distância recalculando a
profundidade de campo pela API), interruptor (EV e pares equivalentes,
botão da folha de contato) e fixador (EXIF e sessões). Desenhada à
mão em CSS/SVG, fontes do sistema, zero CDN — funciona offline.

### API JSON

| Rota | Método | O que faz |
|---|---|---|
| `/` | GET | o laboratório (HTML) |
| `/api/health` | GET | `{"status":"ok", ...}` |
| `/api/demo` | GET | EXIF, DoF, EV, pares, imagens e sessões da demo |
| `/api/contato` | GET | folha de contato SVG com grade de terços |
| `/api/dof` | POST | `{"focal":50,"abertura":2.8,"distancia":3}` → hiperfocal, perto, longe, total |

Respostas: `200` sucesso, `400` parâmetros inválidos, `404` rota
desconhecida, `405` método errado. O corpo do POST é limitado a
16 KB, toda resposta leva `Cache-Control: no-store` e o servidor
**não registra requisições**.

```sh
curl -s -X POST http://127.0.0.1:8090/api/dof \
  -H 'Content-Type: application/json' \
  -d '{"focal":50,"abertura":2.8,"distancia":3}'
```

## Testes

```sh
make test    # node --test tests/*.test.ts
make check   # testes + gráfico byte a byte + demo
```

Os testes cobrem o EXIF gerado e o do arquivo de exemplo (conferem
entre si), DoF/hiperfocal com valores calculados, EV e pares, parser
PPM e nitidez das três imagens sintéticas, sessões, folha de contato,
demo determinística, CLI completa e o servidor (health, demo, contato,
POST de DoF, 400/404/405).

## Privacidade

Tudo roda localmente: suas fotos e o EXIF delas nunca saem desta
máquina. O servidor escuta só em `127.0.0.1`, não registra
requisições e responde sempre com `Cache-Control: no-store`.

## Licença

MIT — veja [LICENSE](LICENSE). Copyright (c) 2026 allyxzs.
