const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = process.cwd();
const beforeDir = path.join(root, 'docs', 'app-captures-2026-11-06');
const afterDir = path.join(root, 'docs', 'app-captures-redesign-2026-11-06');
const outputDir = path.join(root, 'docs', 'redesign-comparison-2026-11-07');
const before = JSON.parse(fs.readFileSync(path.join(beforeDir, 'manifest.json'), 'utf8'));
const after = JSON.parse(fs.readFileSync(path.join(afterDir, 'manifest.json'), 'utf8'));
const afterByKey = new Map(after.results.map((item) => [`${item.role}:${item.name}`, item]));

const entries = before.results.filter((item) => item.screenshot).map((item) => {
  const next = afterByKey.get(`${item.role}:${item.name}`);
  if (!next?.screenshot) throw new Error(`Falta captura nueva: ${item.role}:${item.name}`);
  for (const [dir, file] of [[beforeDir, item.screenshot], [afterDir, next.screenshot]]) {
    if (!fs.existsSync(path.join(dir, file))) throw new Error(`Falta archivo: ${path.join(dir, file)}`);
  }
  const bottom = item.bottomScreenshot && next.bottomScreenshot
    ? { before: `../app-captures-2026-11-06/${item.bottomScreenshot}`, after: `../app-captures-redesign-2026-11-06/${next.bottomScreenshot}` }
    : null;
  return {
    role: item.role,
    name: item.name,
    route: item.route,
    before: `../app-captures-2026-11-06/${item.screenshot}`,
    after: `../app-captures-redesign-2026-11-06/${next.screenshot}`,
    bottom,
    beforeError: item.error || (item.errors || []).join('; '),
    afterError: next.error || (next.errors || []).join('; '),
    overflowBefore: Number(item.documentWidth) > Number(item.viewportWidth),
    overflowAfter: Number(next.documentWidth) > Number(next.viewportWidth),
  };
});

