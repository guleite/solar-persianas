/* Simulador: escolhe ambiente, modelo, material e cor; a peça é instalada com animação. */
(function () {
  'use strict';
  const { RoomScene, BLINDS, DRAPES, FABRICS, VOILS, CORES, load } = window.Solar;
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const cv = $('#simCanvas'); if (!cv) return;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, G = window.gsap;
  const movel = matchMedia('(max-width: 820px)').matches;
  const palco = $('#palco'), painel = $('#painel');
  const NOME_ROOM = { sala: 'Sala', quarto: 'Quarto', esc: 'Sala de reunião' };
  const AMB = { sala: 'Sala', quarto: 'Quarto', esc: 'Empresa' };
  const CORES_DRAPE = ['cal', 'areia', 'fendi', 'cobre', 'terra', 'oliva', 'mar', 'grafite'];
  /* escolha do visitante (o estado visual da cena é animado à parte) */
  const E = { room: 'sala', noite: false, blind: null, blindMat: null, blindCor: 'cal', drop: 100, tilt: 55, drape: null, fabric: 'linho', drapeCor: 'areia', close: 12, voil: null, voilClose: 100 };
  let cena, pronta = false;

  /* ---------- ícones dos modelos ---------- */
  const L = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const ICO = {
    rolo: `<path d="M8 6h46v5H8z" fill="currentColor"/><path d="M11 11h40v24H11z" fill="currentColor" opacity=".32"/><path d="M11 34h40v3H11z" fill="currentColor"/>`,
    romana: `<path d="M8 5h46v3H8z" fill="currentColor"/>${L(4, i => `<path d="M11 ${9 + i * 8}h40v7H11z" fill="currentColor" opacity="${.24 + i * .1}"/>`)}`,
    madeira: `<path d="M8 4h46v4H8z" fill="currentColor"/>${L(8, i => `<path d="M10 ${10 + i * 4}h42v2.4H10z" fill="currentColor"/>`)}<path d="M20 8v33M42 8v33" stroke="currentColor" stroke-width=".8"/>`,
    double: `<path d="M8 5h46v4H8z" fill="currentColor"/>${L(4, i => `<path d="M11 ${9 + i * 8}h40v4H11z" fill="currentColor" opacity=".9"/><path d="M11 ${13 + i * 8}h40v4H11z" fill="currentColor" opacity=".22"/>`)}`,
    celular: `<path d="M8 5h46v3H8z" fill="currentColor"/>${L(9, i => `<path d="M11 ${8 + i * 3.6}h40l-2 1.8 2 1.8H11l2-1.8z" fill="currentColor" opacity=".${i % 2 ? 34 : 5}"/>`)}`,
    voil: `<path d="M6 4h50v2H6z" fill="currentColor"/>${L(12, i => `<path d="M${9 + i * 4} 6q1.6 17 0 34" stroke="currentColor" fill="none" stroke-width="1" opacity=".6"/>`)}`,
    wave: `<path d="M6 4h50v2.4H6z" fill="currentColor"/>${L(4, i => `<path d="M${8 + i * 5.4} 6h4v35h-4z" fill="currentColor" opacity=".8"/><path d="M${34.4 + i * 5.4} 6h4v35h-4z" fill="currentColor" opacity=".8"/>`)}`,
    prega: `<path d="M6 4h50v2.4H6z" fill="currentColor"/>${L(4, i => `<path d="M${8 + i * 6} 6l1.2 6-2.4 29h5L${10.8 + i * 6} 12l.8-6z" fill="currentColor" opacity=".75"/><path d="M${36 + i * 6} 6l1.2 6-2.4 29h5L${38.8 + i * 6} 12l.8-6z" fill="currentColor" opacity=".75"/>`)}`
  };
  const svg = k => `<svg viewBox="0 0 62 44" aria-hidden="true">${ICO[k]}</svg>`;
  const botoes = (gr, itens, sel) => { const c = $(`[data-grupo="${gr}"]`); c.innerHTML = itens.map(i => `<button type="button" data-v="${i.k}" aria-pressed="${i.k === sel}"${i.t ? ` aria-label="${i.t}" title="${i.t}"` : ''}${i.c ? ` style="--c:${i.c}"` : ''}>${i.h}</button>`).join(''); };
  const marca = (gr, v) => $$(`[data-grupo="${gr}"] button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));

  function montaPainel() {
    botoes('blind', Object.keys(BLINDS).map(k => ({ k, h: svg(k) + BLINDS[k].nome })), E.blind);
    botoes('drape', [['wave', DRAPES.wave.nome], ['prega', 'Prega americana'], ['voil', 'Só leve']].map(([k, n]) => ({ k, h: svg(k) + n })), E.drape);
    botoes('fabric', Object.keys(FABRICS).map(k => ({ k, h: FABRICS[k].nome })), E.fabric);
    botoes('drapeCor', CORES_DRAPE.map(k => ({ k, h: '', t: CORES[k].nome, c: CORES[k].hex })), E.drapeCor);
    botoes('voilTipo', [['nada', 'Sem leve'], ['voil', VOILS.voil.nome], ['gaze', VOILS.gaze.nome]].map(([k, h]) => ({ k, h })), 'nada');
  }
  function painelBlind() {
    const b = E.blind && BLINDS[E.blind]; $('[data-dep="blind"]').hidden = !b; marca('blind', E.blind); if (!b) return;
    botoes('blindMat', Object.keys(b.mats).map(k => ({ k, c: b.mats[k].hex, h: (b.mats[k].hex ? '<i></i>' : '') + b.mats[k].nome })), E.blindMat);
    const cs = $('[data-cores="blind"]'); cs.hidden = !b.cores; if (b.cores) botoes('blindCor', b.cores.map(k => ({ k, h: '', t: CORES[k].nome, c: CORES[k].hex })), E.blindCor);
    $('[data-tilt]').hidden = !(E.blind === 'madeira' || E.blind === 'double');
  }
  function painelCortina() {
    marca('drape', E.drape || (E.voil ? 'voil' : null)); marca('fabric', E.fabric); marca('drapeCor', E.drapeCor); marca('voilTipo', E.voil || 'nada');
    $('[data-dep="drape"]').hidden = !E.drape; $('[data-dep="voil"]').hidden = !(E.drape || E.voil); $('[data-tirar="cortina"]').hidden = !(E.drape || E.voil);
    $('[data-slider="voilClose"]').closest('.regua').hidden = !E.voil;
  }
  function regua(n, v) { const i = $(`[data-slider="${n}"]`); if (!i) return; i.value = v; i.style.setProperty('--pc', v + '%'); i.nextElementSibling.textContent = Math.round(v) + '%'; }

  /* ---------- textos ---------- */
  const nomeP = () => E.blind ? `${BLINDS[E.blind].nome} em ${BLINDS[E.blind].mats[E.blindMat].nome.toLowerCase()}${BLINDS[E.blind].cores ? ' na cor ' + CORES[E.blindCor].nome.toLowerCase() : ''}` : '';
  const nomeC = () => { const p = []; if (E.drape) p.push(`${E.drape === 'wave' ? 'Cortina onda' : 'Cortina prega americana'} em ${FABRICS[E.fabric].nome.toLowerCase()} na cor ${CORES[E.drapeCor].nome.toLowerCase()}`); if (E.voil) p.push(VOILS[E.voil].nome.toLowerCase()); const t = p.join(' com '); return t.charAt(0).toUpperCase() + t.slice(1); };
  const tem = () => !!(E.blind || E.drape || E.voil);
  function resumo() {
    $('[data-res="p"]').textContent = E.blind ? nomeP() : 'nenhuma'; $('[data-res="c"]').textContent = (E.drape || E.voil) ? nomeC() : 'nenhuma';
    $('#simResumo').textContent = tem() ? [nomeP(), nomeC()].filter(Boolean).join(' + ') + '.' : 'Nada instalado ainda.';
    $('#simPedir').disabled = !tem(); $('#btnComp').disabled = !tem(); palco.classList.toggle('com', tem());
    if (!tem()) comparar(false);
  }
  window.SolarSim = { pedido: () => tem() ? { ambiente: AMB[E.room], solucao: [E.blind && 'Persiana', (E.drape || E.voil) && 'Cortina'].filter(Boolean), texto: `${NOME_ROOM[E.room]}: ${[nomeP(), nomeC()].filter(Boolean).join(' + ')}` } : null, E };

  /* ---------- animação da cena ---------- */
  const anim = (alvo, dur = .9, ease = 'power3.inOut', extra = {}) => {
    if (!cena) return;
    if (!G || calmo) { Object.assign(cena.s, alvo); cena.touch(); medir(); extra.onComplete && extra.onComplete(); return; }
    return G.to(cena.s, Object.assign({ duration: dur, ease, overwrite: 'auto', onUpdate: () => { cena.touch(); medir(); } }, alvo, extra));
  };
  const mz = { luz: 100, vista: 100, priv: 0 };
  function medir() { if (!cena) return; const v = cena.meters(); Object.keys(v).forEach(k => { if (mz[k] === v[k] && medir.ok) return; mz[k] = v[k]; const el = $(`[data-m="${k}"]`); el.style.setProperty('--v', v[k] / 100); $('b', el).textContent = v[k] + '%'; }); medir.ok = 1; }
  const garanteTecidos = async () => { const T = window.SolarTecidos; await cena.ensure(T && T.pega() ? T.precisa({ drape: E.drape, fabric: E.fabric, voil: E.voil }) : ['wave', 'prega', 'voil', 'gaze']); };

  function instalaBlind(tipo, op = {}) {
    const novo = E.blind !== tipo; E.blind = tipo; const b = BLINDS[tipo];
    if (!b.mats[E.blindMat]) E.blindMat = op.mat || (tipo === 'rolo' ? 'tela3' : Object.keys(b.mats)[0]); if (op.mat) E.blindMat = op.mat;
    if (op.cor) E.blindCor = op.cor; else if (b.cores && novo && !b.cores.includes(E.blindCor)) E.blindCor = b.cor;
    if (op.drop !== undefined) E.drop = op.drop; else if (novo) E.drop = tipo === 'romana' ? 70 : tipo === 'rolo' ? 82 : 100;
    if (op.tilt !== undefined) E.tilt = op.tilt; else if (novo) E.tilt = tipo === 'double' ? 25 : 45;
    regua('drop', E.drop); regua('tilt', E.tilt); painelBlind(); resumo();
    if (!cena) return;
    const poe = () => { Object.assign(cena.s, { blind: E.blind, blindMat: E.blindMat, blindCor: E.blindCor, drop: 0, tilt: tipo === 'madeira' ? .04 : tipo === 'double' ? 0 : 1 }); anim({ drop: E.drop / 100 }, 1.5, 'power2.inOut'); anim({ tilt: E.tilt / 100 }, .9, 'power2.inOut', { delay: 1.1, overwrite: false }); };
    if (novo && cena.s.blind && cena.s.drop > .05) anim({ drop: 0 }, .45, 'power2.in', { onComplete: poe }); else if (novo) poe();
    else { Object.assign(cena.s, { blindMat: E.blindMat, blindCor: E.blindCor }); anim({ drop: E.drop / 100, tilt: E.tilt / 100 }, .6); cena.touch(); medir(); }
  }
  async function instalaDrape(tipo, op = {}) {
    const novo = E.drape !== tipo; E.drape = tipo; if (op.fabric) E.fabric = op.fabric; if (op.cor) E.drapeCor = op.cor; if (op.close !== undefined) E.close = op.close;
    regua('close', E.close); painelCortina(); resumo(); if (!cena) return; await garanteTecidos(); if (E.drape !== tipo) return;
    const era = !!cena.s.drape; Object.assign(cena.s, { drape: tipo, fabric: E.fabric, drapeCor: E.drapeCor });
    if (novo && !era) { cena.s.close = .55; cena.s.drapeIn = 0; anim({ drapeIn: 1 }, 1.05, 'power2.out'); anim({ close: E.close / 100 }, 1.4, 'power3.inOut', { delay: .75, overwrite: false }); } else anim({ close: E.close / 100 }, .9);
    cena.touch(); medir();
  }
  async function instalaVoil(tipo, close) {
    const era = !!E.voil; E.voil = tipo; if (close !== undefined) E.voilClose = close; regua('voilClose', E.voilClose); painelCortina(); resumo(); if (!cena) return; await garanteTecidos(); if (E.voil !== tipo) return;
    cena.s.voil = tipo; if (!era) { cena.s.voilIn = 0; cena.s.voilClose = 1; anim({ voilIn: 1 }, 1.1, 'power2.out'); anim({ voilClose: E.voilClose / 100 }, .8, 'power2.inOut', { delay: .9, overwrite: false }); } else anim({ voilClose: E.voilClose / 100 }, .8); cena.touch(); medir();
  }
  function tiraBlind() { E.blind = null; painelBlind(); resumo(); anim({ drop: 0 }, .8, 'power2.in', { onComplete: () => { if (!E.blind) { cena.s.blind = null; cena.touch(); medir(); } } }); }
  function tiraDrape() { E.drape = null; painelCortina(); resumo(); if (cena && cena.s.drape) anim({ drapeIn: 0, close: 0 }, .7, 'power2.in', { onComplete: () => { if (!E.drape) { cena.s.drape = null; cena.touch(); medir(); } } }); }
  function tiraVoil() { E.voil = null; painelCortina(); resumo(); if (cena && cena.s.voil) anim({ voilIn: 0 }, .7, 'power2.in', { onComplete: () => { if (!E.voil) { cena.s.voil = null; cena.s.voilClose = 0; cena.touch(); medir(); } } }); }
  function limpar() { if (E.blind) tiraBlind(); if (E.drape) tiraDrape(); if (E.voil) tiraVoil(); rapido(null); }
  function rapido(k) { $$('[data-rapido]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rapido === k)); }
  function noite(v) { E.noite = v; const b = $('#diaNoite'); b.setAttribute('aria-pressed', v); $('.dianoite__txt', b).textContent = v ? 'Noite' : 'Dia'; anim({ noite: v ? 1 : 0 }, 1.1, 'power1.inOut', { overwrite: false }); }

  const RAPIDOS = {
    filtrada: () => { aba('c'); if (E.blind) tiraBlind(); instalaVoil('voil', 100); instalaDrape('wave', { fabric: 'linho', cor: 'areia', close: 4 }); },
    escuro: () => { aba('c'); if (E.voil) tiraVoil(); instalaBlind('rolo', { mat: 'blackout', cor: 'areia', drop: 100 }); instalaDrape('prega', { fabric: 'blackout', cor: 'fendi', close: 78 }); },
    vista: () => { aba('p'); if (E.drape) tiraDrape(); if (E.voil) tiraVoil(); instalaBlind('rolo', { mat: 'tela5', cor: 'cal', drop: 100 }); }
  };

  /* ---------- comparar ---------- */
  const comp = $('#palcoComp'), btnC = $('#btnComp'); let compOn = false, compV = .5;
  function poeComp(v) { compV = Math.max(.02, Math.min(.98, v)); comp.style.left = compV * 100 + '%'; comp.setAttribute('aria-valuenow', Math.round(compV * 100)); if (cena) { cena.s.wipe = daTela(compV); cena.touch(); } }
  /* o canvas usa object-fit: cover, então o corte é convertido da tela para a foto */
  function daTela(f) { const r = cv.getBoundingClientRect(), a = cv.width / cv.height, w = Math.max(r.width, r.height * a), sobra = (w - r.width) / 2; return (f * r.width + sobra) / w; }
  function comparar(v) { if (v === compOn) return; compOn = v; comp.hidden = !v; btnC.setAttribute('aria-pressed', v); if (!v) { if (cena) anim({ wipe: 0 }, .5, 'power2.out'); return; } if (G && !calmo && cena) { const o = { v: .02 }; G.to(o, { v: .5, duration: 1.1, ease: 'power3.inOut', onUpdate: () => poeComp(o.v) }); } else poeComp(.5); }
  btnC.addEventListener('click', () => comparar(!compOn));
  let arr = false; const mv = e => { const r = palco.getBoundingClientRect(); poeComp((e.clientX - r.left) / r.width); };
  comp.addEventListener('pointerdown', e => { arr = true; comp.setPointerCapture(e.pointerId); mv(e); }); comp.addEventListener('pointermove', e => arr && mv(e)); ['pointerup', 'pointercancel'].forEach(n => comp.addEventListener(n, () => arr = false));
  comp.addEventListener('keydown', e => { const d = { ArrowLeft: -.04, ArrowRight: .04 }[e.key]; if (d) { e.preventDefault(); poeComp(compV + d); } });

  /* ---------- eventos ---------- */
  function aba(k) { ['p', 'c'].forEach(x => { const on = x === k, b = $('#aba-' + x); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#pan-' + x).hidden = !on; }); $('.painel__rola').scrollTop = 0; }
  $('#aba-p').addEventListener('click', () => aba('p')); $('#aba-c').addEventListener('click', () => aba('c'));
  $('.abas').addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const k = $('#aba-p').getAttribute('aria-selected') === 'true' ? 'c' : 'p'; aba(k); $('#aba-' + k).focus(); } });
  painel.addEventListener('click', e => {
    const r = e.target.closest('[data-rapido]'); if (r) { iniciar(); rapido(r.dataset.rapido); RAPIDOS[r.dataset.rapido](); return; }
    const t = e.target.closest('[data-tirar]'); if (t) { rapido(null); if (t.dataset.tirar === 'blind') tiraBlind(); else { if (E.drape) tiraDrape(); if (E.voil) tiraVoil(); } return; }
    const b = e.target.closest('[data-grupo] button'); if (!b) return; const g = b.parentNode.dataset.grupo, v = b.dataset.v; iniciar(); rapido(null);
    if (g === 'blind') E.blind === v ? tiraBlind() : instalaBlind(v);
    else if (g === 'blindMat') { E.blindMat = v; marca(g, v); instalaBlind(E.blind); }
    else if (g === 'blindCor') { E.blindCor = v; marca(g, v); instalaBlind(E.blind); }
    else if (g === 'drape') { if (v === 'voil') { if (E.drape) tiraDrape(); if (!E.voil) instalaVoil('voil'); else if (!E.drape) tiraVoil(); } else E.drape === v ? tiraDrape() : instalaDrape(v); }
    else if (g === 'fabric') { E.fabric = v; marca(g, v); instalaDrape(E.drape); }
    else if (g === 'drapeCor') { E.drapeCor = v; marca(g, v); instalaDrape(E.drape); }
    else if (g === 'voilTipo') v === 'nada' ? E.voil && tiraVoil() : instalaVoil(v);
  });
  painel.addEventListener('input', e => {
    const n = e.target.dataset.slider; if (!n || !cena) return; const v = +e.target.value; E[n] = v; regua(n, v); rapido(null);
    if (G) G.killTweensOf(cena.s, n); cena.s[n] = v / 100; cena.touch(); medir();
  });
  palco.addEventListener('click', e => {
    const b = e.target.closest('[data-grupo="room"] button'); if (!b || E.room === b.dataset.v) return; E.room = b.dataset.v; marca('room', E.room); iniciar();
    if (!cena) return; const troca = () => cena.setRoom(E.room).then(() => { if (compOn) poeComp(compV); G && !calmo && G.to(cv, { opacity: 1, duration: .5 }); });
    if (G && !calmo) G.to(cv, { opacity: 0, duration: .28, onComplete: troca }); else troca();
  });
  $('#diaNoite').addEventListener('click', () => { iniciar(); noite(!E.noite); });
  $('#simLimpar').addEventListener('click', limpar);
  $('#simPedir').addEventListener('click', () => { const p = window.SolarSim.pedido(); if (p) window.SolarPopup.abrir({ origem: 'simulador', ambiente: p.ambiente, solucao: p.solucao, sim: p.texto }); });

  function iniciar() {
    if (pronta) return; pronta = true;
    cena = new RoomScene(cv, E.room, { width: movel ? 1200 : 1600, state: { drapeIn: 1, voilIn: 1 } }); cena.start(); window.SolarSim.cena = cena;
    cv.addEventListener('room', medir);
    new IntersectionObserver(([x]) => x.isIntersecting ? cena.start() : cena.stop(), { rootMargin: '200px' }).observe(palco);
    setTimeout(() => { const T = window.SolarTecidos; (T && T.pega() ? T.precisa({ drape: 'wave', voil: 'voil' }) : ['wave', 'voil']).forEach(n => load(n).catch(() => {})); }, 1500);
  }
  montaPainel(); painelBlind(); painelCortina(); resumo(); ['drop', 'tilt', 'close', 'voilClose'].forEach(n => regua(n, E[n]));
  new IntersectionObserver((x, o) => { if (x[0].isIntersecting) { iniciar(); o.disconnect(); } }, { rootMargin: '900px' }).observe(palco);
  window.SolarSim.iniciar = iniciar; window.SolarSim.instalaBlind = instalaBlind; window.SolarSim.instalaDrape = instalaDrape;
})();
