/* Buscaminas del Bosque · un tablero por día, más difícil de lunes a domingo */
(() => {
  // [lado, bichos] según el día de la semana (lunes = 0). Editá acá la dificultad.
  const NIVELES = [[9, 10], [10, 17], [12, 28], [14, 42], [16, 58], [18, 76], [20, 96]];
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const $ = (s) => document.querySelector(s);

  const hoy = new Date();
  const dia = (hoy.getDay() + 6) % 7;
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const [N, MINAS] = NIVELES[dia];
  const TOTAL = N * N, SEGUROS = TOTAL - MINAS;
  const STORE = 'bosque-' + fecha;
  const URL_JUEGO = location.origin + location.pathname;

  // --- Semilla: todos los jugadores del día ven el mismo tablero ---
  let h = 2166136261;
  for (const c of 'bosque' + fecha) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h |= 0; h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const vecinos = (i) => {
    const r = Math.floor(i / N), c = i % N, out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc);
    }
    return out;
  };

  // Salida garantizada: arranca en un casillero con 0 (zona sin bichos) que se abre solo
  const inicio = (1 + Math.floor(rnd() * (N - 2))) * N + 1 + Math.floor(rnd() * (N - 2));
  const zona = new Set([inicio, ...vecinos(inicio)]);
  const candidatos = [...Array(TOTAL).keys()].filter((i) => !zona.has(i));
  for (let i = candidatos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [candidatos[i], candidatos[j]] = [candidatos[j], candidatos[i]]; }
  const mina = Array(TOTAL).fill(false);
  candidatos.slice(0, MINAS).forEach((i) => (mina[i] = true));
  const num = [...Array(TOTAL).keys()].map((i) => vecinos(i).filter((v) => mina[v]).length);

  // --- Estado ---
  const abierta = Array(TOTAL).fill(false), bandera = Array(TOTAL).fill(false);
  let terminado = null, explotada = -1, modoBandera = false, t0 = 0, previo = 0, timer = null;
  const celdas = [];

  const tablero = $('#tablero');
  tablero.style.setProperty('--n', N);
  for (let i = 0; i < TOTAL; i++) {
    const b = document.createElement('button');
    b.className = 'celda'; b.setAttribute('role', 'gridcell'); b.setAttribute('aria-label', 'Casillero');
    b.addEventListener('click', () => clic(i));
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); marcar(i); });
    tablero.appendChild(b); celdas.push(b);
  }
  $('#info').textContent = `${DIAS[dia][0].toUpperCase() + DIAS[dia].slice(1)} · ${N}×${N} con ${MINAS} bichos · el lunes vuelve a empezar fácil`;

  const segundos = () => Math.floor((previo + (t0 ? Date.now() - t0 : 0)) / 1000);
  const pad = (n) => String(Math.min(n, 999)).padStart(3, '0');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function pintar() {
    celdas.forEach((c, i) => {
      c.classList.toggle('abierta', abierta[i]);
      c.classList.toggle('bandera', bandera[i] && !abierta[i]);
      c.classList.toggle('boom', i === explotada);
      c.classList.toggle('mina', !!terminado && mina[i] && !bandera[i] && !abierta[i] || i === explotada);
      c.classList.toggle('falla', !!terminado && bandera[i] && !mina[i]);
      if (abierta[i] && num[i] > 0) { c.textContent = num[i]; c.dataset.n = num[i]; } else { c.textContent = ''; delete c.dataset.n; }
    });
    $('#bichos').textContent = pad(MINAS - bandera.filter(Boolean).length);
    $('#reloj').textContent = pad(segundos());
  }

  function arrancarReloj() {
    if (t0 || terminado) return;
    t0 = Date.now();
    timer = setInterval(() => ($('#reloj').textContent = pad(segundos())), 500);
  }

  function abrir(i) {
    const pila = [i];
    while (pila.length) {
      const k = pila.pop();
      if (abierta[k] || bandera[k]) continue;
      abierta[k] = true;
      if (mina[k]) { explotada = k; return; }
      if (num[k] === 0) pila.push(...vecinos(k));
    }
  }

  function clic(i) {
    if (terminado) return;
    if (modoBandera && !abierta[i]) return marcar(i);
    arrancarReloj();
    if (abierta[i]) { // acorde: abre alrededor si las banderas coinciden
      if (num[i] && vecinos(i).filter((v) => bandera[v]).length === num[i]) vecinos(i).forEach(abrir);
    } else if (!bandera[i]) abrir(i);
    revisar();
  }

  function marcar(i) {
    if (terminado || abierta[i]) return;
    arrancarReloj();
    bandera[i] = !bandera[i];
    revisar();
  }

  function revisar() {
    if (explotada >= 0) terminar(false);
    else if (abierta.filter(Boolean).length === SEGUROS) terminar(true);
    else { pintar(); guardar(); }
  }

  function terminar(gano) {
    clearInterval(timer);
    previo = segundos() * 1000; t0 = 0;
    if (gano) mina.forEach((m, i) => { if (m) bandera[i] = true; });
    terminado = { gano, seg: previo / 1000, pct: Math.round(100 * (abierta.filter((a, i) => a && !mina[i]).length / SEGUROS)) };
    pintar(); guardar();
    setTimeout(mostrarResultado, 700);
  }

  // --- Guardado: no se puede reiniciar el tablero del día refrescando ---
  function guardar() {
    try { localStorage.setItem(STORE, JSON.stringify({ a: abierta.map(Number).join(''), f: bandera.map(Number).join(''), e: explotada, p: segundos() * 1000, fin: terminado })); } catch (e) {}
  }
  function cargar() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (!s) return false;
      [...s.a].forEach((v, i) => (abierta[i] = v === '1')); [...s.f].forEach((v, i) => (bandera[i] = v === '1'));
      explotada = s.e; previo = s.p; terminado = s.fin;
      return true;
    } catch (e) { return false; }
  }

  // --- Resultado y compartir ---
  function mostrarResultado() {
    const r = terminado, fechaTxt = `${DIAS[dia]} ${hoy.getDate()}/${hoy.getMonth() + 1}`;
    const barra = '🟩'.repeat(Math.round(r.pct / 10)) + '⬜'.repeat(10 - Math.round(r.pct / 10));
    $('#rTitulo').textContent = r.gano ? '¡Limpiaste el bosque! 🌳' : '¡Pisaste un bichito! 🐛';
    $('#rDetalle').textContent = `${r.gano ? 'Resuelto' : 'Despejaste el ' + r.pct + '%'} en ${fmt(Math.round(r.seg))} · tablero ${N}×${N}`;
    $('#rBarra').textContent = barra;
    const mañana = DIAS[(dia + 1) % 7], [nm] = NIVELES[(dia + 1) % 7];
    $('#rProximo').textContent = dia === 6 ? 'El lunes vuelve a empezar con un 9×9.' : `Mañana, ${mañana}: tablero de ${nm}×${nm}.`;
    const texto = `🍄 Buscaminas del Bosque · ${fechaTxt}\n${r.gano ? '✅ Resuelto' : '💥 Exploté'} en ${fmt(Math.round(r.seg))} · ${N}×${N}\n${barra} ${r.pct}%\nJugá el de hoy:`;
    const completo = `${texto} ${URL_JUEGO}`, q = encodeURIComponent;
    $('#lnkWa').href = 'https://wa.me/?text=' + q(completo);
    $('#lnkX').href = `https://twitter.com/intent/tweet?text=${q(texto)}&url=${q(URL_JUEGO)}`;
    $('#lnkFb').href = `https://www.facebook.com/sharer/sharer.php?u=${q(URL_JUEGO)}&quote=${q(texto)}`;
    $('#btnShare').onclick = () => (navigator.share ? navigator.share({ text: texto, url: URL_JUEGO }).catch(() => {}) : copiar(completo));
    $('#btnCopiar').onclick = () => copiar(completo);
    $('#btnShare').hidden = !navigator.share;
    $('#btnResultado').hidden = false;
    if (!$('#resultado').open) $('#resultado').showModal();
  }
  function copiar(t) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => ($('#btnCopiar').textContent = '¡Copiado!'), () => prompt('Copiá tu resultado:', t));
  }

  // --- Botones ---
  $('#btnBandera').onclick = (e) => { modoBandera = !modoBandera; e.currentTarget.setAttribute('aria-pressed', modoBandera); };
  $('#btnClasico').onclick = (e) => {
    const on = document.body.classList.toggle('classic');
    e.currentTarget.setAttribute('aria-pressed', on);
    e.currentTarget.textContent = on ? '🍄 Vista Bosque' : '🖥️ Vista clásica';
    try { localStorage.setItem('bosque-vista', on ? 'classic' : ''); } catch (err) {}
  };
  $('#btnResultado').onclick = mostrarResultado;
  $('#btnCerrar').onclick = () => $('#resultado').close();
  try { if (localStorage.getItem('bosque-vista') === 'classic') $('#btnClasico').click(); } catch (e) {}

  // --- Arranque ---
  if (!cargar()) abrir(inicio);
  pintar();
  if (terminado) { $('#btnResultado').hidden = false; mostrarResultado(); }
})();
