/*
    Author: German Valencia
    Núcleo puro de la página de bienvenida del API (usuario 2026-11-29: «una página de inicio en la API que identifique que está arriba,
    una bienvenida que tenga un layout como del portal»; prueba en _pruebas/api-bienvenida.test.js, AD-16).
    Arma el HTML con la paleta y la estructura del portal porttos.co (encabezado, portada, tarjetas, pie). Todo el texto llega ya
    traducido en `textos` y los datos en `estado`; aquí solo se escapa y se compone. Sin recursos externos (ni fuentes ni imágenes) y sin
    datos sensibles: nada de servidores, variables de entorno ni mensajes del motor. Un script corto vuelve a pedir /api/salud cada 30 s
    y repinta el estado en sitio (regla 28: sin recargar la página).
*/

const escapar = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Segundos → { dias, horas, minutos } (enteros, sin negativos). */
function duracion(segundos) {
  const s = Math.max(0, Math.floor(Number(segundos) || 0));
  return { dias: Math.floor(s / 86400), horas: Math.floor((s % 86400) / 3600), minutos: Math.floor((s % 3600) / 60) };
}

/** Texto corto de la duración con las unidades traducidas: «2 d 3 h 15 min». */
function textoDuracion(segundos, u = { d: 'd', h: 'h', min: 'min' }) {
  const { dias, horas, minutos } = duracion(segundos);
  const partes = [];
  if (dias) partes.push(`${dias} ${u.d}`);
  if (dias || horas) partes.push(`${horas} ${u.h}`);
  partes.push(`${minutos} ${u.min}`);
  return partes.join(' ');
}

/** ISO → «2026-11-29 22:54:12 UTC» (lo mismo hace el script de la página al repintar); vacío si no es una fecha. */
function horaLegible(iso) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/.exec(String(iso || ''));
  return m ? `${m[1]} ${m[2]} UTC` : '';
}

const CLAVES = ['titulo', 'subtitulo', 'enLinea', 'api', 'baseDatos', 'conectada', 'sinConexion', 'horaServidor', 'version',
  'tiempoActivo', 'aplicaciones', 'sinAplicaciones', 'latidoNota', 'actualizado', 'pie', 'ms', 'd', 'h', 'min'];

/**
 * @param {object} p
 * @param {string} p.idioma  'es' | 'en' | …
 * @param {object} p.textos  textos ya traducidos (CLAVES)
 * @param {object} p.estado  { bd: { ok, ms }, hora (ISO), version, segundosActivo, aplicaciones: string[] }
 * @returns {string} HTML completo
 */
