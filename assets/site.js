/*
  Tenant Flow · script único do site

  Configuração:
  - GA_MEASUREMENT_ID: cole o ID do Google Analytics 4 (ex.: G-ABC123XYZ).
    Enquanto ele não for preenchido, nenhum script de análise é carregado.
  - WEB3FORMS_KEY: chave de acesso do Web3Forms (web3forms.com). É uma
    chave pública, feita para ficar no código do site. No plano grátis, o
    Web3Forms só permite 1 destinatário, e esse destinatário é configurado
    no PAINEL do Web3Forms.com (na chave de acesso), não aqui no código.
    Esta chave foi criada em 30/09/2026 com diego.asmar@gmail.com como
    destinatário, porque a chave anterior parou de entregar e-mail (o
    painel dela nunca foi confirmado). LEAD_RECIPIENTS[0] precisa ser
    sempre o mesmo e-mail cadastrado como destinatário lá no painel —
    trocar aqui não troca lá. Cópia automática (ccemail) para os demais
    exige o plano Pro.
  - Se o Web3Forms não responder, o visitante recebe um botão que abre o
    e-mail dele com o pedido já escrito para os três endereços. Nenhum
    pedido se perde em silêncio.

  Movimento: tudo que anima respeita a opção "reduzir movimento" do sistema
  e fica parado quando a parte da página não está visível.
*/
(() => {
  'use strict';

  const GA_MEASUREMENT_ID = 'G-DSCJDVT76G';
  const WEB3FORMS_KEY = '34eeddd8-7b11-44cd-8210-9bc5eee2cfbb';
  /* Principal: diego.asmar@gmail.com (é o destinatário cadastrado no
     painel do Web3Forms.com para esta chave — ver nota no topo do
     arquivo). Os outros dois ficam aqui porque o botão de fallback
     (e-mail manual) sempre escreve para todos. */
  const LEAD_RECIPIENTS = ['diego.asmar@gmail.com', 'contato@tenantflow.com.br', 'tenantflow@outlook.com'];
  const CONTACT_EMAIL = LEAD_RECIPIENTS.join(',');

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Google Analytics: só carrega com um ID válido e com o aceite do visitante. */
  let analyticsLoaded = false;
  function initAnalytics() {
    if (analyticsLoaded || !/^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID)) return;
    analyticsLoaded = true;

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    /* Sem o que vem depois do #: ali pode estar o domínio testado ou o link de
       um cliente, e nada disso deve ir para o Google. */
    window.gtag('config', GA_MEASUREMENT_ID, {
      page_location: window.location.href.split('#')[0]
    });
  }

  /* Aviso de cookies. A escolha fica no navegador do visitante. */
  const CONSENT_KEY = 'tf_consent';

  function initConsent() {
    let choice = null;
    try { choice = localStorage.getItem(CONSENT_KEY); } catch { /* pergunta de novo na próxima visita */ }

    if (choice === 'sim') initAnalytics();
    else if (choice !== 'nao') showConsent();

    document.querySelectorAll('[data-consent-open]').forEach((el) => el.addEventListener('click', () => showConsent(true)));
  }

  function showConsent(moveFocus) {
    let box = document.querySelector('.consent');
    if (!box) {
      box = document.createElement('section');
      box.className = 'consent';
      box.setAttribute('aria-label', 'Aviso de cookies');
      box.innerHTML = `
        <p>Usamos cookies do Google Analytics para saber quais páginas ajudam mais. Só com o seu aceite. <a href="/seguranca-e-privacidade.html">Saiba mais</a></p>
        <div class="consent__actions">
          <button type="button" data-choice="nao">Recusar</button>
          <button type="button" data-choice="sim">Aceitar</button>
        </div>`;
      box.addEventListener('click', (event) => {
        const picked = event.target.closest('[data-choice]')?.dataset.choice;
        if (!picked) return;
        try { localStorage.setItem(CONSENT_KEY, picked); } catch { /* vale só para esta página */ }
        box.remove();
        document.documentElement.classList.remove('has-consent');
        if (picked === 'sim') initAnalytics();
        else if (analyticsLoaded) {
          clearAnalyticsCookies();
          window.location.reload();
        }
      });
      document.body.appendChild(box);
      document.documentElement.classList.add('has-consent');
    }
    if (moveFocus) box.querySelector('button').focus();
  }

  function clearAnalyticsCookies() {
    const domain = location.hostname.replace(/^www\./, '');
    document.cookie.split('; ').map((c) => c.split('=')[0]).filter((n) => n.startsWith('_ga')).forEach((name) => {
      ['', `; domain=.${domain}`].forEach((d) => {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`;
      });
    });
  }

  function track(eventName, params = {}) {
    if (typeof window.gtag === 'function') window.gtag('event', eventName, params);
  }

  /* Borda do cabeçalho aparece depois que a página rola. */
  function initStickyHeader() {
    const header = document.querySelector('.site-header');
    if (!header || !('IntersectionObserver' in window)) return;

    const sentinel = document.createElement('div');
    sentinel.className = 'visually-hidden';
    sentinel.setAttribute('aria-hidden', 'true');
    document.body.prepend(sentinel);

    new IntersectionObserver(([entry]) => {
      header.classList.toggle('is-stuck', !entry.isIntersecting);
    }).observe(sentinel);
  }

  /* Menu do celular. */
  function initMobileMenu() {
    const toggle = document.querySelector('.menu-toggle');
    const menu = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
    if (!toggle || !menu) return;
    menu.inert = true;

    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('.menu-toggle__label').textContent = open ? 'Fechar' : 'Menu';
      menu.classList.toggle('is-open', open);
      menu.inert = !open;
      document.documentElement.classList.toggle('menu-open', open);
    };

    toggle.addEventListener('click', () => {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    menu.addEventListener('click', (event) => {
      if (event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    window.matchMedia('(min-width: 64rem)').addEventListener('change', (mq) => {
      if (mq.matches) setOpen(false);
    });
  }

  /* Formulário de diagnóstico. */
  function initLeadForm() {
    const form = document.getElementById('lead-form');
    if (!form) return;

    const status = form.querySelector('.form__status');
    const button = form.querySelector('button[type="submit"]');
    const buttonLabel = button.textContent;

    const messages = {
      valueMissing: 'Preencha este campo.',
      typeMismatch: 'Informe um e-mail válido, como nome@empresa.com.'
    };

    preselectSubject(form);
    prefillMessage(form);

    const errorFor = (field) => document.getElementById(`${field.id}-error`);

    function validate(field) {
      const error = errorFor(field);
      if (!error) return true;

      const { validity } = field;
      let message = '';
      if (validity.valueMissing) message = messages.valueMissing;
      else if (validity.typeMismatch) message = messages.typeMismatch;

      field.setAttribute('aria-invalid', message ? 'true' : 'false');
      error.textContent = message;
      return !message;
    }

    const setStatus = (text, isError) => {
      status.textContent = text;
      status.classList.toggle('form__status--error', Boolean(isError));
    };

    form.addEventListener('blur', (event) => {
      if (event.target.matches('input, select, textarea') && event.target.value) validate(event.target);
    }, true);

    form.addEventListener('input', (event) => {
      if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const invalid = [...form.querySelectorAll('[required]')].filter((field) => !validate(field));
      if (invalid.length) {
        invalid[0].focus();
        return;
      }

      setStatus('', false);
      clearFallback();
      button.disabled = true;
      button.textContent = 'Enviando…';

      const lead = readLead(form);
      try {
        await sendLead(lead);
        const done = document.querySelector('[data-hire-done]');
        if (done) {
          track('generate_lead', { form: 'contratacao', plano: form.elements.plano.value });
          form.hidden = true;
          form.parentElement.querySelector('h1').hidden = true;
          form.previousElementSibling.hidden = true;
          document.querySelector('.hire__summary .link-arrow').hidden = true;
          done.hidden = false;
          done.focus();
          window.scrollTo({ top: 0 });
        } else {
          form.reset();
          setStatus('Pedido recebido. Respondemos em até 1 dia útil para marcar a conversa.', false);
          track('generate_lead', { form: 'diagnostico' });
        }
      } catch {
        setStatus('Não conseguimos enviar pelo site agora. Seus dados não se perderam: use o botão abaixo para mandar o mesmo pedido pelo seu e-mail.', true);
        showFallback(lead);
        track('lead_fallback', { form: 'diagnostico' });
      } finally {
        button.disabled = false;
        button.textContent = buttonLabel;
      }
    });

    function clearFallback() {
      form.querySelector('.form__fallback')?.remove();
    }

    function showFallback(lead) {
      const link = document.createElement('a');
      link.className = 'button button--outline button--block form__fallback';
      link.href = mailtoFor(lead);
      link.textContent = 'Enviar o pedido pelo meu e-mail';
      status.after(link);
    }
  }

  /* Dados do formulário, já com rótulos legíveis para quem recebe. */
  function readLead(form) {
    const data = new FormData(form);
    const value = (name) => String(data.get(name) || '').trim();
    return {
      trap: value('_honey'),
      fields: {
        Nome: value('nome'),
        Empresa: value('empresa'),
        'E-mail': value('email'),
        Telefone: value('telefone') || 'não informado',
        Assunto: value('assunto'),
        ...(value('pessoas') && { Pessoas: value('pessoas') }),
        ...(value('valor') && { Valor: value('valor') }),
        Mensagem: value('mensagem') || 'sem mensagem'
      }
    };
  }

  const withTimeout = (url, options, ms = 12000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
  };

  /* Os dados vão como FormData (o mesmo formato de um <form> comum), nunca
     como JSON: pedir Content-Type: application/json obriga o navegador a
     fazer uma verificação extra (preflight) antes de enviar, e em várias
     redes/antivírus essa verificação é bloqueada — o pedido nem chega a
     saber se o serviço está de pé. Com FormData isso não acontece. */
  async function viaWeb3Forms(lead) {
    const fd = new FormData();
    fd.append('access_key', WEB3FORMS_KEY);
    fd.append('subject', `${lead.fields.Valor ? 'NOVA CONTRATAÇÃO' : 'Novo pedido de diagnóstico'}: ${lead.fields.Empresa}`);
    fd.append('from_name', 'Site Tenant Flow');
    fd.append('replyto', lead.fields['E-mail']);
    // ccemail é recurso Pro do Web3Forms: no plano grátis ele não é ignorado,
    // ele rejeita o pedido inteiro (HTTP 400). Por isso não é enviado aqui —
    // este serviço avisa só o destinatário cadastrado no painel do Web3Forms
    // (precisa ser LEAD_RECIPIENTS[0], diego.asmar@gmail.com).
    Object.entries(lead.fields).forEach(([key, value]) => fd.append(key, value));

    const response = await withTimeout('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: fd
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.message || `HTTP ${response.status}`);
  }

  /* Envio único e direto pelo Web3Forms. Se falhar, quem chama mostra o
     botão de fallback (e-mail manual para os três endereços). */
  async function sendLead(lead) {
    if (lead.trap) return;
    await viaWeb3Forms(lead);
  }

  function mailtoFor(lead) {
    const body = Object.entries(lead.fields).map(([label, text]) => `${label}: ${text}`).join('\n');
    const subject = `${lead.fields.Valor ? 'Pedido de contratação' : 'Pedido de diagnóstico'}: ${lead.fields.Empresa}`;
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  /* Links como /?assunto=migracao#contato já abrem o formulário no assunto certo. */
  function preselectSubject(form) {
    const subject = new URLSearchParams(window.location.search).get('assunto');
    const select = form.querySelector('select[name="assunto"]');
    if (!subject || !select) return;

    const option = select.querySelector(`option[data-key="${CSS.escape(subject)}"]`);
    if (option) select.value = option.value;
  }

  /* Resultado trazido do teste de e-mail (assets/email-check.js). */
  function prefillMessage(form) {
    const field = form.querySelector('textarea[name="mensagem"]');
    const plan = { nascente: 'Nascente', delta: 'Delta', oceano: 'Oceano' }[new URLSearchParams(window.location.search).get('plano')];
    if (plan && field && !field.value && !form.matches('[data-hire-form]')) field.value = 'Tenho interesse no plano ' + plan + '.';
    try {
      const text = sessionStorage.getItem('tf_lead_message');
      if (text && field && !field.value) field.value = text;
      sessionStorage.removeItem('tf_lead_message');
    } catch { /* sem armazenamento: o campo fica vazio */ }
  }

  /* "O que está acontecendo aí?": mostra um caso por vez. Sem JavaScript,
     todos os casos ficam visíveis. No celular, a resposta abre logo abaixo
     da pergunta escolhida. */
  function initClinic() {
    const root = document.querySelector('[data-clinic]');
    if (!root) return;
    const buttons = [...root.querySelectorAll('button[aria-controls]')];
    const panels = buttons.map((b) => document.getElementById(b.getAttribute('aria-controls')));
    const side = panels[0].parentElement;
    const wide = window.matchMedia('(min-width: 60rem)');

    const show = (index) => {
      buttons.forEach((b, i) => {
        b.setAttribute('aria-pressed', String(i === index));
        panels[i].hidden = i !== index;
        (wide.matches ? side : b.parentElement).appendChild(panels[i]);
      });
    };
    buttons.forEach((b, i) => b.addEventListener('click', () => {
      show(i);
      track('caso_escolhido', { caso: b.textContent });
    }));
    const current = () => Math.max(0, buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true'));
    wide.addEventListener('change', () => show(current()));
    show(0);
  }

  /* Conta das licenças paradas: licenças × preço × 12. Nada é enviado. */
  function initWaste() {
    const form = document.getElementById('waste-form');
    if (!form) return;
    const idle = document.getElementById('waste-idle');
    const price = document.getElementById('waste-price');
    const total = document.getElementById('waste-total');
    const month = document.getElementById('waste-month');
    const cta = document.getElementById('waste-cta');

    /* Aceita 60, 60,50, 60.50 e 1.200,00. */
    const parsePrice = (text) => {
      const clean = text.replace(/[^\d.,]/g, '');
      const value = Number(clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean);
      return value > 0 && value <= 10000 ? value : null;
    };

    const update = () => {
      const count = Number(idle.value);
      const each = parsePrice(price.value);
      document.getElementById('waste-idle-out').textContent = String(count);
      price.setAttribute('aria-invalid', String(each === null));
      if (each === null) {
        total.textContent = '—';
        month.textContent = 'Digite o preço de uma licença para ver a conta.';
        return null;
      }
      const money = (value) => new Intl.NumberFormat('pt-BR', {
        style: 'currency', currency: 'BRL', useGrouping: 'always',
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: Number.isInteger(value) ? 0 : 2
      }).format(value);
      const monthly = Math.round(count * each * 100) / 100;
      const yearly = Math.round(monthly * 12);
      total.textContent = money(yearly);
      month.textContent = `${money(monthly)} por mês, em ${count} ${count === 1 ? 'licença' : 'licenças'} que ninguém usa.`;
      return `Quero revisar as licenças da empresa. Pela conta do site, são ${count} sem uso, cerca de ${money(yearly)} por ano.`;
    };

    form.addEventListener('input', update);
    form.addEventListener('submit', (event) => event.preventDefault());
    cta.addEventListener('click', (event) => {
      const message = update();
      const lead = document.getElementById('lead-form');
      if (!lead) return;
      event.preventDefault();
      const option = lead.querySelector('option[data-key="seguranca"]');
      if (option) option.selected = true;
      const field = lead.querySelector('textarea');
      if (message && field && (!field.value || field.dataset.auto)) {
        field.value = message;
        field.dataset.auto = '1';
      }
      document.getElementById('contato').scrollIntoView();
      lead.querySelector('#nome').focus({ preventScroll: true });
      track('conta_licencas', {});
    });
    update();
  }

  /* Blocos entram suavemente conforme a página rola. Só marca o que ainda
     está abaixo da dobra, para nada piscar no carregamento. */
  function initReveal() {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;

    const groups = [
      '.section-head', '.audience__inner > *', '.stack > div',
      '.steps-row > li', '.dx__copy', '.dx .report', '.promise', '.reach > *',
      '.plan', '.post', '.work__body', '.guides > a', '.offer__list > li', '.faq > details', '.contact__steps > li', '.contact__direct',
      '.contact__card', '.checklist > li', '.steps > li', '.features > li',
      '.related', '.cta-band .container > *', '.table-wrap'
    ];

    const fold = window.innerHeight * 0.92;
    const targets = [];

    groups.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => {
        if (el.classList.contains('rv') || el.getBoundingClientRect().top < fold) return;
        const siblings = [...el.parentElement.children].filter((c) => c.matches(selector));
        const index = Math.min(siblings.indexOf(el), 5);
        el.style.setProperty('--rv-delay', `${index * 0.08}s`);
        el.classList.add('rv');
        targets.push(el);
      });
    });

    if (!targets.length) return;
    document.documentElement.classList.add('motion');

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        entry.target.querySelectorAll('[data-count]').forEach(countUp);
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });

    targets.forEach((el) => observer.observe(el));
  }

  function countUp(el) {
    const end = Number(el.dataset.count);
    const start = performance.now();
    const duration = 1100;
    const step = (now) => {
      const t = Math.min((now - start) / duration, 1);
      el.textContent = String(Math.round(end * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------
     Malha de cubos no topo das páginas, desenhada com o mesmo ângulo do
     logo. Pontos de luz percorrem as linhas, como dados na rede. Durante o
     teste de e-mail eles aceleram. Para quando sai da tela; com "reduzir
     movimento" ligado, fica só a malha parada.
     ------------------------------------------------------------------ */
  function initLattice() {
    const host = document.querySelector('.hero, .page-header');
    if (!host) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'lattice';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SIDE = 74;
    const DX = SIDE * Math.cos(Math.PI / 6);
    const DIRS = [[0, -1], [1, -0.5], [1, 0.5], [0, 1], [-1, 0.5], [-1, -0.5]];
    const still = prefersReducedMotion();
    const grid = document.createElement('canvas');
    let width = 0, height = 0, pulses = [], sparks = [], last = 0, frame = 0, visible = true;

    const random = (n) => Math.floor(Math.random() * n);

    /* Cada ponto fica em coluna c e altura r (r avança de meio em meio lado). */
    const at = (c, r) => [c * DX, r * SIDE];

    function spawn() {
      const c = random(Math.ceil(width / DX) + 1);
      const r = random(Math.ceil(height / SIDE) + 1) + (c % 2 ? 0.5 : 0);
      return { c, r, dir: random(6), t: 0, trail: [], life: 7 + random(9), speed: 1.1 + Math.random() * 0.7 };
    }

    function resize() {
      const box = host.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      if (Math.round(box.width) === width && Math.round(box.height) === height) return;
      width = Math.round(box.width);
      height = Math.round(box.height);
      [canvas, grid].forEach((el) => {
        el.width = width * ratio;
        el.height = height * ratio;
      });
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const g = grid.getContext('2d');
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.strokeStyle = 'rgba(120, 214, 228, 0.15)';
      g.lineWidth = 1;
      g.beginPath();
      for (let c = -1; c <= width / DX + 1; c += 1) {
        for (let r = -1 + (Math.abs(c) % 2 ? 0.5 : 0); r <= height / SIDE + 1; r += 1) {
          const [x, y] = at(c, r);
          DIRS.slice(1, 4).forEach(([dc, dr]) => {
            const [x2, y2] = at(c + dc, r + dr);
            g.moveTo(x, y);
            g.lineTo(x2, y2);
          });
        }
      }
      g.stroke();
      pulses = Array.from({ length: Math.max(5, Math.min(16, Math.round(width * height / 70000))) }, spawn);
      sparks = [];
      if (still || !frame) paint();
    }

    function paint() {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(grid, 0, 0, width, height);
      if (still) return;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.8;
      pulses.forEach(({ trail }) => {
        for (let i = 1; i < trail.length; i += 1) {
          ctx.strokeStyle = `rgba(110, 224, 238, ${(i / trail.length) * 0.85})`;
          ctx.beginPath();
          ctx.moveTo(trail[i - 1][0], trail[i - 1][1]);
          ctx.lineTo(trail[i][0], trail[i][1]);
          ctx.stroke();
        }
        const head = trail[trail.length - 1];
        if (!head) return;
        ctx.fillStyle = '#d9fbff';
        ctx.beginPath();
        ctx.arc(head[0], head[1], 2.2, 0, 7);
        ctx.fill();
      });
      sparks.forEach((s) => {
        /* Face de um cubo acendendo. */
        const [a, b] = s.face.map((d) => at(DIRS[d][0], DIRS[d][1]));
        ctx.fillStyle = `rgba(76, 196, 212, ${s.a * 0.17})`;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + a[0], s.y + a[1]);
        ctx.lineTo(s.x + a[0] + b[0], s.y + a[1] + b[1]);
        ctx.lineTo(s.x + b[0], s.y + b[1]);
        ctx.fill();
        ctx.strokeStyle = `rgba(110, 224, 238, ${s.a * 0.5})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3 + (1 - s.a) * 13, 0, 7);
        ctx.stroke();
      });
    }

    function step(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const boost = document.querySelector('.check.is-running') ? 3.2 : 1;
      pulses.forEach((p, i) => {
        p.t += dt * p.speed * boost;
        const [dc, dr] = DIRS[p.dir];
        p.trail.push(at(p.c + dc * Math.min(p.t, 1), p.r + dr * Math.min(p.t, 1)));
        if (p.trail.length > 34) p.trail.shift();
        if (p.t < 1) return;
        p.c += dc;
        p.r += dr;
        p.t = 0;
        p.life -= 1;
        const [x, y] = at(p.c, p.r);
        const d1 = random(6);
        sparks.push({ x, y, a: 1, face: [d1, (d1 + 1) % 6] });
        p.dir = (p.dir + [5, 0, 1][random(3)]) % 6;
        if (p.life < 0 || x < -SIDE || y < -SIDE || x > width + SIDE || y > height + SIDE) pulses[i] = spawn();
      });
      sparks = sparks.filter((s) => (s.a -= dt * 0.75) > 0);
      paint();
      frame = requestAnimationFrame(step);
    }

    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (still || !visible || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };

    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        refresh();
      }).observe(host);
    }
    document.addEventListener('visibilitychange', refresh);
    refresh();
  }

  /* O chamado de exemplo avança etapa por etapa quando aparece na tela, e a
     conta das licenças sobe até o valor. */
  function initScenes() {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    const watch = (el, run) => {
      if (!el) return;
      const io = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        run();
      }, { threshold: 0.45 });
      io.observe(el);
    };
    document.querySelectorAll('.ticket').forEach((ticket) => {
      ticket.classList.add('is-waiting');
      watch(ticket, () => ticket.classList.add('is-playing'));
    });

    const idle = document.getElementById('waste-idle');
    watch(document.querySelector('.waste__result'), () => {
      const target = Number(idle.value);
      let touched = false;
      idle.addEventListener('pointerdown', () => { touched = true; }, { once: true });
      idle.addEventListener('keydown', () => { touched = true; }, { once: true });
      const start = performance.now();
      const tick = (now) => {
        if (touched) return;
        const t = Math.min((now - start) / 1100, 1);
        idle.value = String(Math.max(1, Math.round(target * (1 - (1 - t) ** 3))));
        idle.dispatchEvent(new Event('input', { bubbles: true }));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* Navegadores compatíveis preparam a próxima página quando o cursor
     passa pelo link, e ela abre quase na hora. */
  function initPrefetch() {
    if (!HTMLScriptElement.supports?.('speculationrules')) return;
    const rules = document.createElement('script');
    rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({ prefetch: [{ where: { href_matches: '/*' }, eagerness: 'moderate' }] });
    document.head.appendChild(rules);
  }

  /* Um único "Agendar diagnóstico" por tela. A barra do celular e o botão do
     cabeçalho só aparecem quando nenhum botão da página, nem o formulário,
     está visível. */
  function initSingleCta() {
    const root = document.documentElement;
    if (document.querySelector('[data-hire-form]')) {
      root.classList.add('has-own-cta');
      return;
    }
    const onPlans = Boolean(document.querySelector('[data-picks]'));
    const bar = document.createElement('a');
    bar.className = 'mobile-cta-bar';
    bar.href = onPlans ? '/#contato' : '/planos/';
    bar.textContent = onPlans ? 'Falar com a equipe' : 'Ver planos e preços';
    bar.addEventListener('click', () => track('mobile_cta_bar_click', {}));

    const own = document.querySelectorAll('main a.button[href*="#contato"], main a.button[href*="/planos"], main a.button[href*="/contratar"], .picker .button, #contato, .site-footer');
    const seen = new Set();
    const update = () => root.classList.toggle('has-own-cta', seen.size > 0);
    own.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) seen.add(el);
    });
    update();
    document.body.appendChild(bar);

    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? seen.add(entry.target) : seen.delete(entry.target)));
      update();
    });
    own.forEach((el) => observer.observe(el));
  }

  /* Página de planos: preço conforme o número de pessoas.
     Os valores vêm de data-user e data-min no HTML de /planos/. */
  function initPlans() {
    const input = document.querySelector('[data-people]');
    if (!input) return;
    const update = () => {
      const people = Number(input.value);
      input.style.setProperty('--fill', ((people - 1) / 29) * 100 + '%');
      document.querySelector('[data-people-out]').textContent = people === 1 ? '1 pessoa' : people + ' pessoas';
      document.querySelectorAll('[data-price]').forEach((el) => {
        const total = (Number(el.dataset.min) + Number(el.dataset.user) * Math.max(0, people - Number(el.dataset.inc)))
          .toString().replace(/\B(?=(\d{3})+$)/, '.');
        el.textContent = 'R$ ' + total;
        /* O valor muda com a equipe, então a conta aparece junto dele. */
        const tier = el.closest('.tier');
        const sum = tier.querySelector('[data-price-sum]');
        const extra = people - Number(el.dataset.inc);
        sum.dataset.rule = sum.dataset.rule || sum.textContent;
        sum.textContent = extra > 0
          ? people + ' pessoas: R$\u00a0' + el.dataset.min + ' até ' + el.dataset.inc + ', mais ' + extra + '\u00a0×\u00a0R$\u00a0' + el.dataset.user
          : sum.dataset.rule;
      });
      document.querySelectorAll('[data-hire]').forEach((link) => {
        link.search = link.search.replace(/&pessoas=.*/, '') + '&pessoas=' + people;
      });
    };
    input.addEventListener('input', update);
    document.querySelectorAll('[data-step]').forEach((button) => {
      button.hidden = false;
      button.addEventListener('click', () => {
        input.value = Number(input.value) + Number(button.dataset.step);
        update();
      });
    });
    update();
  }

  /* Página de planos: um serviço por vez. Sem JavaScript, tudo fica visível.
     Links como /planos/#prazos abrem o serviço e o detalhe certos. */
  function initPlanTabs() {
    const picks = [...document.querySelectorAll('[data-picks] a')];
    if (!picks.length) return;
    const panels = [...document.querySelectorAll('[data-panel]')];
    document.documentElement.classList.add('tabs-on');
    picks[0].parentElement.setAttribute('role', 'tablist');
    picks.forEach((pick, i) => {
      pick.id = 'aba-' + (i + 1);
      pick.setAttribute('role', 'tab');
      pick.setAttribute('aria-controls', panels[i].id);
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', pick.id);
    });
    const show = (panel) => panels.forEach((p, i) => {
      const on = p === panel;
      p.hidden = !on;
      picks[i].setAttribute('aria-selected', String(on));
      picks[i].tabIndex = on ? 0 : -1;
    });
    const fromHash = () => {
      const target = window.location.hash.length > 1 && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      const panel = target && target.closest('[data-panel]');
      if (!panel) return false;
      show(panel);
      if (target.tagName === 'DETAILS') target.open = true;
      if (target === panel) picks[0].parentElement.scrollIntoView({ block: 'start' });
      else target.scrollIntoView({ block: 'start' });
      return true;
    };
    picks.forEach((pick, i) => {
      pick.addEventListener('click', (event) => {
        event.preventDefault();
        show(panels[i]);
        history.replaceState(null, '', pick.hash);
        track('plan_tab', { servico: panels[i].id });
      });
      pick.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = picks[(i + step + picks.length) % picks.length];
        next.focus();
        next.click();
      });
    });
    show(panels[0]);
    fromHash();
    window.addEventListener('hashchange', fromHash);

    document.querySelectorAll('[data-lead]').forEach((link) => link.addEventListener('click', () => {
      try { sessionStorage.setItem('tf_lead_message', link.dataset.lead); } catch { /* o formulário abre vazio */ }
    }));

    const maker = document.querySelector('[data-maker]');
    const toggle = maker.querySelector('.maker__kind');
    const buttons = [...toggle.querySelectorAll('button')];
    const quote = (key) => maker.querySelector('[data-quote-' + key + ']');
    const render = () => {
      const kind = buttons.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.kind;
      maker.querySelectorAll('.sizes').forEach((el) => { el.hidden = el.dataset.kind !== kind; });
      maker.querySelectorAll('[data-inc]').forEach((el) => { el.hidden = el.dataset.inc !== kind; });
      const size = maker.querySelector('.sizes[data-kind="' + kind + '"] input:checked');
      quote('name').textContent = size.dataset.name;
      quote('price').textContent = size.value;
      const fixed = size.value.startsWith('R$');
      quote('note').textContent = fixed ? 'Pagamento único, pelo projeto.' : 'Montamos o preço depois de entender o projeto.';
      quote('cta').textContent = fixed ? 'Quero este projeto' : 'Pedir orçamento';
      quote('cta').href = fixed ? '/contratar/?plano=' + size.dataset.id : '/?assunto=site#contato';
    };
    toggle.hidden = false;
    buttons.forEach((button) => button.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      render();
    }));
    maker.addEventListener('change', render);
    render();
  }

  /* Catálogo da contratação. Se mudar um preço, mude também em /planos/ e na home.
     Suporte de TI: [cada pessoa a mais, preço base, pessoas no preço base]. Os demais: preço fechado. */
  const TI = 'Suporte de TI mensal', CUIDAR = 'Suporte mensal de site ou loja', SITE = 'Criação de site', LOJA = 'Criação de loja virtual';
  const LOJA_ITENS = ['Cadastro dos produtos', 'Frete e pagamento configurados', 'Páginas de política', 'Pedido de teste antes de abrir'];
  const SITE_ITENS = ['Layout para celular e computador', 'Formulário de contato', 'Domínio e certificado configurados'];
  const CATALOGO = {
    nascente: { grupo: TI, nome: 'Plano Nascente', preco: [49, 290, 3], itens: ['E-mail, contas, acessos, Teams e arquivos', 'Até 5 chamados por mês', 'Parou tudo? Resposta em até 4 horas úteis'] },
    delta: { grupo: TI, nome: 'Plano Delta', preco: [79, 490, 5], itens: ['Tudo do Nascente, com chamados ilimitados em uso normal', 'Revisão de licenças e e-mail todo mês, com relatório', 'Parou tudo? Resposta em até 2 horas úteis'] },
    oceano: { grupo: TI, nome: 'Plano Oceano', preco: [109, 890, 8], itens: ['Tudo do Delta, com reunião a cada 3 meses', 'Controle de onde e em qual aparelho a equipe entra', 'Parou tudo? Resposta em até 1 hora útil'] },
    'loja-nascente': { grupo: CUIDAR, nome: 'Plano Nascente', preco: 197, itens: ['1 hora de alterações por mês', 'Site fora do ar: resposta em até 4 horas úteis', 'Domínio, DNS e certificado'] },
    'loja-delta': { grupo: CUIDAR, nome: 'Plano Delta', preco: 390, itens: ['3 horas de alterações por mês', 'Site fora do ar: resposta em até 2 horas úteis', 'Teste de compra e relatório mensal'] },
    'loja-oceano': { grupo: CUIDAR, nome: 'Plano Oceano', preco: 790, itens: ['6 horas de alterações por mês', 'Site fora do ar: resposta em até 1 hora útil', 'Teste de compra semanal e reunião mensal'] },
    'site-1': { grupo: SITE, nome: 'Página única', preco: 1190, itens: SITE_ITENS },
    'site-5': { grupo: SITE, nome: 'Site com até 5 páginas', preco: 1990, itens: SITE_ITENS },
    'site-10': { grupo: SITE, nome: 'Site com até 10 páginas', preco: 3490, itens: SITE_ITENS },
    'loja-20': { grupo: LOJA, nome: 'Loja com até 20 produtos', preco: 2490, itens: LOJA_ITENS },
    'loja-50': { grupo: LOJA, nome: 'Loja com até 50 produtos', preco: 3900, itens: LOJA_ITENS },
    'loja-100': { grupo: LOJA, nome: 'Loja com até 100 produtos', preco: 5900, itens: LOJA_ITENS },
    'loja-300': { grupo: LOJA, nome: 'Loja com até 300 produtos', preco: 10900, itens: LOJA_ITENS }
  };
  const reais = (value) => 'R$ ' + String(value).replace(/\B(?=(\d{3})+$)/, '.');
  const pessoasDe = (value) => Math.min(300, Math.max(1, Math.round(Number(value)) || 1));
  const precoTI = (item, pessoas) => item.preco[1] + item.preco[0] * Math.max(0, pessoas - item.preco[2]);
  const contaTI = (item, pessoas) => pessoas > item.preco[2]
    ? reais(item.preco[1]) + ' até ' + item.preco[2] + ' pessoas, mais ' + (pessoas - item.preco[2] === 1 ? '1 pessoa' : (pessoas - item.preco[2]) + ' pessoas') + ' ×\u00a0' + reais(item.preco[0]).replace(' ', '\u00a0')
    : 'Até ' + item.preco[2] + ' pessoas incluídas';

  /* Até onde vai cada serviço: uma janela com o que cobre e o que não cobre.
     Se mudar o escopo aqui, mude também em /planos/. true = incluído, false = não. */
  const ALCANCE = {
    [TI]: {
      titulo: 'Até onde vai cada plano de suporte de TI',
      planos: ['nascente', 'delta', 'oceano'],
      linhas: [
        ['Pessoas no preço base', 'Até 3', 'Até 5', 'Até 8'],
        ['Cada pessoa a mais', 'R$ 49', 'R$ 79', 'R$ 109'],
        ['Chamados por mês', '5', 'Sem limite, em uso normal', 'Sem limite, em uso normal'],
        ['Parou tudo? Primeira resposta', 'Até 4 h úteis', 'Até 2 h úteis', 'Até 1 h útil'],
        ['E-mail que não envia, não chega ou cai no spam', true, true, true],
        ['Criar, bloquear e recuperar contas', true, true, true],
        ['Erros no Teams, OneDrive e SharePoint', true, true, true],
        ['Domínio e proteção do e-mail: SPF, DKIM e DMARC', true, true, true],
        ['Confirmação em duas etapas no celular', true, true, true],
        ['Diagnóstico da causa do problema', true, true, true],
        ['Revisão de licenças', 'A cada 6 meses', 'Todo mês', 'Todo mês'],
        ['Revisão do e-mail', false, 'Todo mês', 'Todo mês'],
        ['Ajuste de permissões no SharePoint e no Teams', false, true, true],
        ['Relatório mensal', false, true, true],
        ['Regras de acesso por local e aparelho', false, false, true],
        ['Controle de celulares e notebooks da equipe', false, false, true],
        ['Revisão de permissões e reunião a cada 3 meses', false, false, true]
      ],
      nota: 'No Nascente, cada chamado extra custa R$ 60, e avisamos antes de cobrar.',
      licencas: 'Vemos o que cada pessoa usa e apresentamos as licenças certas para a sua empresa, com o preço oficial da Microsoft para empresas. Você paga a licença à parte e só contrata o que precisa. No Oceano, as regras de acesso e o controle de aparelhos dependem da licença, e a proposta já mostra qual.',
      fora: ['Conserto de computador, impressora e cabeamento', 'Windows ou programa com defeito na máquina', 'Servidor próprio e Active Directory local', 'Rede e internet do escritório'],
      parte: ['Licenças Microsoft, com preço oficial', 'Backup', 'Investigação de perda de dados', 'Políticas contra perda de dados (DLP)', 'Migração para Microsoft 365', 'Montar o SharePoint do zero'],
      fim: 'Não sabe se o problema é local? Nós testamos e dizemos onde está a falha.'
    },
    [CUIDAR]: {
      titulo: 'Até onde vai o suporte do seu site ou loja',
      planos: ['loja-nascente', 'loja-delta', 'loja-oceano'],
      linhas: [
        ['Indicado para', 'Site institucional', 'Loja virtual', 'Loja que vende todo dia'],
        ['Alterações por mês', '1 hora', '3 horas', '6 horas'],
        ['Site fora do ar? Primeira resposta', 'Até 4 h úteis', 'Até 2 h úteis', 'Até 1 h útil'],
        ['Domínio, DNS e certificado', true, true, true],
        ['Banners, cupons e troca de produtos, dentro das horas', false, true, true],
        ['Teste de compra', false, '1 vez por mês', '1 vez por semana'],
        ['Relatório mensal', false, true, true],
        ['Reunião mensal', false, false, true]
      ],
      parte: ['Mensalidade da plataforma e hospedagem', 'Aplicativos da loja', 'SEO', 'Gestão de anúncios'],
      fim: 'Precisa de mais horas em um mês? Você aprova o valor por escrito antes.'
    },
    [SITE]: {
      titulo: 'Até onde vai a criação do site',
      dentro: SITE_ITENS,
      parte: ['Domínio e hospedagem', 'SEO', 'Alterações depois da entrega, no suporte mensal', 'Área restrita, sob orçamento'],
      fim: 'O pagamento é único, pelo projeto.'
    },
    [LOJA]: {
      titulo: 'Até onde vai a criação da loja virtual',
      dentro: LOJA_ITENS,
      parte: ['Mensalidade da plataforma, domínio e hospedagem', 'SEO', 'Produto extra: R$ 50 cada', 'Integração a ERP, sob orçamento', 'Alterações depois da entrega, no suporte mensal'],
      envia: ['Fotos dos produtos', 'Preços e descrições'],
      fim: 'Tamanhos e cores do mesmo item contam como um produto só. O pagamento é único, pelo projeto.'
    }
  };

  function initScope() {
    const hire = document.querySelector('[data-hire-form]');
    const picker = document.querySelector('[data-picker]');
    const planOf = (link) => new URLSearchParams(link.search).get('plano');
    const el = (tag, attrs, ...kids) => {
      const node = document.createElement(tag);
      Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
      node.append(...kids);
      return node;
    };
    /* Igual nos três planos: sai da tabela e vira uma lista só. */
    const igual = (row) => row.slice(1).every((value) => value === true);
    let dialog;

    const list = (title, items, kind) => el('section', { class: 'alcance__list alcance__list--' + kind },
      el('h3', {}, title), el('ul', {}, ...items.map((text) => el('li', {}, text))));

    const table = (data, current, people) => {
      const head = el('div', { class: 'alcance__row alcance__row--head', role: 'row' }, el('span', { role: 'columnheader', class: 'alcance__label' }, el('span', { class: 'visually-hidden' }, 'O que está incluído')));
      data.planos.forEach((key) => {
        const item = CATALOGO[key];
        const ti = item.grupo === TI;
        const name = item.nome.replace('Plano ', '');
        const link = el('a', { class: 'alcance__hire', href: '/contratar/?plano=' + key + (ti ? '&pessoas=' + people : ''), 'aria-label': (hire ? 'Escolher o ' : 'Quero o ') + name }, hire ? 'Escolher' : 'Quero este');
        link.addEventListener('click', (event) => {
          if (!hire) return;
          event.preventDefault();
          hire.elements.plano.value = key;
          hire.dispatchEvent(new Event('input'));
          dialog.close();
        });
        head.append(el('div', { role: 'columnheader', class: 'alcance__cell' + (key === current ? ' is-current' : '') },
          el('strong', {}, name), el('span', { class: 'alcance__price' }, reais(ti ? precoTI(item, people) : item.preco)), link));
      });
      return el('div', { class: 'alcance__table', role: 'table', 'aria-label': data.titulo }, head, ...data.linhas.filter((row) => !igual(row)).map(([label, ...values]) =>
        el('div', { class: 'alcance__row', role: 'row' }, el('span', { class: 'alcance__label', role: 'rowheader' }, label), ...values.map((value, i) => {
          const cell = el('span', { role: 'cell', class: 'alcance__cell' + (data.planos[i] === current ? ' is-current' : '') });
          if (typeof value === 'string') cell.append(value);
          else cell.append(el('i', { class: value ? 'alcance__yes' : 'alcance__no', 'aria-hidden': 'true' }), el('span', { class: 'visually-hidden' }, value ? 'Incluído' : 'Não incluído'));
          return cell;
        }))));
    };

    const open = (key) => {
      const data = ALCANCE[CATALOGO[key].grupo];
      const field = document.querySelector('#picker-people, [data-people], [data-hire-form] [name="pessoas"]');
      let people = pessoasDe(field ? field.value : 5);
      if (!dialog) {
        dialog = el('dialog', { class: 'alcance', 'aria-labelledby': 'alcance-title' });
        dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
        document.body.append(dialog);
      }
      const close = el('button', { class: 'alcance__close', type: 'button', 'aria-label': 'Fechar' });
      close.addEventListener('click', () => dialog.close());
      const body = el('div', { class: 'alcance__body' });
      let grid = data.linhas ? table(data, key, people) : null;
      if (CATALOGO[key].grupo === TI) {
        /* Quantidade de pessoas: a mesma da tela anterior, e muda nas duas. */
        const max = field && field.max ? Number(field.max) : 300;
        const count = el('strong', {}, String(people));
        const word = el('span', {}, people === 1 ? 'pessoa' : 'pessoas');
        const step = (delta, label, sign) => {
          const button = el('button', { type: 'button', 'aria-label': label }, sign);
          button.addEventListener('click', () => {
            people = Math.min(max, pessoasDe(people + delta));
            count.textContent = String(people);
            word.textContent = people === 1 ? 'pessoa' : 'pessoas';
            if (field) {
              field.value = people;
              field.dispatchEvent(new Event('input', { bubbles: true }));
            }
            const next = table(data, key, people);
            grid.replaceWith(next);
            grid = next;
          });
          return button;
        };
        body.append(el('div', { class: 'alcance__people' },
          el('span', { class: 'alcance__people-label' }, 'Preço por mês para'),
          el('div', { class: 'alcance__stepper' }, step(-1, 'Uma pessoa a menos', '\u2212'), el('p', { 'aria-live': 'polite' }, count, word), step(1, 'Uma pessoa a mais', '+'))));
      } else {
        body.append(el('p', { class: 'alcance__intro' }, data.linhas ? 'Preço por mês.' : CATALOGO[key].nome + ': ' + reais(CATALOGO[key].preco) + '.'));
      }
      if (grid) body.append(grid);
      if (data.nota) body.append(el('p', { class: 'alcance__note' }, data.nota));
      if (data.licencas) body.append(el('section', { class: 'alcance__licencas' }, el('h3', {}, 'Licenças Microsoft na medida da sua empresa'), el('p', {}, data.licencas)));
      const lists = el('div', { class: 'alcance__lists' });
      if (data.linhas) lists.append(list('Em todos os planos', data.linhas.filter(igual).map((row) => row[0]), 'yes'));
      if (data.dentro) lists.append(list('Está incluído', data.dentro, 'yes'));
      if (data.envia) lists.append(list('Você envia', data.envia, 'plain'));
      if (data.fora) lists.append(list('Nenhum plano cobre', data.fora, 'no'));
      lists.append(list('Contratado à parte', data.parte, 'plain'));
      body.append(lists, el('p', { class: 'alcance__end' }, data.fim));
      dialog.replaceChildren(el('div', { class: 'alcance__box' }, el('div', { class: 'alcance__top' }, el('h2', { id: 'alcance-title', tabindex: '-1', autofocus: '' }, data.titulo), close), body));
      dialog.showModal();
      body.scrollTop = 0;
      track('view_item', { plano: key });
    };

    const button = (getKey) => {
      const node = el('button', { class: 'alcance-open', type: 'button', 'aria-haspopup': 'dialog' }, 'Ver o que cobre e o que não cobre');
      node.addEventListener('click', () => open(getKey()));
      return node;
    };

    if (picker) picker.querySelector('.button').after(button(() => picker.elements.plano.value));
    if (hire) document.querySelector('[data-hire-out]').after(button(() => hire.elements.plano.value));
    document.querySelectorAll('.tier, .quote').forEach((card) => {
      const link = card.querySelector('a[href*="/contratar/?plano="]');
      if (link) card.append(button(() => planOf(link)));
    });
  }

  /* Home: escolha do plano no topo. */
  function initPicker() {
    const form = document.querySelector('[data-picker]');
    if (!form) return;
    const why = {
      nascente: 'Resolvemos e-mail, contas, acessos, Teams e arquivos. Até 5 chamados por mês.',
      delta: 'Tudo do Nascente, com chamados ilimitados em uso normal, revisão e relatório todo mês.',
      oceano: 'Tudo do Delta, com controle de onde e em qual aparelho a equipe entra.'
    };
    const input = form.elements.pessoas;
    const render = () => {
      const key = form.elements.plano.value;
      form.querySelector('[data-pick-name]').textContent = CATALOGO[key].nome.replace('Plano ', '');
      form.querySelector('[data-pick-price]').textContent = reais(precoTI(CATALOGO[key], pessoasDe(input.value)));
      form.querySelector('[data-pick-sum]').textContent = contaTI(CATALOGO[key], pessoasDe(input.value));
      form.querySelector('[data-pick-why]').textContent = why[key];
    };
    form.addEventListener('input', render);
    input.addEventListener('change', () => { input.value = pessoasDe(input.value); render(); });
    form.querySelectorAll('[data-pick-step]').forEach((button) => button.addEventListener('click', () => {
      input.value = pessoasDe(Number(input.value) + Number(button.dataset.pickStep));
      render();
    }));
    form.addEventListener('submit', () => track('begin_checkout', { plano: form.elements.plano.value }));
    render();
  }

  /* Página de contratação: resumo do pedido. */
  function initHire() {
    const form = document.querySelector('[data-hire-form]');
    if (!form) return;
    const params = new URLSearchParams(window.location.search);
    const select = form.elements.plano;
    const people = form.elements.pessoas;
    if (Object.hasOwn(CATALOGO, params.get('plano') || '')) select.value = params.get('plano');
    if (params.get('pessoas')) people.value = pessoasDe(params.get('pessoas'));
    const set = (key, text) => { document.querySelector('[data-hire-' + key + ']').textContent = text; };
    const render = () => {
      const item = CATALOGO[select.value];
      const ti = item.grupo === TI;
      const count = pessoasDe(people.value);
      const price = reais(ti ? precoTI(item, count) : item.preco);
      const unit = ti ? 'por mês, para ' + (count === 1 ? '1 pessoa' : count + ' pessoas') : item.grupo === CUIDAR ? 'por mês' : 'pagamento único, pelo projeto';
      people.disabled = !ti;
      form.querySelector('[data-people-field]').hidden = !ti;
      set('group', item.grupo);
      set('name', item.nome);
      set('price', price);
      set('unit', unit);
      set('sum', ti ? contaTI(item, count) : '');
      set('out', ti ? 'Licenças Microsoft à parte: a proposta traz as indicadas para você, com o preço oficial. Backup não incluído.' : 'Hospedagem, domínio, mensalidade da plataforma e SEO não incluídos.');
      document.querySelector('[data-hire-list]').replaceChildren(...item.itens.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      form.elements.assunto.value = 'Contratação: ' + item.grupo + ', ' + item.nome;
      form.elements.valor.value = price + ' ' + unit;
    };
    form.addEventListener('input', render);
    people.addEventListener('change', () => { people.value = pessoasDe(people.value); render(); });
    render();
  }

  initConsent();
  initPlans();
  initPicker();
  initHire();
  initScope();
  initPlanTabs();
  initStickyHeader();
  initMobileMenu();
  initSingleCta();
  initLeadForm();
  initClinic();
  initWaste();
  initReveal();
  initPrefetch();
  initLattice();
  initScenes();
})();