fs.mkdirSync(outputDir, { recursive: true });
const data = JSON.stringify(entries).replace(/</g, '\\u003c');
const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>CasasEG · Antes y después</title>
  <style>
    :root{font-family:Inter,system-ui,sans-serif;color:#12233d;background:#eaf4fb}*{box-sizing:border-box}
    body{margin:0}header{padding:28px max(20px,calc((100vw - 1240px)/2));background:linear-gradient(130deg,#126fb9,#06479b);color:white}
    h1{margin:0 0 8px;font-size:clamp(26px,4vw,40px);letter-spacing:-.04em}header p{margin:0;line-height:1.5;color:#dceeff}
    main{max-width:1240px;margin:auto;padding:22px 20px 80px}.toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px}
    select,input,button{font:inherit;border:1px solid #c8daed;border-radius:13px;padding:11px 13px;background:#fff;color:#12233d}
    input{flex:1;min-width:190px}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}.count{margin-left:auto;font-size:13px;color:#4d637e}
    .panel{border:1px solid #d5e4f1;border-radius:23px;background:white;box-shadow:0 12px 38px rgba(21,82,136,.1);overflow:hidden}
    .panel-head{display:flex;align-items:center;gap:12px;padding:17px 20px;border-bottom:1px solid #e6f0f8;flex-wrap:wrap}
    h2{font-size:20px;letter-spacing:-.025em;margin:0}.route{font-size:13px;color:#647993}.role{background:#e6f1ff;color:#0758ac;border-radius:99px;padding:5px 10px;font-size:12px;font-weight:700}
    .screens{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:14px;background:#f3f9fd}.screen{min-width:0;border:1px solid #d5e4f1;border-radius:16px;overflow:hidden;background:#eaf3fa}
    .screen-label{padding:10px 13px;background:white;font-size:13px;font-weight:700}.screen img{display:block;width:min(100%,390px);height:auto;margin:auto}
    .note{padding:11px 16px;color:#55708c;font-size:12px}.warning{color:#9c4535}.footer{margin-top:18px;display:flex;justify-content:space-between;gap:10px}
    @media(max-width:700px){.screens{grid-template-columns:1fr}.count{width:100%;margin:0}}
  </style>
</head>
<body>
  <header><h1>CasasEG · Antes y después</h1><p>Comparación de las capturas de Playwright de la versión anterior y el rediseño premium. Mismo viewport: 390 × 844.</p></header>
  <main>
    <div class="toolbar"><select id="role" aria-label="Filtrar por rol"><option value="">Todos los roles</option><option value="guest">Visitante</option><option value="client">Cliente</option><option value="owner">Propietario</option><option value="admin">Administrador</option></select><input id="search" placeholder="Buscar pantalla o ruta" aria-label="Buscar pantalla"><select id="screen" aria-label="Elegir pantalla"></select><span class="count" id="count"></span></div>
    <section class="panel" id="panel"></section>
    <div class="footer"><button id="previous">← Anterior</button><button id="next">Siguiente →</button></div>
  </main>
  <script>
    const all = ${data};
    const role = document.querySelector('#role'), search = document.querySelector('#search'), selector = document.querySelector('#screen'), panel = document.querySelector('#panel'), count = document.querySelector('#count');
    let filtered = all, current = 0;
    const escape = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    function render(){
      const item = filtered[current];
      count.textContent = filtered.length ? (current + 1) + ' / ' + filtered.length + ' pantallas' : '0 pantallas';
      selector.innerHTML = filtered.map((entry,index) => '<option value="'+index+'">'+escape(entry.role+' · '+entry.name)+'</option>').join('');selector.value=String(current);
      document.querySelector('#previous').disabled=current<=0;document.querySelector('#next').disabled=current>=filtered.length-1;
      if(!item){panel.innerHTML='<div class="note">No hay capturas que coincidan con la búsqueda.</div>';return}
      const pair = (label,before,after) => '<div class="screens"><div class="screen"><div class="screen-label">Antes'+label+'</div><img loading="lazy" src="'+encodeURI(before)+'" alt="Antes: '+escape(item.name)+'"></div><div class="screen"><div class="screen-label">Después'+label+'</div><img loading="lazy" src="'+encodeURI(after)+'" alt="Después: '+escape(item.name)+'"></div></div>';
      panel.innerHTML='<div class="panel-head"><span class="role">'+escape(item.role)+'</span><h2>'+escape(item.name)+'</h2><span class="route">'+escape(item.route)+'</span></div>'+pair('',item.before,item.after)+(item.bottom?pair(' · zona inferior',item.bottom.before,item.bottom.after):'')+'<div class="note'+(item.afterError||item.overflowAfter?' warning':'')+'">Errores JS: antes '+(item.beforeError?'sí':'0')+' · después '+(item.afterError?'sí':'0')+' · desborde horizontal del documento: antes '+(item.overflowBefore?'sí':'no')+' · después '+(item.overflowAfter?'sí':'no')+'</div>';
    }
    function filter(){filtered=all.filter(item=>(!role.value||item.role===role.value)&&(!search.value||[item.name,item.route].join(' ').toLowerCase().includes(search.value.toLowerCase())));current=0;render()}
    role.onchange=filter;search.oninput=filter;selector.onchange=()=>{current=Number(selector.value);render()};
    document.querySelector('#previous').onclick=()=>{current--;render()};document.querySelector('#next').onclick=()=>{current++;render()};render();
  </script>
</body>
</html>`;
new vm.Script(html.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync(path.join(outputDir, 'index.html'), html);
const errorCount = entries.filter((entry) => entry.afterError).length;
const overflowCount = entries.filter((entry) => entry.overflowAfter).length;
const readme = [
  '# Comparación visual de CasasEG', '',
  `Pantallas comparadas: **${entries.length}**. Errores de JavaScript en las nuevas capturas: **${errorCount}**. Documentos con desborde horizontal: **${overflowCount}**.`, '',
  'Abre [la galería interactiva](./index.html) para ver cada pantalla antes y después con el mismo viewport.', '',
  '## Cambios observables', '',
  '- **Inicio:** cabecera azul con búsqueda, categorías en tarjetas y fotografías locales de respaldo. El carrusel de ofertas aparece justo después de las categorías, antes de las propiedades destacadas.',
  '- **Acceso y onboarding:** splash y acceso con fotografía de vivienda, jerarquía de titulares y botones de la marca.',
  '- **Perfil y propietario:** portada azul más amplia, navegación por pestañas consistente, métricas y tarjetas con bordes y sombras suaves.',
  '- **Pagos, planes y notificaciones:** métodos y planes como filas seleccionables; notificaciones con iconos, estados y tarjetas legibles.',
  '- **Resto de rutas:** superficies, textos, botones y separaciones comparten los mismos tokens de marca. Se conservaron la fuente Inter y los iconos existentes.', '',
  '## Alcance de la prueba', '',
  'Las capturas provienen de la versión web de Expo en Playwright. Los estados privados usan las cuentas demo incorporadas; los datos remotos ausentes muestran sus estados reales de vacío o error.', '',
  'El splash nativo del sistema operativo no puede fotografiarse con Playwright; la captura de splash corresponde al onboarding React. La auditoría adicional a 320 px cubre 52 rutas en [mobile-320-audit.json](../app-captures-redesign-2026-11-06/mobile-320-audit.json).', '',
  '| Rol | Pantalla | Antes | Después |', '| --- | --- | --- | --- |',
  ...entries.map((entry) => `| ${entry.role} | ${entry.name} | [PNG](${entry.before}) | [PNG](${entry.after}) |`), '',
];
fs.writeFileSync(path.join(outputDir, 'README.md'), readme.join('\n'));
console.log(JSON.stringify({ compared: entries.length, errorCount, overflowCount, outputDir }));