function armarPagina({ idioma = 'es', textos = {}, estado = {} }) {
  const T = {};
  for (const k of CLAVES) T[k] = escapar(textos[k] ?? k);
  const bd = estado.bd || {};
  const bdTexto = bd.ok ? `${T.conectada} · ${escapar(bd.ms)} ${T.ms}` : T.sinConexion;
  const apps = (estado.aplicaciones || []).filter(Boolean);
  const listaApps = apps.length
    ? apps.map((a) => `<li class="etiqueta">${escapar(a)}</li>`).join('')
    : `<li class="etiqueta etiqueta--suave">${T.sinAplicaciones}</li>`;
  const tiempo = escapar(textoDuracion(estado.segundosActivo, { d: textos.d || 'd', h: textos.h || 'h', min: textos.min || 'min' }));
  const anio = escapar(String(estado.hora || new Date().toISOString()).slice(0, 4));

  return `<!doctype html>
<html lang="${escapar(idioma)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${T.titulo}</title>
<style>
  :root { --fondo:#060D1A; --fondo-alterno:#08111F; --panel:#0D1A2E; --panel-alto:#122340; --borde:#1F3354; --texto:#EAF1FB;
    --texto-suave:#A9B9D0; --acento:#F28A3C; --primario:#2563C9; --exito:#2ED8B6; --peligro:#FF7A8A; --foco:#7DB6FF; --radio:14px;
    --titulos:'Poppins',system-ui,sans-serif; --cuerpo:'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; }
  *,*::before,*::after { box-sizing:border-box; }
  body { margin:0; min-height:100vh; display:flex; flex-direction:column; background:var(--fondo); color:var(--texto);
    font:16px/1.6 var(--cuerpo); -webkit-font-smoothing:antialiased; }
  h1,h2 { font-family:var(--titulos); line-height:1.2; margin:0; letter-spacing:-.01em; }
  a { color:var(--foco); }
  a:focus-visible { outline:3px solid var(--foco); outline-offset:3px; border-radius:6px; }
  .contenedor { width:100%; max-width:1080px; margin:0 auto; padding:0 20px; }
  header { border-bottom:1px solid var(--borde); background:rgba(6,13,26,.85); }
  header .contenedor { height:72px; display:flex; align-items:center; justify-content:space-between; gap:16px; }
  .marca { display:flex; align-items:center; gap:10px; font:700 20px var(--titulos); }
  .marca__punto { width:14px; height:14px; border-radius:50%; background:var(--acento); box-shadow:0 0 0 4px rgba(242,138,60,.18); }
  .estado-chip { display:inline-flex; align-items:center; gap:8px; padding:6px 14px; border-radius:999px; font:600 13px var(--titulos);
    border:1px solid var(--borde); background:var(--panel); }
  .estado-chip i { width:9px; height:9px; border-radius:50%; background:var(--exito); box-shadow:0 0 0 0 rgba(46,216,182,.6);
    animation:latido 2s infinite; }
  @keyframes latido { 70% { box-shadow:0 0 0 10px rgba(46,216,182,0); } 100% { box-shadow:0 0 0 0 rgba(46,216,182,0); } }
  @media (prefers-reduced-motion: reduce) { .estado-chip i { animation:none; } }
  main { flex:1; }
  .portada { padding:72px 0 40px; background:radial-gradient(900px 380px at 15% -10%, rgba(37,99,201,.28), transparent 70%),
    radial-gradient(700px 300px at 95% 10%, rgba(242,138,60,.14), transparent 70%); }
  .portada__antetitulo { color:var(--acento); font:600 13px var(--titulos); text-transform:uppercase; letter-spacing:.12em; }
  .portada h1 { font-size:clamp(30px,5vw,48px); margin:10px 0 14px; }
  .portada p { color:var(--texto-suave); max-width:640px; font-size:18px; margin:0; }
  .rejilla { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:16px; padding-top:8px; padding-bottom:40px; }
  .tarjeta { background:var(--panel); border:1px solid var(--borde); border-radius:var(--radio); padding:20px;
    box-shadow:0 18px 40px rgba(0,0,0,.35); }
  .tarjeta h2 { font-size:13px; color:var(--texto-suave); text-transform:uppercase; letter-spacing:.08em; font-weight:600; }
  .tarjeta__valor { margin-top:8px; font:600 20px var(--titulos); display:flex; align-items:center; gap:8px; word-break:break-word; }
  .ok { color:var(--exito); } .mal { color:var(--peligro); }
  .seccion { padding-bottom:48px; }
  .seccion h2.titulo { font-size:22px; margin-bottom:14px; }
  .etiquetas { list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:10px; }
  .etiqueta { padding:8px 14px; border-radius:10px; background:var(--panel-alto); border:1px solid var(--borde); font-weight:600; }
  .etiqueta--suave { color:var(--texto-suave); font-weight:400; }
  .nota { color:var(--texto-suave); font-size:14px; margin-top:12px; }
  code { background:var(--panel-alto); border:1px solid var(--borde); border-radius:6px; padding:2px 6px; font-size:14px; }
  footer { border-top:1px solid var(--borde); background:var(--fondo-alterno); color:var(--texto-suave); font-size:14px; }
  footer .contenedor { padding:22px 20px; display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; }
</style>
</head>
<body>
<header>
  <div class="contenedor">
    <div class="marca"><span class="marca__punto" aria-hidden="true"></span>${T.titulo}</div>
    <span class="estado-chip" role="status"><i aria-hidden="true"></i>${T.enLinea}</span>
  </div>
</header>
<main>
  <section class="portada">
    <div class="contenedor">
      <div class="portada__antetitulo">${T.api}</div>
      <h1>${T.enLinea}</h1>
      <p>${T.subtitulo}</p>
    </div>
  </section>
  <section class="contenedor rejilla" aria-label="${T.api}">
    <article class="tarjeta"><h2>${T.api}</h2><div class="tarjeta__valor ok">● ${T.enLinea}</div></article>
    <article class="tarjeta"><h2>${T.baseDatos}</h2>
      <div class="tarjeta__valor ${bd.ok ? 'ok' : 'mal'}" id="bd" data-conectada="${T.conectada}" data-sin-conexion="${T.sinConexion}"
        data-ms="${T.ms}">● ${bdTexto}</div></article>
    <article class="tarjeta"><h2>${T.horaServidor}</h2><div class="tarjeta__valor" id="hora">${escapar(horaLegible(estado.hora))}</div></article>
    <article class="tarjeta"><h2>${T.version}</h2><div class="tarjeta__valor">${escapar(estado.version)}</div></article>
    <article class="tarjeta"><h2>${T.tiempoActivo}</h2><div class="tarjeta__valor">${tiempo}</div></article>
  </section>
  <section class="contenedor seccion">
    <h2 class="titulo">${T.aplicaciones}</h2>
    <ul class="etiquetas">${listaApps}</ul>
    <p class="nota">${T.latidoNota} <a href="/api/salud"><code>/api/salud</code></a> · <span>${T.actualizado}</span>
      <span id="revisada">${escapar(horaLegible(estado.hora))}</span></p>
  </section>
</main>
<footer>
  <div class="contenedor"><span>© ${anio} · ${T.titulo}</span><span>${T.pie}</span></div>
</footer>
<script>
  (function () {
    var bd = document.getElementById('bd');
    function pintar() {
      fetch('/api/salud', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
        var ok = s && s.bd && s.bd.ok;
        bd.className = 'tarjeta__valor ' + (ok ? 'ok' : 'mal');
        bd.textContent = '● ' + (ok ? bd.dataset.conectada + ' · ' + s.bd.ms + ' ' + bd.dataset.ms : bd.dataset.sinConexion);
        var m = /^(\\d{4}-\\d{2}-\\d{2})T(\\d{2}:\\d{2}:\\d{2})/.exec((s && s.hora) || '');
        if (m) { var h = m[1] + ' ' + m[2] + ' UTC'; document.getElementById('hora').textContent = h; document.getElementById('revisada').textContent = h; }
      }).catch(function () { bd.className = 'tarjeta__valor mal'; bd.textContent = '● ' + bd.dataset.sinConexion; });
    }
    setInterval(pintar, 30000);
  })();
</script>
</body>
</html>`;
}

module.exports = { escapar, duracion, textoDuracion, horaLegible, armarPagina, CLAVES };
