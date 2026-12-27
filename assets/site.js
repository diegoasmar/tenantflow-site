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
    window.gtag('config', GA_MEASUREMENT_ID);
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
        form.reset();
        setStatus('Pedido recebido. Respondemos em até 1 dia útil para marcar a conversa.', false);
        track('generate_lead', { form: 'diagnostico' });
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
    fd.append('subject', `Novo pedido de diagnóstico: ${lead.fields.Empresa}`);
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
    const subject = `Pedido de diagnóstico: ${lead.fields.Empresa}`;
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
    const currency = document.getElementById('waste-currency');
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
      const money = (value) => new Intl.NumberFormat(currency.value === 'EUR' ? 'pt-PT' : 'pt-BR', {
        style: 'currency', currency: currency.value, useGrouping: 'always',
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
      '.plan', '.post', '.work', '.ticket', '.guides > a', '.offer__list > li', '.faq > details', '.contact__steps > li', '.contact__direct',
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

  /* Navegadores compatíveis preparam a próxima página quando o cursor
     passa pelo link, e ela abre quase na hora. */
  function initPrefetch() {
    if (!HTMLScriptElement.supports?.('speculationrules')) return;
    const rules = document.createElement('script');
    rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({ prefetch: [{ where: { href_matches: '/*' }, eagerness: 'moderate' }] });
    document.head.appendChild(rules);
  }

  function initMobileCtaBar() {
    if (document.querySelector('.mobile-cta-bar')) return;
    const link = document.createElement('a');
    link.className = 'mobile-cta-bar';
    link.href = '/#contato';
    link.textContent = 'Agendar diagnóstico';
    link.addEventListener('click', () => track('mobile_cta_bar_click', {}));
    document.body.appendChild(link);
  }

  initConsent();
  initStickyHeader();
  initMobileMenu();
  initMobileCtaBar();
  initLeadForm();
  initClinic();
  initWaste();
  initReveal();
  initPrefetch();
})();
