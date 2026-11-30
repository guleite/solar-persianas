/* Popup qualificador: o pedido é uma frase que a pessoa completa e que vira a mensagem do WhatsApp. */
(function () {
  'use strict';
  /* ======== CONFIGURAÇÃO ======== */
  const SOLAR_WHATSAPP = '5561981560666';  // WhatsApp do Linktree da Solar
  const SOLAR_LEAD_ENDPOINT = '';          // URL que recebe o lead em JSON (opcional)
  /* ============================== */

  /* rótulo do botão → como entra na frase */
  const AMBIENTES = { 'Sala': 'a sala', 'Quarto': 'o quarto', 'Cozinha': 'a cozinha', 'Varanda': 'a varanda', 'Empresa': 'a empresa', 'Imóvel inteiro': 'o imóvel inteiro' };
  const SOLUCOES = { 'Cortina': 'cortina', 'Persiana': 'persiana', 'Toldo': 'toldo', 'Papel de parede': 'papel de parede', 'Tapete ou carpete': 'tapete ou carpete', 'Ajuda para escolher': 'uma indicação' };
  const MOMENTOS = { 'Com pressa': 'com pressa', 'Em obra ou reforma': 'em obra ou reforma', 'Na fase de projeto': 'na fase de projeto', 'Especificando para um cliente': 'especificando para um cliente', 'Só pesquisando preço': 'só pesquisando preço' };
  const AJUDA = 'Ajuda para escolher', COM_JANELA = ['Cortina', 'Persiana', 'Toldo', AJUDA];

  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const pb = $('#pb'), folha = $('.pb__folha', pb), form = $('#pbForm'), frase = $('#pbFrase'), resp = $('#pbResp'), simEl = $('#pbSim');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, G = window.gsap;
  let volta, aberto = false, ativa = 'sol', solOk = false, enviado = false;
  const zero = () => ({ origem: '', ambiente: '', solucao: [], qtd: 1, larg: 180, alt: 150, semMedida: false, medidaOk: false, momento: '', nome: '', fone: '', bairro: '', sim: '' });
  let D = zero();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const m = cm => (cm / 100).toFixed(2).replace('.', ','), N = ' ';
  const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
  const pedeJanela = () => !D.solucao.length || D.solucao.some(s => COM_JANELA.includes(s));
  const coisa = () => { const v = D.solucao.length === 1 && D.solucao[0] === 'Toldo'; return D.qtd > 1 ? (v ? 'vãos' : 'janelas') : (v ? 'vão' : 'janela'); };

  const PASSOS = {
    sol: { p: 'O que você procura?', dica: 'Pode marcar mais de um.', ok: () => solOk && D.solucao.length > 0 },
    amb: { p: 'Para qual ambiente?', ok: () => !!D.ambiente },
    med: { p: 'Quantas, e de que tamanho?', dica: 'Só uma ideia. A medição final é no local.', ok: () => D.medidaOk },
    mom: { p: 'Em que momento você está?', ok: () => !!D.momento },
    contato: { p: 'Para onde a gente responde?', ok: () => false }
  };
  const passos = () => ['sol', 'amb', 'med', 'mom', 'contato'].filter(k => k !== 'med' || pedeJanela());

  /* pedaços da frase: [texto antes, passo, valor, largura da lacuna em em] */
  function pedacos() {
    const med = `${D.qtd}${N}${coisa()}` + (D.semMedida ? '' : ` de${N}${m(D.larg)}${N}×${N}${m(D.alt)}${N}m`);
    const p = [
      ['Quero ', 'sol', lista(D.solucao.map(s => SOLUCOES[s])), 6.4],
      [' para ', 'amb', AMBIENTES[D.ambiente] || '', 5.2]
    ];
    if (pedeJanela()) p.push([', em ', 'med', D.medidaOk || ativa === 'med' ? med : '', 5.6]);
    p.push(['. Estou ', 'mom', MOMENTOS[D.momento] || '', 6.2],
      [`. Meu nome${N}é `, 'contato', D.nome, 4.6], [`, o bairro${N}é `, 'contato', D.bairro, 4.6], [` e meu WhatsApp${N}é `, 'contato', D.fone, 5.4]);
    return p;
  }
  function pintaFrase() {
    const ordem = passos(), at = ordem.indexOf(ativa);
    const ps = pedacos(), pont = /^[.,]/; // a pontuação fica colada na lacuna para não abrir linha
    frase.innerHTML = ps.map(([antes, k, v, vazio], n) => {
      const i = ordem.indexOf(k), on = k === ativa && !enviado, dito = enviado || i <= at || PASSOS[k].ok();
      const edita = !on && !enviado && PASSOS[k].ok();
      const fim = ps[n + 1] ? (ps[n + 1][0].match(pont) || [''])[0] : '.';
      return `<span class="${dito ? 'dito' : ''}">${antes.replace(pont, '')}</span><span class="${v ? '' : 'jn'}"><span class="vl ${on ? 'on' : ''} ${v ? 'tem' : 'lac'}"${v ? '' : ` style="width:${vazio}em"`}${edita ? ` role="button" tabindex="0" data-ir="${k}" aria-label="Mudar: ${esc(v)}"` : ''}>${v ? esc(v) : '<i>a preencher</i>'}</span><span class="${dito ? 'dito' : ''}">${fim}</span></span>`;
    }).join('');
    folha.style.setProperty('--luz', enviado ? 1 : (ordem.filter(k => PASSOS[k].ok()).length / ordem.length).toFixed(2));
  }
  const ops = (obj, sel) => `<div class="ops">${Object.keys(obj).map(o => `<button type="button" data-op="${esc(o)}" aria-pressed="${[].concat(sel).includes(o)}">${esc(o)}</button>`).join('')}</div>`;
  const CORPO = {
    sol: () => ops(SOLUCOES, D.solucao) + `<button type="button" class="btn btn--cheio seguir" data-seguir${D.solucao.length ? '' : ' disabled'}><span>Seguir</span></button>`,
    amb: () => ops(AMBIENTES, D.ambiente),
    med: () => `<div class="vao"><svg class="vao__des" viewBox="0 0 260 180" aria-hidden="true"><rect class="vao__j"/><path class="vao__m"/><path class="vao__c"/></svg><div class="vao__ctl">
      <div class="qtd"><span>Quantidade</span><button type="button" data-q="-1" aria-label="Menos uma">−</button><output>${D.qtd}</output><button type="button" data-q="1" aria-label="Mais uma">+</button></div>
      <label class="regua"><span>Largura</span><input type="range" min="60" max="600" step="10" value="${D.larg}" data-md="larg"><output></output></label>
      <label class="regua"><span>Altura</span><input type="range" min="60" max="350" step="10" value="${D.alt}" data-md="alt"><output></output></label></div></div>
      <div class="pb__acoes"><button type="button" class="btn btn--cheio" data-seguir><span>É mais ou menos isso</span></button><button type="button" class="pb__txt" data-nao>Não sei a medida</button></div>`,
    mom: () => ops(MOMENTOS, D.momento),
    contato: () => `<div class="cmps">
      <label class="cmp" data-c="nome"><span>Nome</span><input name="nome" autocomplete="name" value="${esc(D.nome)}"><small>Escreva seu nome.</small></label>
      <label class="cmp" data-c="bairro"><span>Bairro ou cidade</span><input name="bairro" autocomplete="address-level2" value="${esc(D.bairro)}"><small>Diga onde fica.</small></label>
      <label class="cmp" data-c="fone"><span>WhatsApp</span><input name="fone" inputmode="tel" autocomplete="tel-national" placeholder="(61) 90000-0000" value="${esc(D.fone)}"><small>Confira o DDD.</small></label></div>
      <label class="lgpd"><input type="checkbox" name="lgpd"><span>Autorizo a Solar a usar estes dados para responder, conforme a <a href="privacidade.html" target="_blank" rel="noopener">política de privacidade</a>.</span></label>
      <button type="submit" class="btn btn--wa"><svg class="ico"><use href="#s-wa"/></svg><span>Continuar no WhatsApp</span></button>`
  };
  function pintaResp(foco) {
    const p = PASSOS[ativa];
    resp.innerHTML = `<p class="pb__perg" id="pbPerg"><b>${p.p}</b>${p.dica ? ` <span>${p.dica}</span>` : ''}</p>${CORPO[ativa]()}`;
    if (ativa === 'med') desenha();
    simEl.hidden = !D.sim; if (D.sim) simEl.innerHTML = `Montado no simulador: ${esc(D.sim)}. <button type="button" class="pb__txt" data-tirasim>Tirar</button>`;
    if (!foco) return;
    if (G && !calmo) G.fromTo($$('.pb__perg, .ops button, .vao, .pb__acoes, .cmp, .lgpd, .pb__resp > .btn', resp), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .5, stagger: .035, ease: 'power3.out', clearProps: 'all' });
    setTimeout(() => {
      const alvo = $('.ops button, input', resp); if (alvo && matchMedia('(hover: hover)').matches) alvo.focus({ preventScroll: true });
      const f = resp.getBoundingClientRect().bottom - form.getBoundingClientRect().bottom; if (f > 2) form.scrollBy({ top: f, behavior: calmo ? 'auto' : 'smooth' });
    }, 60);
  }
  function ir(k) { ativa = k; pintaFrase(); pintaResp(true); }
  const seguinte = () => ir(passos().find(k => !PASSOS[k].ok()));

  /* janela em linha fina, na proporção informada */
  function desenha() {
    const e = Math.min(206 / D.larg, 136 / D.alt), w = D.larg * e, h = D.alt * e, x = (260 - w) / 2, y = (180 - h) / 2 + 2;
    const r = $('.vao__j', resp); if (!r) return; Object.entries({ x, y, width: w, height: h }).forEach(([k, v]) => r.setAttribute(k, v));
    const n = D.larg > 320 ? 4 : D.larg > 150 ? 2 : 1; let d = ''; for (let i = 1; i < n; i++) d += `M${x + w * i / n} ${y}V${y + h}`;
    $('.vao__m', resp).setAttribute('d', d); $('.vao__c', resp).setAttribute('d', `M${x - 12} ${y - 9}H${x + w + 12}`);
    $$('[data-md]', resp).forEach(i => { i.style.setProperty('--pc', ((i.value - i.min) / (i.max - i.min) * 100) + '%'); i.nextElementSibling.textContent = m(+i.value) + ' m'; });
  }

  form.addEventListener('click', e => {
    const op = e.target.closest('[data-op]');
    if (op) {
      const v = op.dataset.op;
      if (ativa === 'sol') {
        if (v === AJUDA) D.solucao = D.solucao.includes(v) ? [] : [v];
        else { D.solucao = D.solucao.filter(x => x !== AJUDA); D.solucao = D.solucao.includes(v) ? D.solucao.filter(x => x !== v) : D.solucao.concat(v); }
        $$('[data-op]', resp).forEach(b => b.setAttribute('aria-pressed', D.solucao.includes(b.dataset.op)));
        $('[data-seguir]', resp).disabled = !D.solucao.length; pintaFrase();
      } else { D[ativa === 'amb' ? 'ambiente' : 'momento'] = v; $$('[data-op]', resp).forEach(b => b.setAttribute('aria-pressed', b === op)); pintaFrase(); setTimeout(seguinte, calmo ? 0 : 260); }
      return;
    }
    if (e.target.closest('[data-seguir]')) { if (ativa === 'sol') solOk = true; else { D.medidaOk = true; D.semMedida = false; } return seguinte(); }
    if (e.target.closest('[data-nao]')) { D.semMedida = true; D.medidaOk = true; return seguinte(); }
    const q = e.target.closest('[data-q]');
    if (q) { D.qtd = Math.max(1, Math.min(40, D.qtd + +q.dataset.q)); $('.qtd output', resp).textContent = D.qtd; D.semMedida = false; return pintaFrase(); }
    if (e.target.closest('[data-tirasim]')) { D.sim = ''; simEl.hidden = true; return; }
    const ed = e.target.closest('[data-ir]'); if (ed) ir(ed.dataset.ir);
  });
  form.addEventListener('keydown', e => { const ed = e.target.closest && e.target.closest('[data-ir]'); if (ed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ir(ed.dataset.ir); } });
  form.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.md) { D[t.dataset.md] = +t.value; D.semMedida = false; desenha(); pintaFrase(); }
    if (t.name === 'fone') {
      let n = t.value.replace(/\D/g, ''); if (n.length > 11 && n.startsWith('55')) n = n.slice(2); n = n.slice(0, 11);
      t.value = n.length > 6 ? `(${n.slice(0, 2)}) ${n.slice(2, n.length - 4)}-${n.slice(-4)}` : n.length > 2 ? `(${n.slice(0, 2)}) ${n.slice(2)}` : n;
    }
    if (['nome', 'fone', 'bairro'].includes(t.name)) { D[t.name] = t.value.trim(); t.closest('.cmp').classList.remove('erro'); pintaFrase(); }
    if (t.name === 'lgpd') t.closest('.lgpd').classList.remove('erro');
  });
  form.addEventListener('submit', e => {
    e.preventDefault(); if (ativa !== 'contato' || enviado) return;
    const falta = [];
    if (D.nome.length < 2) falta.push('nome'); if (D.bairro.length < 2) falta.push('bairro'); if (D.fone.replace(/\D/g, '').length < 10) falta.push('fone');
    falta.forEach(f => $(`[data-c="${f}"]`, form).classList.add('erro'));
    const ck = form.elements.lgpd; ck.closest('.lgpd').classList.toggle('erro', !ck.checked);
    if (falta.length) return $(`[data-c="${falta[0]}"] input`, form).focus();
    if (!ck.checked) return ck.focus();
    enviar();
  });

  function texto() {
    const f = (pedacos().map(([a, , v]) => a + v).join('') + '.').split(N).join(' ');
    return `Olá, Solar! ${f}` + (D.sim ? `\n\nMontei no simulador: ${D.sim}.` : '');
  }
  function enviar() {
    const url = `https://wa.me/${SOLAR_WHATSAPP}?text=${encodeURIComponent(texto())}`;
    if (SOLAR_LEAD_ENDPOINT) fetch(SOLAR_LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(D), keepalive: true }).catch(() => {});
    enviado = true; window.open(url, '_blank', 'noopener'); pintaFrase();
    resp.innerHTML = `<p class="pb__perg"><b>Pronto, ${esc(D.nome.split(' ')[0])}.</b> <span>Esta frase já está escrita na conversa. É só enviar.</span></p><a class="btn btn--wa" href="${url}" target="_blank" rel="noopener"><svg class="ico"><use href="#s-wa"/></svg><span>Abrir a conversa</span></a>`;
    form.scrollTo({ top: 0 });
  }

  function abrir(pre = {}) {
    if (aberto) return; aberto = true; enviado = false; volta = document.activeElement;
    const guarda = { nome: D.nome, fone: D.fone, bairro: D.bairro };
    D = Object.assign(zero(), guarda, { origem: pre.origem || '', sim: (pre.sim || '').replace(': ', ', ') });
    if (pre.ambiente) D.ambiente = pre.ambiente; if (pre.solucao) D.solucao = [].concat(pre.solucao); if (pre.momento) D.momento = pre.momento;
    solOk = D.solucao.length > 0; ativa = passos().find(k => !PASSOS[k].ok());
    pb.hidden = false; document.body.classList.add('trava'); window.SolarLenis && SolarLenis.stop();
    form.scrollTop = 0; pintaFrase(); pintaResp(false);
    if (G && !calmo) {
      G.fromTo('.pb__fundo', { opacity: 0 }, { opacity: 1, duration: .45 });
      G.fromTo(folha, { clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .85, ease: 'power3.inOut', clearProps: 'clipPath' });
      G.fromTo([$('.pb__topo', pb), frase, simEl, resp], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .6, stagger: .08, delay: .45, ease: 'power3.out', clearProps: 'opacity,transform' });
    }
    setTimeout(() => folha.focus({ preventScroll: true }), 60);
  }
  function fechar() {
    if (!aberto) return;
    const fim = () => { pb.hidden = true; aberto = false; document.body.classList.remove('trava'); window.SolarLenis && SolarLenis.start(); if (G) G.set([folha, '.pb__fundo'], { clearProps: 'all' }); folha.style.removeProperty('--luz'); volta && volta.focus && volta.focus({ preventScroll: true }); };
    if (G && !calmo) { G.to(folha, { clipPath: 'inset(0% 50% 0% 50%)', duration: .5, ease: 'power3.inOut' }); G.to('.pb__fundo', { opacity: 0, duration: .35, delay: .25, onComplete: fim }); } else fim();
  }
  pb.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) fechar(); });
  document.addEventListener('keydown', e => {
    if (!aberto) return;
    if (e.key === 'Escape') return fechar();
    if (e.key === 'Tab') {
      const f = $$('button:not(:disabled), input, a[href], [tabindex="0"]', folha).filter(x => x.offsetParent); if (!f.length) return;
      const a = f[0], z = f[f.length - 1], on = document.activeElement;
      if (e.shiftKey && (on === a || on === folha)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && on === z) { e.preventDefault(); a.focus(); }
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-abrir]'); if (!b) return;
    const sim = window.SolarSim && window.SolarSim.pedido ? window.SolarSim.pedido() : null;
    abrir({ origem: b.dataset.abrir, solucao: b.dataset.solucao, momento: b.dataset.momento, sim: sim ? sim.texto : '' });
  });
  window.SolarPopup = { abrir, fechar, get dados() { return D; }, texto };
})();
