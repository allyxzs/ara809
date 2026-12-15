# Changelog

## 1.0.0 — 2026-12-15

- Lançamento do ARA 809 — Fotografia (TypeScript no Node 22+, zero
  dependências), da família 8xx Criação & Mídia: direção de foto,
  edição e curadoria de ensaios, 100% local.
- Parser EXIF de JPEG escrito à mão (segmento APP1, cabeçalho TIFF
  little/big endian, IFD0 e sub-IFD Exif): fabricante, modelo, lente,
  ISO, abertura, velocidade, distância focal, data/hora e dimensões.
  Inclui gerador do JPEG de exemplo com EXIF montado byte a byte.
- Calculadora de profundidade de campo e distância hiperfocal por
  formato de sensor (full-frame, APS-C, micro 4/3) e equivalência de
  exposição (EV100 e pares abertura/velocidade).
- Curadoria: parser PPM/PGM (P6/P5/P3/P2), nitidez aproximada por
  variância do laplaciano, exposição média e pixels
  estourados/esmagados, agrupamento de fotos em sessões de ensaio e
  folha de contato SVG com grade de terços.
- Laboratório de revelação web em `127.0.0.1:8090`: luz vermelha,
  bandejas de revelador/interruptor/fixador e varal com fotos
  penduradas por prendedores; API JSON com health/demo/contato/dof.
- CLI `demo` (determinística), `exif`, `dof`, `ev`, `contato`,
  `serve`, `grafico`, `--version` e `--help`; gráfico SVG da curva de
  profundidade de campo gerado pelo próprio código.
