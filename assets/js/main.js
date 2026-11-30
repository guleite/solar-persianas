/* Página: abertura, hero interativo e animações de rolagem. */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, G = window.gsap, ST = window.ScrollTrigger;
  const largo = matchMedia('(min-width: 821px)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const anima = G && ST && !calmo;
  if (G && ST) { G.registerPlugin(ST); G.ticker.lagSmoothing(0); }

  /* ---------- rolagem suave ---------- */
  if (anima && window.Lenis && matchMedia('(hover: hover)').matches) {
    const l = window.SolarLenis = new Lenis({ lerp: .11, wheelMultiplier: 1 });
    l.on('scroll', ST.update); G.ticker.add(t => l.raf(t * 1000)); G.ticker.lagSmoothing(0);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return; const alvo = $(a.getAttribute('href')); if (!alvo) return;
    e.preventDefault(); history.replaceState(null, '', a.getAttribute('href'));
    if (window.SolarLenis) SolarLenis.scrollTo(alvo, { offset: alvo.id === 'inicio' ? 0 : -10, duration: 1.3 }); else alvo.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth' });
  });

  /* ---------- hero ---------- */
  const hc = $('#heroCanvas'), cord = $('#cordao'), fio = $('.cordao__fio'), pino = $('.cordao__pino'), val = $('.cordao__valor'), dica = $('.cordao__dica'), nLuz = $('#heroLuz');
  let hero, abertura = 0; // 0 fechada, 1 aberta
  const H = { v: 0 };
  function pintaCordao() {
    const h = cord.clientHeight, y = h * (.26 + .6 * (1 - H.v));
    fio.style.height = y + 'px'; [pino, val, dica].forEach(el => el.style.top = y + 'px');
    nLuz.textContent = Math.round(H.v * 100); cord.setAttribute('aria-valuenow', Math.round(H.v * 100));
  }
  function pintaHero() {
    const v = H.v; if (hero) { // até 70% gira as lâminas; daí em diante recolhe
      hero.s.tilt = 1 - clamp(v / .7, 0, 1) * .94; hero.s.drop = 1 - clamp((v - .7) / .3, 0, 1) * .9; hero.touch();
    }
    pintaCordao();
  }
  if (window.Solar) {
    hero = new Solar.RoomScene(hc, 'hero', { width: largo.matches ? 1600 : 1200, state: { blind: 'madeira', blindMat: 'nogueira', drop: 1, tilt: 1 } });
    hero.start(); new IntersectionObserver(([x]) => x.isIntersecting ? hero.start() : hero.stop()).observe(hc);
  }
  function posCordao() {
    if (!largo.matches) { cord.style.left = ''; pintaCordao(); return; }
    const r = hc.getBoundingClientRect(), a = hc.width / hc.height, w = Math.max(r.width, r.height * a), x = (w - r.width) / -2 + w * (725 / 1400);
    cord.style.left = clamp(x, r.width * .4, r.width * .64) + 'px'; pintaCordao();
  }
  posCordao(); addEventListener('resize', posCordao);
  const vai = (v, d = .5, e = 'power2.out') => { abertura = clamp(v, 0, 1); if (G && !calmo) G.to(H, { v: abertura, duration: d, ease: e, overwrite: true, onUpdate: pintaHero }); else { H.v = abertura; pintaHero(); } };
  let puxa = null;
  cord.addEventListener('pointerdown', e => { puxa = { y: e.clientY, v: H.v }; cord.setPointerCapture(e.pointerId); cord.classList.add('usado'); e.preventDefault(); });
  cord.addEventListener('pointermove', e => { if (puxa) vai(puxa.v - (e.clientY - puxa.y) / (cord.clientHeight * .6), .25); });
  ['pointerup', 'pointercancel'].forEach(n => cord.addEventListener(n, () => puxa = null));
  cord.addEventListener('keydown', e => { const d = { ArrowUp: .08, ArrowRight: .08, ArrowDown: -.08, ArrowLeft: -.08, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); cord.classList.add('usado'); vai(abertura + d, .3); } });

  /* ---------- abertura ---------- */
  const ab = $('.abre');
  function entraHero() {
    if (!anima) { H.v = .62; pintaHero(); ab.remove(); return; }
    const tl = G.timeline();
    tl.from('.hero .ln > span', { yPercent: 115, duration: 1.1, stagger: .09, ease: 'power4.out' }, .35)
      .from('.hero__sub, .hero__acoes', { autoAlpha: 0, y: 24, duration: .8, stagger: .12 }, 1)
      .from('.topo', { autoAlpha: 0, duration: .8, clearProps: 'all' }, .9)
      .from('.cordao', { yPercent: -60, duration: 1.2, ease: 'elastic.out(1, .75)' }, .5)
      .add(() => { if (!puxa && !cord.classList.contains('usado')) vai(.62, 2.6, 'power2.inOut'); }, .6);
  }
  if (!anima || !ab) entraHero();
  else {
    const caixa = $('.abre__laminas'), n = largo.matches ? 14 : 12;
    for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.style.cssText = `top:${i * 100 / n}%;height:${100 / n + .5}%`; caixa.append(s); }
    const cam = $$('.abre__logo path');
    const tl = G.timeline({ onComplete: () => ab.remove() });
    setTimeout(() => { if (ab.isConnected) tl.progress(1); }, 4500);
    tl.to(cam, { strokeDashoffset: 0, duration: .85, stagger: .07, ease: 'power2.inOut' }).to(cam, { fillOpacity: 1, duration: .35, stagger: .05 }, .55)
      .to('.abre__logo', { autoAlpha: 0, scale: .9, transformOrigin: '50% 50%', duration: .35 }, '+=.15')
      .to($$('i', caixa), { scaleY: 0, duration: .85, stagger: .045, ease: 'power3.inOut' }, '-=.2').add(entraHero, '-=1.05').to(caixa, { autoAlpha: 0, duration: .2 }, '-=.15');
  }

  /* ---------- topo ---------- */
  const topo = $('[data-topo]'), pux = $('.pux'); let ult = 0;
  const TEMA = [['inicio', ''], ['manifesto', 'claro'], ['simulador', 'escuro'], ['solucoes', 'claro'], ['projetos', 'claro'], ['cena', 'escuro'], ['processo', 'claro'], ['loja', 'escuro']];
  const links = $$('.topo__nav a');
  function rola() {
    const y = scrollY, vh = innerHeight; let tema = '', sec = '';
    for (const [id, t] of TEMA) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 60) tema = t; }
    for (const a of links) { const el = $(a.getAttribute('href')), r = el.getBoundingClientRect(); const pai = el.closest('.pin-spacer'); const b = pai ? pai.getBoundingClientRect() : r; if (b.top < vh * .4 && b.bottom > vh * .4) sec = a.getAttribute('href'); }
    topo.classList.toggle('claro', tema === 'claro'); topo.classList.toggle('escuro', tema === 'escuro');
    const noSim = !largo.matches && (() => { const r = $('#simulador').getBoundingClientRect(); return r.top < 40 && r.bottom > vh * .4; })();
    topo.classList.toggle('some', noSim || (y > ult && y > vh * .22));
    links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === sec));
    const rs = $('#simulador').getBoundingClientRect(); pux.classList.toggle('fora', y < vh * .55 || (rs.top < vh * .5 && rs.bottom > vh * .55));
    ult = y;
  }
  addEventListener('scroll', rola, { passive: true }); rola();

  /* ---------- lâminas das soluções ---------- */
  const lams = $$('.lam');
  function abreLam(l, ja) {
    lams.forEach(x => {
      const on = x === l && !(x.aberta && !ja); if (!!x.aberta === on && !ja) return; x.aberta = on;
      const c = $('.lam__corpo', x), b = $('h3 button', x); b.setAttribute('aria-expanded', on); c.inert = !on;
      if (!anima || ja) { c.style.height = on ? 'auto' : '0px'; return; }
      G.to(c, { height: on ? 'auto' : 0, duration: .85, ease: 'power3.inOut', overwrite: true, onComplete: () => ST.refresh() });
      if (on) G.fromTo($$('.lam__fotos img', x), { rotateX: -70, transformOrigin: '50% 0%', opacity: 0 }, { rotateX: 0, opacity: 1, duration: 1, stagger: .1, delay: .25, ease: 'power3.out', clearProps: 'transform,opacity' });
      if (on) G.fromTo($('.lam__txt', x), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: .7, delay: .55 });
    });
  }
  lams.forEach(l => $('h3 button', l).addEventListener('click', () => abreLam(l)));
  abreLam(lams[1], true);

  if (!anima) { $$('[data-palavras]').forEach(p => p.style.opacity = 1); return; }

  /* ---------- manifesto ---------- */
  $$('[data-palavras]').forEach(p => {
    [...p.childNodes].forEach(n => { if (n.nodeType !== 3) { n.classList.add('w'); return; } const f = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach(t => { if (!t.trim()) f.append(t); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = t; f.append(s); } }); n.replaceWith(f); });
    G.fromTo($$('.w', p), { opacity: .14 }, { opacity: 1, stagger: .12, ease: 'none', scrollTrigger: { trigger: p, start: 'top 82%', end: 'bottom 46%', scrub: .6 } });
  });
  G.fromTo('.manif__luz', { yPercent: -12 }, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.manif', start: 'top bottom', end: 'bottom top', scrub: .8 } });
  G.fromTo('.manif__foto img', { scale: 1.14, yPercent: -4 }, { scale: 1.02, yPercent: 4, ease: 'none', scrollTrigger: { trigger: '.manif__foto', start: 'top bottom', end: 'bottom top', scrub: .6 } });
  G.fromTo('.manif__icone path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, stagger: .12, ease: 'none', scrollTrigger: { trigger: '.manif__texto', start: 'top 96%', end: 'bottom 55%', scrub: .6 } });

  /* ---------- entradas simples ---------- */
  const sobe = (sel, o = {}) => $$(sel).forEach(el => G.from(el, Object.assign({ y: 38, autoAlpha: 0, duration: .95, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }, o)));
  sobe('.manif__texto, .sim__cab > *, .sol__cab > *, .proc__lado > *, .arq__txt > h2, .arq__txt > p, .arq__fatos > div, .dep h2, .faq h2, .faq details, .loja__txt > *');
  G.from('.lam h3 button', { xPercent: -6, autoAlpha: 0, duration: .9, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.lams', start: 'top 84%', once: true } });
  G.fromTo('.palco', { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.3, ease: 'power3.inOut', clearProps: 'clipPath', scrollTrigger: { trigger: '.sim__grade', start: 'top 82%', once: true } });
  $$('.arq__foto img, .loja__foto img').forEach(i => G.fromTo(i, { yPercent: -10 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: i.parentNode, start: 'top bottom', end: 'bottom top', scrub: .6 } }));
  G.from('.dep__foto', { clipPath: 'inset(0 0 100% 0)', duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: '.dep__grade', start: 'top 78%', once: true } });
  $$('.dep__q p').forEach(p => { const t = p.textContent.trim().split(/\s+/); p.innerHTML = t.map(w => `<span class="w" style="display:inline-block">${w}</span>`).join(' '); G.from($$('.w', p), { y: 18, opacity: 0, duration: .6, stagger: .025, ease: 'power2.out', scrollTrigger: { trigger: p, start: 'top 84%', once: true } }); });

  const mm = G.matchMedia();
  /* ---------- projetos no varão ---------- */
  mm.add('(min-width: 821px)', () => {
    const pista = $('#pista'), peças = $$('.pend', pista), dist = () => Math.max(0, pista.scrollWidth - innerWidth);
    const giro = peças.map(p => G.quickTo(p, 'rotation', { duration: .9, ease: 'elastic.out(1, .4)' }));
    let t;
    const tw = G.to(pista, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.proj', start: 'top top', end: () => '+=' + dist() * 1.05, pin: '.proj__fixo', scrub: .7, invalidateOnRefresh: true, anticipatePin: 1, onUpdate: s => { const v = clamp(s.getVelocity() / 420, -3, 3); giro.forEach((g, i) => g(v * (i % 2 ? 1 : .72))); clearTimeout(t); t = setTimeout(() => giro.forEach(g => g(0)), 110); } } });
    G.from(peças.slice(0, 5), { y: -60, autoAlpha: 0, duration: 1.1, stagger: .09, ease: 'power3.out', scrollTrigger: { trigger: '.proj', start: 'top 55%', once: true } });
    return () => { tw.kill(); G.set([pista, ...peças], { clearProps: 'all' }); };
  });
  /* ---------- faixas que abrem do centro ---------- */
  const fx = $('.cena__faixas'), nf = largo.matches ? 18 : 10;
  for (let i = 0; i < nf; i++) { const s = document.createElement('i'); s.style.cssText = `left:${i * 100 / nf}%;width:calc(${100 / nf}% + 1px);transform-origin:${i < nf / 2 ? 0 : 100}% 50%`; fx.append(s); }
  const cen = G.timeline({ scrollTrigger: { trigger: '.cena', start: 'top top', end: () => '+=' + innerHeight * 1.15, pin: '.cena__fixo', scrub: .7, anticipatePin: 1 } });
  cen.fromTo('.cena__veu', { opacity: .15 }, { opacity: 1, duration: .5 }, .4).fromTo('.cena__foto', { scale: 1.16 }, { scale: 1, duration: 1.4, ease: 'none' }, 0).fromTo('.cena blockquote', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .5 }, .5).to({}, { duration: .35 });
  G.to($$('i', fx), { scaleX: 0, duration: .55, ease: 'power2.inOut', stagger: { amount: .45, from: 'center' }, scrollTrigger: { trigger: '.cena', start: 'top 58%', end: () => '+=' + innerHeight * 1.05, scrub: .5 } });
  /* ---------- processo: faixas que descem ---------- */
  const gomos = $$('.gomo');
  G.timeline({ scrollTrigger: { trigger: '.romana', start: 'top 84%', end: 'top 12%', scrub: .7 } }).fromTo(gomos, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, stagger: 1, ease: 'none' });

  addEventListener('load', () => ST.refresh());
  document.fonts && document.fonts.ready.then(() => ST.refresh());
})();
