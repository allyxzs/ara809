// pagina.ts — laboratório de revelação: luz vermelha, bandejas com
// líquido e varal com fotos penduradas por prendedores.
// HTML/CSS/JS inline, sem CDN, sem fonte externa.

export const PAGINA_HTML = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ARA 809 — Fotografia · laboratório</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#160b09;color:#f3d9c8;font-family:Georgia,serif;
background-image:radial-gradient(ellipse at 50% -10%,rgba(255,60,30,.28),transparent 55%)}
.lab{max-width:1020px;margin:0 auto;padding:22px 18px 40px}
h1{margin:0;font-size:30px}h1 small{display:block;font-size:14px;color:#d8a88f;font-style:italic;font-weight:normal;margin-top:4px}
.luz{display:inline-block;margin-top:10px;background:#3a0f08;border:2px solid #8a2a18;border-radius:999px;
padding:5px 16px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:.25em;color:#ff7a5c}
.varal{position:relative;margin:34px 0 8px;padding-top:6px}
.varal:before{content:"";position:absolute;left:0;right:0;top:14px;height:2px;background:#8a6a54}
.fotos{display:flex;gap:18px;flex-wrap:wrap;justify-content:center}
.foto{width:210px;background:#f6efe4;color:#33231c;padding:10px 10px 26px;position:relative;
box-shadow:0 14px 28px rgba(0,0,0,.65);transform:rotate(-1.6deg);cursor:pointer;border:0;text-align:left;font-family:Georgia,serif}
.foto:nth-child(2){transform:rotate(1.4deg)}.foto:nth-child(3){transform:rotate(-.8deg)}
.foto:before{content:"";position:absolute;top:-16px;left:50%;margin-left:-7px;width:14px;height:26px;
background:linear-gradient(#d9b380,#b98d54);border-radius:3px;box-shadow:inset 0 -8px 0 rgba(0,0,0,.25)}
.foto .quadro{height:130px;position:relative;overflow:hidden}
.foto .quadro i{position:absolute;background:rgba(255,255,255,.65)}
.foto .legenda{font-family:monospace;font-size:12px;margin-top:8px}
.foto.sel{outline:3px solid #ff5a3c}
.bandejas{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:26px}
@media(max-width:760px){.bandejas{grid-template-columns:1fr}}
.bandeja{background:linear-gradient(170deg,#2b1712,#1d0f0c);border:3px solid #5c3428;border-radius:12px;padding:14px}
.bandeja h2{margin:0 0 4px;font-size:17px}
.bandeja .liquido{height:54px;border-radius:8px;margin:10px 0;position:relative;overflow:hidden;
background:linear-gradient(180deg,rgba(255,110,70,.5),rgba(160,40,20,.65))}
.bandeja:nth-child(2) .liquido{background:linear-gradient(180deg,rgba(255,170,90,.45),rgba(170,80,30,.6))}
.bandeja:nth-child(3) .liquido{background:linear-gradient(180deg,rgba(240,220,200,.35),rgba(120,90,70,.55))}
.bandeja .liquido:after{content:"";position:absolute;inset:0;
background:repeating-linear-gradient(115deg,transparent 0 14px,rgba(255,255,255,.14) 14px 16px)}
label{display:block;font-family:monospace;font-size:12px;color:#d8a88f;margin-top:10px}
input[type=range]{width:100%;accent-color:#ff5a3c}
.valor{font-family:monospace;color:#ffb84d}
pre{background:#0f0605;border:1px solid #5c3428;border-radius:10px;padding:14px;overflow:auto;
font-size:13px;line-height:1.55;white-space:pre-wrap;margin-top:18px}
button.acao{cursor:pointer;background:#c93a22;color:#fff;border:0;border-radius:8px;padding:9px 16px;
font-family:Arial,sans-serif;font-weight:bold;margin-top:12px}
</style></head><body><div class="lab">
<h1>ARA 809 · Fotografia<small>direção de foto, edição e curadoria de ensaios — tudo nesta máquina</small></h1>
<span class="luz">● LUZ VERMELHA · NÃO ABRA A PORTA</span>
<div class="varal"><div class="fotos" id="fotos"></div></div>
<div class="bandejas">
<div class="bandeja"><h2>1 · Revelador — profundidade de campo</h2><div class="liquido"></div>
<label>focal <span class="valor" id="vfocal">50 mm</span></label>
<input type="range" id="focal" min="14" max="200" step="1" value="50">
<label>abertura <span class="valor" id="vabertura">f/2.8</span></label>
<input type="range" id="abertura" min="0" max="7" step="1" value="2">
<label>distância do foco <span class="valor" id="vdist">3 m</span></label>
<input type="range" id="dist" min="0.5" max="20" step="0.5" value="3">
<p class="valor" id="dof"></p></div>
<div class="bandeja"><h2>2 · Interruptor — exposição (EV)</h2><div class="liquido"></div>
<p id="ev"></p><p class="valor" id="pares"></p>
<button class="acao" id="btcontato">folha de contato (SVG)</button></div>
<div class="bandeja"><h2>3 · Fixador — EXIF da foto</h2><div class="liquido"></div>
<p id="exif"></p><p class="valor" id="sessoes"></p></div>
</div>
<pre id="saida">Clique numa foto do varal para ver a ficha dela. Mexa nos controles do revelador para recalcular a profundidade de campo.</pre>
</div>
<script>
const aberturas=[1.4,2,2.8,4,5.6,8,11,16];let demo=null;
const terco=(el)=>{for(const p of [33.33,66.66]){
 const v=document.createElement("i");v.style.cssText="left:"+p+"%;top:0;width:1px;height:100%";el.appendChild(v);
 const h=document.createElement("i");h.style.cssText="top:"+p+"%;left:0;height:1px;width:100%";el.appendChild(h);}};
async function dof(){const focal=+document.getElementById("focal").value;
 const abertura=aberturas[+document.getElementById("abertura").value];
 const distancia=+document.getElementById("dist").value;
 document.getElementById("vfocal").textContent=focal+" mm";
 document.getElementById("vabertura").textContent="f/"+abertura;
 document.getElementById("vdist").textContent=distancia+" m";
 const r=await fetch("/api/dof",{method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({focal,abertura,distancia})});const d=await r.json();
 document.getElementById("dof").textContent=r.ok?
  "hiperfocal "+d.hiperfocalM+" m · nítido de "+d.pertoM+" m a "+(d.longeM===null?"∞":d.longeM+" m")+" · total "+(d.totalM===null?"∞":d.totalM+" m")
  :"erro: "+d.erro;}
async function carregar(){demo=await (await fetch("/api/demo")).json();
 const caixa=document.getElementById("fotos");
 demo.imagens.forEach(img=>{const b=document.createElement("button");b.className="foto";
  const q=document.createElement("div");q.className="quadro";
  q.style.background="linear-gradient(160deg,rgb("+img.corMedia.join(",")+"),#241210)";
  terco(q);b.appendChild(q);
  const leg=document.createElement("div");leg.className="legenda";
  leg.textContent=img.nome+" · nitidez "+img.nitidez;b.appendChild(leg);
  b.onclick=()=>{document.querySelectorAll(".foto").forEach(f=>f.classList.remove("sel"));b.classList.add("sel");
   document.getElementById("saida").textContent=img.nome+"\\nnitidez (variância do laplaciano): "+img.nitidez+
   "\\nexposição média: "+img.media+" · estourados "+img.estouradosPct+"% · esmagados "+img.esmagadosPct+"%";};
  caixa.appendChild(b);});
 const e=demo.exif;
 document.getElementById("exif").textContent=e.fabricante+" "+e.modelo+" · "+e.lente+" · ISO "+e.iso+
  " · f/"+e.abertura+" · "+e.velocidade+" · "+e.distanciaFocalMm+" mm · "+e.dataHora;
 document.getElementById("ev").textContent="foto do exemplo: EV100 "+demo.ev+" (f/4 a 1/250)";
 document.getElementById("pares").textContent=demo.pares.map(p=>"f/"+p.abertura+" "+p.velocidade).join(" · ");
 document.getElementById("sessoes").textContent=demo.sessoes.map((s,i)=>
  "sessão "+(i+1)+": "+s.fotos.length+" fotos, melhor "+s.melhor).join(" · ");
 dof();}
for(const id of ["focal","abertura","dist"])document.getElementById(id).addEventListener("input",dof);
document.getElementById("btcontato").onclick=async()=>{
 document.getElementById("saida").textContent=await (await fetch("/api/contato")).text();};
carregar();
</script></body></html>
`;
