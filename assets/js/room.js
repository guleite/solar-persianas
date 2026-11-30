/* Solar Persianas — cena do simulador.
   Foto do ambiente (sol / sombra / noite) + persianas e cortinas desenhadas em canvas.
   Tudo em coordenadas de referência 1400 × 792. */
(function () {
  'use strict';
  const RW = 1400, RH = 792;
  const PATH = 'assets/sim/';

  const ROOMS = {
    hero: { frame: [398, 106, 1381, 586], glass: [411, 117, 1366, 575], segs: [[398, 725], [725, 1052], [1052, 1381]], ceil: 99, floor: 590, curtain: [330, 1400], soft: 1, night: 0, fg: 0 },
    sala: { frame: [290, 112, 1109, 585], glass: [307, 129, 1092, 570], segs: [[290, 700], [700, 1109]], ceil: 101, floor: 593, curtain: [214, 1186], soft: 1, night: 1, fg: 1 },
    quarto: { frame: [337, 121, 1062, 462], glass: [357, 142, 1043, 445], segs: [[337, 701], [701, 1062]], ceil: 95, floor: 634, curtain: [248, 1152], soft: 1, night: 1, fg: 1 },
    esc: { frame: [167, 140, 1234, 556], glass: [181, 150, 1221, 552], segs: [[167, 444], [444, 700], [700, 957], [957, 1234]], ceil: 140, floor: 584, curtain: [96, 1304], soft: 1, night: 1, fg: 1 }
  };

  /* Transmissões: D = sol direto, A = claridade difusa, V = vista externa */
  const BLINDS = {
    rolo: {
      nome: 'Rolô', mats: {
        tela5: { nome: 'Tela solar 5%', D: .07, A: .46, V: .36 },
        tela3: { nome: 'Tela solar 3%', D: .04, A: .34, V: .24 },
        tela1: { nome: 'Tela solar 1%', D: .02, A: .22, V: .11 },
        blackout: { nome: 'Blackout', D: 0, A: .015, V: 0 }
      }, cores: ['cal', 'areia', 'fendi', 'bronze', 'grafite'], cor: 'cal'
    },
    romana: {
      nome: 'Romana', mats: {
        linho: { nome: 'Linho', D: .03, A: .36, V: .03 },
        tela3: { nome: 'Tela solar 3%', D: .04, A: .32, V: .2 },
        blackout: { nome: 'Blackout', D: 0, A: .015, V: 0 }
      }, cores: ['cal', 'areia', 'fendi', 'cobre', 'grafite'], cor: 'areia'
    },
    madeira: {
      nome: 'Horizontal', mats: {
        nogueira: { nome: 'Madeira nogueira', hex: '#8a4a22', grao: .5 },
        freijo: { nome: 'Madeira freijó', hex: '#b88450', grao: .42 },
        ebano: { nome: 'Madeira ébano', hex: '#3d2a20', grao: .4 },
        branca: { nome: 'Madeira laqueada', hex: '#e9e3d8', grao: .08 },
        aluminio: { nome: 'Alumínio', hex: '#b9b3a8', grao: 0 }
      }
    },
    double: {
      nome: 'Double vision', mats: {
        trans: { nome: 'Translúcida', D: .03, A: .34, V: .05 },
        black: { nome: 'Blackout', D: .01, A: .12, V: .02 }
      }, cores: ['cal', 'areia', 'fendi', 'bronze', 'grafite'], cor: 'areia'
    },
    celular: {
      nome: 'Celular', mats: {
        trans: { nome: 'Translúcida', D: .02, A: .4, V: .01 },
        black: { nome: 'Blackout', D: 0, A: .015, V: 0 }
      }, cores: ['cal', 'areia', 'fendi', 'oliva', 'cobre'], cor: 'cal'
    }
  };
  const DRAPES = {
    voil: { nome: 'Voil' },
    wave: { nome: 'Onda' },
    prega: { nome: 'Prega americana' }
  };
  const FABRICS = {
    linho: { nome: 'Linho', D: .03, A: .26, V: .01, glow: .5 },
    blackout: { nome: 'Linho blackout', D: 0, A: .01, V: 0, glow: 0 },
    veludo: { nome: 'Veludo', D: 0, A: .02, V: 0, glow: .04 }
  };
  const VOILS = {
    voil: { nome: 'Voil', D: .1, A: .74, V: .34 },
    gaze: { nome: 'Gaze de linho', D: .08, A: .64, V: .26 }
  };
  const CORES = {
    cal: { nome: 'Cal', hex: '#f1ebe1' }, areia: { nome: 'Areia', hex: '#d8c7ad' }, fendi: { nome: 'Fendi', hex: '#a99988' },
    cobre: { nome: 'Cobre', hex: '#a2653c' }, terra: { nome: 'Terracota', hex: '#93503a' }, oliva: { nome: 'Oliva', hex: '#7b7858' },
    bronze: { nome: 'Bronze', hex: '#6a5644' }, grafite: { nome: 'Grafite', hex: '#4b4744' }, mar: { nome: 'Azul noite', hex: '#3d4a58' }
  };

  /* ---------- util ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const css = (c, a) => a === undefined ? `rgb(${c.map(v => v | 0).join(',')})` : `rgba(${c.map(v => v | 0).join(',')},${a})`;
  const mul = (c, k) => c.map(v => clamp(v * k, 0, 255));
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const cache = {};
  function load(name) {
    if (!cache[name]) cache[name] = new Promise((ok, no) => {
      const i = new Image(); i.decoding = 'async';
      i.onload = () => ok(i); i.onerror = () => { delete cache[name]; no(new Error('imagem ' + name)); };
      i.src = PATH + name + '.webp';
    });
    return cache[name];
  }

  /* trama de tecido para telas e linhos */
  let weaveTile;
  function weave() {
    if (weaveTile) return weaveTile;
    const c = canvas(128, 128), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 128; i++) {
      x.fillStyle = `rgba(60,48,36,${.05 + rnd() * .16})`; x.fillRect(0, i, 128, rnd() > .5 ? 1 : .6);
      x.fillStyle = `rgba(60,48,36,${.04 + rnd() * .14})`; x.fillRect(i, 0, rnd() > .5 ? 1 : .6, 128);
    }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * .5})`; x.fillRect(rnd() * 128, rnd() * 128, 6 + rnd() * 20, 1); }
    return (weaveTile = c);
  }
  const woods = {};
  function wood(hex, grao) {
    const k = hex + grao; if (woods[k]) return woods[k];
    const c = canvas(700, 24), x = c.getContext('2d'), base = rgb(hex);
    x.fillStyle = hex; x.fillRect(0, 0, 700, 24);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150 * grao * 2; i++) {
      const y = rnd() * 24, w = 80 + rnd() * 420, px = rnd() * 700 - 100;
      x.fillStyle = css(mul(base, rnd() > .5 ? .62 : 1.32), .12 + rnd() * .2);
      x.fillRect(px, y, w, .5 + rnd() * .9);
    }
    return (woods[k] = c);
  }

  /* ---------- cena ---------- */
  class RoomScene {
    constructor(el, room, opt = {}) {
      this.el = el; this.ctx = el.getContext('2d', { alpha: false });
      this.res = opt.width || 1600;
      el.width = this.res; el.height = Math.round(this.res * RH / RW);
      this.k = this.res / RW;
      this.base = canvas(el.width, el.height); this.fg = canvas(el.width, el.height);
      this.layer = canvas(el.width, el.height); this.sun = canvas(el.width, el.height);
      this.tint = {};
      this.s = Object.assign({
        noite: 0, wipe: 0, stripes: 1,
        blind: null, blindMat: null, blindCor: 'cal', drop: 0, tilt: .75,
        drape: null, fabric: 'linho', drapeCor: 'areia', close: 0,
        voil: null, voilCor: 'cal', voilClose: 0, drapeIn: 1, voilIn: 1
      }, opt.state || {});
      this.dirty = true; this.ready = false;
      let ult = 0, md = 16, nq = 0;
      this._tick = () => {
        if (!this.dirty || !this.ready) return; this.dirty = false;
        const t = performance.now(), d = t - ult; ult = t;
        if (d < 300) { md = md * .88 + d * .12; if (++nq > 14 && md > 62 && this._T) { this._T.reduz(); md = 16; nq = 0; } }
        this.render();
      };
      window.addEventListener('solar-gl', () => this.touch());
      this.setRoom(room);
    }
    start() { if (!this._on) { this._on = true; const loop = () => { this._raf = requestAnimationFrame(loop); this._tick(); }; loop(); } }
    stop() { this._on = false; cancelAnimationFrame(this._raf); }
    touch() { this.dirty = true; }
    async setRoom(name) {
      const R = ROOMS[name]; const token = this._token = {};
      const [sun, soft, night, fg] = await Promise.all([load(name), R.soft ? load(name + '-soft') : null, R.night ? load(name + '-night') : null, R.fg ? load(name + '-fg') : null]);
      if (this._token !== token) return;
      this.name = name; this.R = R; this.img = { sun, soft, night, fg };
      this.buildView(); this.ready = true; this.dirty = true;
      this.el.dispatchEvent(new CustomEvent('room', { detail: name }));
    }
    async ensure(names) { this.img2 = this.img2 || {}; await Promise.all(names.filter(n => !this.img2[n]).map(async n => { this.img2[n] = await load(n); })); this.dirty = true; }
    cor(k) { return CORES[k].hex; }
    /* materiais fotográficos: usa o WebGL quando existe e busca o que faltar */
    tecidos() {
      const T = this._T = window.SolarTecidos && window.SolarTecidos.pega();
      const falta = (T ? window.SolarTecidos.precisa(this.s) : [this.s.voil, this.s.drape].filter(Boolean)).filter(n => !(this.img2 && this.img2[n])), ch = falta.join();
      if (falta.length && this._falta !== ch) { this._falta = ch; this.ensure(falta).catch(() => {}); }
      return T;
    }

    /* luminância desfocada da vista, usada como silhueta nos tecidos translúcidos */
    buildView() {
      const g = this.R.glass, w = 120, h = Math.round(120 * (g[3] - g[1]) / (g[2] - g[0]));
      const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
      const i = this.img.sun, sx = i.width / RW, sy = i.height / RH;
      x.drawImage(i, g[0] * sx, g[1] * sy, (g[2] - g[0]) * sx, (g[3] - g[1]) * sy, 0, 0, w, h);
      try {
        const d = x.getImageData(0, 0, w, h);
        for (let p = 0; p < d.data.length; p += 4) {
          const l = (d.data[p] * .3 + d.data[p + 1] * .59 + d.data[p + 2] * .11) / 255;
          const v = 255 * clamp(.34 + .78 * Math.pow(l, .8), 0, 1);
          d.data[p] = v; d.data[p + 1] = v * .992; d.data[p + 2] = v * .972;
        }
        x.putImageData(d, 0, 0);
      } catch (e) { x.globalAlpha = .6; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
      this.view = c;
      this.direto = this.manchaSol();
    }
    /* onde o sol bate direto: diferença entre a foto com sol e a sem sol */
    manchaSol() {
      if (!this.img.soft) return null;
      const lim = this.name === 'hero' ? .1 : .3, w = 480, h = Math.round(w * RH / RW), c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
      try {
        x.drawImage(this.img.soft, 0, 0, w, h); const a = x.getImageData(0, 0, w, h); x.drawImage(this.img.sun, 0, 0, w, h); const b = x.getImageData(0, 0, w, h), o = b.data;
        for (let p = 0; p < o.length; p += 4) { const d = (o[p] + o[p + 1] + o[p + 2] - a.data[p] - a.data[p + 1] - a.data[p + 2]) / 765; const v = clamp((d - lim) / .2, 0, 1); o[p] = o[p + 1] = o[p + 2] = 0; o[p + 3] = 255 * v * v * (3 - 2 * v); }
        x.putImageData(b, 0, 0); return c;
      } catch (e) { return null; }
    }

    /* ---------- luz ---------- */
    light() {
      const s = this.s; let D = 1, A = 1, V = 1, stripe = 0;
      if (s.blind && s.drop > 0) {
        const m = this.mat(); let d, a, v;
        if (s.blind === 'madeira') { const o = 1 - s.tilt; d = 0; a = lerp(.03, .62, Math.pow(o, .7)); v = lerp(.01, .72, Math.pow(o, .8)); stripe = s.drop * Math.pow(o, .75); }
        else if (s.blind === 'double') { const o = 1 - s.tilt; d = lerp(m.D, .22, o); a = lerp(m.A, .62, o); v = lerp(m.V, .4, o); }
        else { d = m.D; a = m.A; v = m.V; }
        D *= 1 - s.drop * (1 - d); A *= 1 - s.drop * (1 - a); V *= 1 - s.drop * (1 - v);
      }
      if (s.voil && s.voilClose > 0) { const m = VOILS[s.voil], c = s.voilClose * s.voilIn; D *= 1 - c * (1 - m.D); A *= 1 - c * (1 - m.A); V *= 1 - c * (1 - m.V); stripe *= 1 - c * .9; }
      if (s.drape && s.close > 0) { const m = FABRICS[s.fabric], c = Math.pow(s.close, 1.2) * s.drapeIn; D *= 1 - c * (1 - m.D); A *= 1 - c * (1 - m.A); V *= 1 - c * (1 - m.V); stripe *= 1 - c; }
      return { D, A, V, stripe };
    }
    meters() {
      const l = this.light(), n = this.s.noite;
      return { luz: Math.round(100 * (.22 * Math.max(l.D, l.stripe * .5) + .78 * l.A)), vista: Math.round(100 * l.V), priv: Math.round(100 * clamp(1 - l.V * (n > .5 ? 1.25 : 1), 0, 1)) };
    }
    mat() { const b = BLINDS[this.s.blind]; return b.mats[this.s.blindMat] || b.mats[Object.keys(b.mats)[0]]; }

    /* ---------- pintura ---------- */
    draw(x, img, a) { if (!img || a <= .004) return; x.globalAlpha = a; x.drawImage(img, 0, 0, this.el.width, this.el.height); x.globalAlpha = 1; }
    render() {
      const s = this.s, R = this.R, k = this.k, W = this.el.width, H = this.el.height, L = this.light();
      this.L = L;
      const b = this.base.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over';
      this.draw(b, this.img.soft || this.img.sun, 1);
      const lift = L.A * (1 - L.D);
      if (lift > .02 && this.img.soft) { b.globalCompositeOperation = 'lighter'; this.draw(b, this.img.soft, clamp(lift * 1.05, 0, 1)); b.globalCompositeOperation = 'source-over'; }
      if (L.D < .98) { b.globalCompositeOperation = 'multiply'; b.globalAlpha = .62 * (1 - L.D); b.fillStyle = '#ffe4c8'; b.fillRect(0, 0, W, H); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; }
      const gloom = (1 - clamp(Math.max(L.A, L.D) / .25, 0, 1)) * .34;
      if (gloom > .01) { b.globalCompositeOperation = 'multiply'; b.globalAlpha = gloom; b.fillStyle = '#4a3020'; b.fillRect(0, 0, W, H); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; }
      this.draw(b, this.img.sun, L.D);
      if (s.stripes && L.stripe > .02) this.stripedSun(b, L.stripe);
      /* a paisagem não escurece com a cortina */
      b.save(); b.setTransform(k, 0, 0, k, 0, 0); b.beginPath(); b.rect(R.glass[0], R.glass[1], R.glass[2] - R.glass[0], R.glass[3] - R.glass[1]); b.clip(); b.setTransform(1, 0, 0, 1, 0, 0);
      this.draw(b, this.img.sun, 1); b.restore();
      if (s.noite > 0 && this.img.night) this.draw(b, this.img.night, s.noite);

      const x = this.ctx; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.drawImage(this.base, 0, 0);
      x.setTransform(k, 0, 0, k, 0, 0);
      this.level = lerp(lerp(.5, 1, clamp(Math.max(L.D, L.A * .95, L.stripe * .55), 0, 1)), .74, s.noite);
      this.warm = s.noite;

      const T = s.blind || s.voil || s.drape ? this.tecidos() : null;
      if (T) { const c = T.cena(this); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(c, 0, 0, W, H); }
      else {
        if (s.blind && s.drop > .001) this.paintBlind(x);
        if (s.voil && this.img2) this.paintVoil(x);
        if (s.drape && this.img2) this.paintDrape(x);
      }

      if (this.img.fg && (s.blind || s.voil || s.drape)) {
        const f = this.fg.getContext('2d'); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, W, H);
        f.drawImage(this.base, 0, 0); f.globalCompositeOperation = 'destination-in'; f.drawImage(this.img.fg, 0, 0, W, H);
        x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.fg, 0, 0);
      }
      if (s.wipe > .001) {
        x.setTransform(1, 0, 0, 1, 0, 0); x.save(); x.beginPath(); x.rect(0, 0, W * s.wipe, H); x.clip();
        x.drawImage(this.img.sun, 0, 0, W, H); if (s.noite > 0 && this.img.night) this.draw(x, this.img.night, s.noite); x.restore();
      }
    }

    /* luz em listras no piso quando a lâmina está entreaberta */
    stripedSun(b, amt) {
      const W = this.el.width, H = this.el.height, k = this.k, R = this.R, c = this.sun, x = c.getContext('2d');
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
      x.setTransform(k, 0, 0, k, 0, 0);
      const duty = clamp(1 - this.s.tilt, .08, .86), y0 = R.floor - 2; let y = y0, p = 5;
      while (y < RH) {
        const h = p * duty; const g = x.createLinearGradient(0, y, 0, y + p);
        const e = Math.min(.18, duty * .4);
        g.addColorStop(0, 'rgba(0,0,0,.12)'); g.addColorStop(e, 'rgba(0,0,0,1)'); g.addColorStop(clamp(duty, e + .01, .98), 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
        x.fillStyle = g; x.fillRect(0, y, RW, p); y += p; p *= 1.055;
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      /* fora da mancha de sol a claridade entra por igual */
      if (this.direto) { x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(this.direto, 0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgba(0,0,0,${.12 + .3 * duty})`; x.fillRect(0, 0, W, H); }
      else { x.fillStyle = 'rgba(0,0,0,.36)'; x.fillRect(0, 0, W, y0 * k); }
      x.globalCompositeOperation = 'source-in'; x.drawImage(this.img.sun, 0, 0, W, H);
      b.globalAlpha = clamp(amt * 1.05, 0, 1); b.drawImage(c, 0, 0); b.globalAlpha = 1;
    }

    litColor(hex, trans) {
      const c = rgb(hex); let k = this.level; let o = mul(c, k);
      if (trans) o = mix(o, mul(c, 1.06), clamp(trans, 0, 1) * (1 - this.warm));
      if (this.warm) o = mix(o, [c[0] * .86, c[1] * .74, c[2] * .58], this.warm * .85);
      return o;
    }

    /* ----- persianas ----- */
    paintBlind(x) {
      const R = this.R, s = this.s, f = R.frame;
      const yT = f[1] - 3, yB = f[3] + 3;
      R.segs.forEach((seg, i) => {
        const x0 = seg[0] + (i ? 1.6 : -2), x1 = seg[1] - (i < R.segs.length - 1 ? 1.6 : -2);
        this['b_' + s.blind](x, x0, x1, yT, yB, i);
      });
    }
    fabricFill(x, x0, x1, y0, y1, m, hex, silhouette) {
      const day = 1 - this.warm, col = this.litColor(hex, m.A * 1.15);
      const see = clamp(m.V * .72, 0, .34) * day + m.V * .25 * this.warm;
      x.globalAlpha = 1 - see; x.fillStyle = css(col); x.fillRect(x0, y0, x1 - x0, y1 - y0); x.globalAlpha = 1;
      const g = this.R.glass, t = clamp(silhouette * day, 0, 1);
      if (t > .02) {
        x.save(); x.beginPath(); x.rect(x0, y0, x1 - x0, y1 - y0); x.clip();
        x.globalCompositeOperation = 'multiply'; x.globalAlpha = t; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(this.view, g[0], g[1], g[2] - g[0], g[3] - g[1]); x.restore();
      }
      x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = .5; x.fillStyle = x.createPattern(weave(), 'repeat');
      x.translate(x0, y0); x.scale(.5, .5); x.fillRect(0, 0, (x1 - x0) * 2, (y1 - y0) * 2); x.restore();
    }
    rail(x, x0, x1, y, h, hex) {
      const c = this.litColor(hex), g = x.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, css(mul(c, 1.05))); g.addColorStop(.45, css(c)); g.addColorStop(1, css(mul(c, .72)));
      x.fillStyle = 'rgba(20,12,6,.28)'; x.fillRect(x0, y + h, x1 - x0, 4);
      x.fillStyle = g; x.fillRect(x0, y, x1 - x0, h);
    }
    bar(x, x0, x1, y, h, hex) {
      const c = this.litColor(hex), g = x.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, css(mul(c, .9))); g.addColorStop(.3, css(mul(c, 1.08))); g.addColorStop(1, css(mul(c, .62)));
      x.fillStyle = g; x.fillRect(x0, y, x1 - x0, h);
    }
    b_rolo(x, x0, x1, yT, yB) {
      const s = this.s, m = this.mat(), hex = CORES[s.blindCor].hex, y = yT + (yB - yT) * s.drop, black = s.blindMat === 'blackout';
      this.fabricFill(x, x0 + 3, x1 - 3, yT, y, m, hex, black ? 0 : .62);
      const sh = x.createLinearGradient(0, yT, 0, yT + 40); sh.addColorStop(0, 'rgba(20,12,6,.38)'); sh.addColorStop(1, 'rgba(20,12,6,0)');
      x.fillStyle = sh; x.fillRect(x0 + 3, yT, x1 - x0 - 6, Math.min(40, y - yT));
      if (black && this.warm < .6) { x.fillStyle = `rgba(255,244,222,${.75 * (1 - this.warm)})`; x.fillRect(x0 + 1, yT + 10, 1.5, y - yT - 12); x.fillRect(x1 - 2.5, yT + 10, 1.5, y - yT - 12); }
      const rh = hex === CORES.grafite.hex || hex === CORES.bronze.hex ? '#4a3f36' : '#d9d2c6';
      this.bar(x, x0 + 2, x1 - 2, y - 5, 6, rh); this.rail(x, x0, x1, yT - 9, 13, rh);
      x.strokeStyle = css(this.litColor('#c9beae'), .8); x.lineWidth = 1.1; x.setLineDash([1.4, 1.9]); x.beginPath(); x.moveTo(x1 - 7, yT + 4); x.lineTo(x1 - 7, yT + (yB - yT) * .62); x.stroke(); x.setLineDash([]);
    }
    b_romana(x, x0, x1, yT, yB) {
      const s = this.s, m = this.mat(), hex = CORES[s.blindCor].hex, len = yB - yT, n = 7, fold = len / n, drop = lerp(.16, 1, s.drop);
      const L = len * drop * (s.drop < .02 ? s.drop / .02 : 1); const gone = Math.round((1 - drop) * (n - 1) * 10) / 10; const stackH = gone * 7; const flat = Math.max(10, L - stackH);
      this.fabricFill(x, x0 + 2, x1 - 2, yT, yT + L, m, hex, s.blindMat === 'blackout' ? 0 : .4);
      for (let y = yT + fold; y < yT + flat - 4; y += fold) {
        const g = x.createLinearGradient(0, y - 12, 0, y + 9); g.addColorStop(0, 'rgba(40,24,12,0)'); g.addColorStop(.5, 'rgba(40,24,12,.2)'); g.addColorStop(.56, 'rgba(40,24,12,.42)'); g.addColorStop(.6, 'rgba(255,248,236,.28)'); g.addColorStop(1, 'rgba(255,248,236,0)');
        x.fillStyle = g; x.fillRect(x0 + 2, y - 12, x1 - x0 - 4, 21);
      }
      const c = this.litColor(hex, m.A * .5);
      for (let i = 0; i < Math.ceil(gone); i++) {
        const y = yT + flat + i * 7, h = 15; const g = x.createLinearGradient(0, y - 6, 0, y + h); g.addColorStop(0, css(mul(c, .7))); g.addColorStop(.35, css(mul(c, 1.03))); g.addColorStop(.8, css(mul(c, .84))); g.addColorStop(1, css(mul(c, .55)));
        x.fillStyle = g; x.fillRect(x0 + 2, y - 4, x1 - x0 - 4, h);
      }
      this.bar(x, x0 + 2, x1 - 2, yT + L + (gone ? 6 : 0) - 3, 4, hex); this.rail(x, x0, x1, yT - 8, 11, hex);
    }
    b_madeira(x, x0, x1, yT, yB) {
      const s = this.s, m = this.mat(), tex = wood(m.hex, m.grao), p = 10.6, len = yB - yT - 16, N = Math.ceil(len / p), t = clamp(s.tilt, 0, 1);
      const stackP = 2.3, total = len * s.drop, stackAll = N * stackP; let mN = N, y = yT + 12;
      if (total < len - .5) mN = clamp(Math.floor((total - stackAll) / (p - stackP)), 0, N);
      const vis = lerp(1.9, p * 1.03, Math.pow(t, .9)), k = this.level, w = x1 - x0 - 6;
      const back = (1 - this.warm) * (1 - t);
      const col = this.litColor(m.hex);
      for (let i = 0; i < mN; i++) {
        const cy = y + i * p + (p - vis) / 2;
        x.globalAlpha = 1; x.drawImage(tex, (i * 37) % 60, (i * 5) % 12, 600, 10, x0 + 3, cy, w, vis);
        x.globalAlpha = clamp(1 - k * .92 + (1 - this.warm) * (1 - t) * .22, 0, .72); x.fillStyle = '#140b06'; x.fillRect(x0 + 3, cy, w, vis);
        x.globalAlpha = 1;
        const g = x.createLinearGradient(0, cy, 0, cy + vis);
        g.addColorStop(0, `rgba(255,232,196,${.16 + back * .5})`); g.addColorStop(.28, 'rgba(255,232,196,.05)'); g.addColorStop(.62, 'rgba(20,10,4,.06)'); g.addColorStop(1, `rgba(16,8,3,${.2 + t * .34})`);
        x.fillStyle = g; x.fillRect(x0 + 3, cy, w, vis);
      }
      const ys = y + mN * p;
      for (let i = 0; i < N - mN; i++) { x.fillStyle = css(mul(col, i % 2 ? .62 : .95)); x.fillRect(x0 + 3, ys + i * stackP, w, stackP); }
      const yEnd = ys + (N - mN) * stackP;
      if (this.warm > 0) { x.fillStyle = `rgba(255,196,120,${.12 * this.warm})`; x.fillRect(x0 + 3, y, w, yEnd - y); }
      x.fillStyle = css(mul(this.litColor(m.grao > .3 ? m.hex : '#cfc7ba'), .82), .85);
      [.14, .5, .86].forEach(q => { x.fillRect(x0 + (x1 - x0) * q - .7, yT, 1.4, yEnd - yT); });
      this.bar(x, x0 + 2, x1 - 2, yEnd, 6, m.hex); this.rail(x, x0, x1, yT - 9, 19, m.hex);
    }
    b_double(x, x0, x1, yT, yB) {
      const s = this.s, m = this.mat(), hex = CORES[s.blindCor].hex, len = (yB - yT) * s.drop, b = 19, t = clamp(s.tilt, 0, 1);
      const day = 1 - this.warm, col = this.litColor(hex, m.A * .9);
      x.save(); x.beginPath(); x.rect(x0 + 3, yT, x1 - x0 - 6, len); x.clip();
      x.globalAlpha = lerp(.46, .62, this.warm); x.fillStyle = css(this.litColor(hex, .8 * day)); x.fillRect(x0, yT, x1 - x0, len); x.globalAlpha = 1;
      const bands = (off, k) => { for (let y = yT - b * 2 + off; y < yT + len; y += b * 2) { const g = x.createLinearGradient(0, y, 0, y + b); g.addColorStop(0, css(mul(col, k * .97))); g.addColorStop(.5, css(mul(col, k * 1.02))); g.addColorStop(1, css(mul(col, k * .93))); x.fillStyle = g; x.fillRect(x0, y, x1 - x0, b + .4); } };
      bands(b * t, .88); bands(0, 1);
      x.restore();
      const g = this.R.glass; if (day > .1) { x.save(); x.beginPath(); x.rect(x0 + 3, yT, x1 - x0 - 6, len); x.clip(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = .3 * day; x.drawImage(this.view, g[0], g[1], g[2] - g[0], g[3] - g[1]); x.restore(); }
      x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = .34; x.fillStyle = x.createPattern(weave(), 'repeat'); x.translate(x0 + 3, yT); x.scale(.5, .5); x.fillRect(0, 0, (x1 - x0 - 6) * 2, len * 2); x.restore();
      this.bar(x, x0 + 2, x1 - 2, yT + len - 4, 6, hex); this.rail(x, x0, x1, yT - 10, 15, hex);
    }
    b_celular(x, x0, x1, yT, yB) {
      const s = this.s, m = this.mat(), hex = CORES[s.blindCor].hex, N = 46, p = (yB - yT) / N, len = (yB - yT) * s.drop, pp = lerp(2, p, s.drop), col = this.litColor(hex, m.A * 1.2), day = 1 - this.warm;
      for (let i = 0; i < N; i++) {
        const y = yT + i * (len / N), h = len / N + .3; const g = x.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, css(mul(col, 1.05))); g.addColorStop(.48, css(mul(col, .96))); g.addColorStop(.52, css(mul(col, .8))); g.addColorStop(1, css(mul(col, .9)));
        x.fillStyle = g; x.fillRect(x0 + 2, y, x1 - x0 - 4, h);
      }
      const g = this.R.glass, t = m.A > .1 ? .5 * day : 0;
      if (t) { x.save(); x.beginPath(); x.rect(x0 + 2, yT, x1 - x0 - 4, len); x.clip(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = t; x.drawImage(this.view, g[0], g[1], g[2] - g[0], g[3] - g[1]); x.restore(); }
      this.bar(x, x0 + 1, x1 - 1, yT + len - 2, 7, hex); this.rail(x, x0, x1, yT - 8, 11, hex);
    }

    /* ----- cortinas ----- */
    tinted(sprite, hex, kind) {
      const key = sprite + hex + kind; if (this.tint[key]) return this.tint[key];
      const img = this.img2[sprite], n = img.width, c = canvas(n, n), x = c.getContext('2d');
      x.drawImage(img, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = hex; x.fillRect(0, 0, n, n);
      if (kind === 'veludo') { x.globalAlpha = .6; x.drawImage(img, 0, 0); x.globalAlpha = .1; x.globalCompositeOperation = 'screen'; const g = document.createElement('canvas'); g.width = g.height = n; const gx = g.getContext('2d'); gx.drawImage(img, 0, 0); gx.globalCompositeOperation = 'multiply'; gx.drawImage(img, 0, 0); gx.drawImage(img, 0, 0); gx.fillStyle = hex; gx.fillRect(0, 0, n, n); x.drawImage(g, 0, 0); x.globalAlpha = 1; }
      else if (kind === 'linho' || kind === 'blackout') { x.globalAlpha = .3; x.globalCompositeOperation = 'multiply'; x.fillStyle = x.createPattern(weave(), 'repeat'); x.fillRect(0, 0, n, n); x.globalAlpha = 1; }
      x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(img, 0, 0);
      return (this.tint[key] = c);
    }
    panels(sprite, c0, c1, y0, y1, close, stack, paint) {
      const l = this.layer.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.clearRect(0, 0, this.layer.width, this.layer.height);
      l.setTransform(this.k, 0, 0, this.k, 0, 0);
      const mid = (c0 + c1) / 2, w = lerp(stack, mid - c0 + 3, close);
      l.drawImage(sprite, c0, y0, w, y1 - y0);
      l.save(); l.translate(c1, y0); l.scale(-1, 1); l.drawImage(sprite, 0, 0, w, y1 - y0); l.restore();
      l.globalCompositeOperation = 'source-atop'; paint(l, w);
      return w;
    }
    blit(x) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.layer, 0, 0); x.restore(); }
    paintVoil(x) {
      const s = this.s, R = this.R, sp = s.voil === 'gaze' ? 'gaze' : 'voil'; if (!this.img2[sp] || s.voilIn < .01) return;
      const [c0, c1] = R.curtain, day = 1 - this.warm, g = R.glass, y0 = R.ceil, y1 = lerp(R.ceil + 1, R.floor + 1, s.voilIn);
      this.panels(this.tinted(sp, CORES[s.voilCor].hex, 'voil'), c0 + 10, c1 - 10, y0, y1, s.voilClose, 46, l => {
        const dark = lerp(.16, .34, this.warm); l.fillStyle = `rgba(38,26,16,${dark + (1 - this.level) * .4})`;
        l.fillRect(0, 0, g[0], RH); l.fillRect(g[2], 0, RW, RH); l.fillRect(g[0], 0, g[2] - g[0], g[1]); l.fillRect(g[0], g[3], g[2] - g[0], RH);
        if (this.warm) { const n = l.createLinearGradient(0, y0, 0, y1); n.addColorStop(0, `rgba(255,206,140,${.5 * this.warm})`); n.addColorStop(.5, `rgba(120,78,44,${.42 * this.warm})`); n.addColorStop(1, `rgba(60,36,20,${.55 * this.warm})`); l.fillStyle = n; l.fillRect(0, 0, RW, RH); }
        if (day > .2) { const n = l.createLinearGradient(0, g[1], 0, g[3]); n.addColorStop(0, `rgba(255,252,244,${.22 * day})`); n.addColorStop(1, 'rgba(255,252,244,0)'); l.fillStyle = n; l.fillRect(g[0], g[1], g[2] - g[0], g[3] - g[1]); }
      });
      this.blit(x);
    }
    paintDrape(x) {
      const s = this.s, R = this.R, f = FABRICS[s.fabric], sp = s.drape; if (!this.img2[sp] || s.drapeIn < .01) return;
      const [c0, c1] = R.curtain, y0 = R.ceil, y1 = lerp(R.ceil + 1, R.floor + 2, s.drapeIn), g = R.glass, day = 1 - this.warm;
      const stack = (c1 - c0) * .115, w = lerp(stack, (c1 - c0) / 2, s.close);
      [[c0, -1], [c1, 1]].forEach(([e, d]) => { const n = x.createLinearGradient(e, 0, e + d * 26, 0); n.addColorStop(0, 'rgba(30,18,10,.34)'); n.addColorStop(1, 'rgba(30,18,10,0)'); x.fillStyle = n; x.fillRect(d < 0 ? e - 26 : e, y0 + 4, 26, y1 - y0 - 4); });
      if (s.close < .97) [[c0 + w, 1], [c1 - w, -1]].forEach(([e, d]) => { const n = x.createLinearGradient(e, 0, e + d * 16, 0); n.addColorStop(0, 'rgba(30,18,10,.3)'); n.addColorStop(1, 'rgba(30,18,10,0)'); x.fillStyle = n; x.fillRect(d > 0 ? e : e - 16, y0 + 4, 16, y1 - y0 - 6); });
      this.panels(this.tinted(sp, CORES[s.drapeCor].hex, s.fabric), c0, c1, y0, y1, s.close, stack, l => {
        const dark = clamp((1 - this.level) * 1.22 + .06, 0, .7); l.fillStyle = `rgba(30,19,11,${dark})`; l.fillRect(0, 0, RW, RH);
        if (f.glow && day > .05) { const n = l.createRadialGradient((g[0] + g[2]) / 2, g[1] + 120, 60, (g[0] + g[2]) / 2, (g[1] + g[3]) / 2, (g[2] - g[0]) * .58); n.addColorStop(0, `rgba(255,238,208,${f.glow * .42 * day})`); n.addColorStop(1, 'rgba(255,238,208,0)'); l.fillStyle = n; l.fillRect(g[0], g[1], g[2] - g[0], g[3] - g[1]); }
        let n = l.createLinearGradient(0, y0, 0, y0 + 46); n.addColorStop(0, `rgba(24,14,8,${.36 * day})`); n.addColorStop(1, 'rgba(24,14,8,0)'); l.fillStyle = n; l.fillRect(0, 0, RW, y0 + 46);
        n = l.createLinearGradient(0, y1 - 70, 0, y1); n.addColorStop(0, 'rgba(24,14,8,0)'); n.addColorStop(1, 'rgba(24,14,8,.3)'); l.fillStyle = n; l.fillRect(0, y1 - 70, RW, 72);
        if (this.warm) { n = l.createLinearGradient(0, y0, 0, y1); n.addColorStop(0, `rgba(255,200,128,${.46 * this.warm})`); n.addColorStop(.4, `rgba(150,92,48,${.2 * this.warm})`); n.addColorStop(1, `rgba(30,16,8,${.42 * this.warm})`); l.fillStyle = n; l.fillRect(0, 0, RW, RH); }
      });
      this.blit(x);
      const cs = x.createLinearGradient(0, y1 - 1, 0, y1 + 7); cs.addColorStop(0, 'rgba(20,12,6,.34)'); cs.addColorStop(1, 'rgba(20,12,6,0)'); x.fillStyle = cs; x.fillRect(c0, y1 - 1, w, 8); x.fillRect(c1 - w, y1 - 1, w, 8);
    }
  }

  window.Solar = { RoomScene, ROOMS, BLINDS, DRAPES, FABRICS, VOILS, CORES, load };
})();
