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
    e-mail dele com o pedido já escrito para os quatro endereços. Nenhum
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
     arquivo). Os outros três ficam aqui porque o botão de fallback
     (e-mail manual) sempre escreve para todos. */
  const LEAD_RECIPIENTS = ['diego.asmar@gmail.com', 'contato@tenantflow.com.br', 'suporte@tenantflow.com.br', 'tenantflow@outlook.com'];
  const CONTACT_EMAIL = LEAD_RECIPIENTS.join(',');

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Google Analytics: só carrega com um ID válido configurado. */
  function initAnalytics() {
    if (!/^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID)) return;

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

    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('.menu-toggle__label').textContent = open ? 'Fechar' : 'Menu';
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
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
     botão de fallback (e-mail manual para os quatro endereços). */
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

  /* Blocos entram suavemente conforme a página rola. Só marca o que ainda
     está abaixo da dobra, para nada piscar no carregamento. */
  function initReveal() {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;

    const groups = [
      '.section-head', '.audience__inner > *', '.service', '.stack > div',
      '.steps-row > li', '.dx__copy', '.dx .report', '.promise', '.reach > *',
      '.plan', '.post', '.faq > details', '.contact__steps > li', '.contact__direct',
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
     Cena do hero: diagrama animado do fluxo de serviços da Tenant Flow.

     O movimento é só CSS (linhas "correndo", nós flutuando, chips de
     status aparecendo em loop). Aqui a gente só escala o canvas de
     600px pra largura da coluna, aplica o paralaxe sutil ao mover o
     mouse e pausa tudo quando a cena sai da tela ou a aba fica em
     segundo plano.
     ------------------------------------------------------------------ */

  function initHeroScene() {
    const scene = document.querySelector('.scene');
    if (!scene) return;

    const canvas = scene.querySelector('.scene__canvas');
    const WIDTH = 600;

    /* Escala a tela desenhada em 600px para a largura da coluna. */
    const fit = () => scene.style.setProperty('--scene-scale', (scene.clientWidth / WIDTH).toFixed(4));
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(scene);
    else window.addEventListener('resize', fit);

    if (prefersReducedMotion()) return;

    /* Pausa: fora da tela ou aba escondida. */
    const refresh = () => {
      scene.classList.toggle('is-paused', !(onScreen && !document.hidden));
    };
    let onScreen = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        refresh();
      }).observe(scene);
    }
    document.addEventListener('visibilitychange', refresh);

    initParallax(scene, canvas);
  }


  /* As janelas acompanham o mouse de leve (só com mouse de precisão). */
  function initParallax(scene, canvas) {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const area = scene.closest('.hero') || scene;
    let frame = 0;
    let mx = 0;
    let my = 0;

    const apply = () => {
      frame = 0;
      canvas.style.setProperty('--mx', mx.toFixed(3));
      canvas.style.setProperty('--my', my.toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const clamp = (v) => Math.max(-1, Math.min(1, v));

    area.addEventListener('pointermove', (event) => {
      const r = scene.getBoundingClientRect();
      mx = clamp((event.clientX - (r.left + r.width / 2)) / r.width);
      my = clamp((event.clientY - (r.top + r.height / 2)) / r.height);
      schedule();
    });
    area.addEventListener('pointerleave', () => {
      mx = 0;
      my = 0;
      schedule();
    });
  }

  /* ------------------------------------------------------------------
     "Em tempo real": tablet (Teams) e celular (Outlook) com conteúdo
     fictício entrando em loop, mais uma caixinha de sincronização do
     OneDrive. Mesma técnica de escala em canvas fixo da cena do hero. */

  const DD_PRESENCE = [
    { cls: 'is-available', label: 'Disponível' },
    { cls: 'is-away', label: 'Ausente' },
    { cls: 'is-busy', label: 'Ocupado' },
  ];

  const DD_MAIL = [
    { who: 'Microsoft 365', subject: 'Backup concluído com sucesso', time: 'agora' },
    { who: 'Segurança TI', subject: 'Relatório semanal de ameaças bloqueadas', time: '9:14' },
    { who: 'Financeiro', subject: 'Nova política de acesso aplicada', time: '8:40' },
    { who: 'RH', subject: 'Onboarding de 3 novos usuários configurado', time: 'ontem' },
  ];

  const DD_ONEDRIVE = [
    'relatorio.pdf sincronizado',
    'contrato.docx sincronizado',
    'backup.xlsx sincronizado',
  ];

  const DD_CHAT = [
    { who: 'Ana · TI', text: 'Backup de ontem rodou 100%.' },
    { who: 'Rodrigo · Suporte', text: 'Chamado #482 resolvido.' },
    { who: 'Camila · Segurança', text: 'MFA ativado para o financeiro.' },
  ];

  const DD_MAIL_SHARED = [
    { who: 'Ana · TI', subject: 'Chamado #482: impressora offline', time: 'agora' },
    { who: 'Rodrigo · Suporte', subject: 'Chamado #481 encerrado', time: '10:02' },
    { who: 'Cliente · Loja XPTO', subject: 'Pedido de acesso ao OneDrive', time: '9:50' },
    { who: 'Pedro · Infra', subject: 'Chamado #479: licença liberada', time: 'ontem' },
  ];

  const DD_MAILBOXES = {
    personal: { title: 'Caixa de entrada', mails: DD_MAIL },
    shared: { title: 'Suporte TI · Compartilhada', mails: DD_MAIL_SHARED },
  };

  function ddInitials(name) {
    return name.split(/[\s·]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  }

  function ddRotate(list, render, cap, intervalMs) {
    let i = 0;
    const tick = () => {
      render(list[i % list.length]);
      i += 1;
    };
    tick();
    return window.setInterval(tick, intervalMs);
  }

  /* Outlook: alterna sozinho entre a caixa pessoal e a caixa compartilhada
     da equipe, com o anel da barra lateral deslizando para o ícone ativo
     e a lista de e-mails trocando de conteúdo junto. */
  function initOutlookMailbox() {
    const rail = document.querySelector('.dd-outlook__rail');
    const highlight = rail && rail.querySelector('.dd-outlook__rail-highlight');
    const titleEl = document.getElementById('dd-outlook-title');
    const mailList = document.getElementById('dd-mail-list');
    if (!mailList) return [];

    let mailTimer = null;
    let current = 'personal';

    function positionHighlight(key) {
      if (!rail || !highlight) return;
      const item = rail.querySelector(`.dd-outlook__rail-item[data-mailbox="${key}"]`);
      if (!item) return;
      highlight.style.transform = `translateY(${item.offsetTop - 2}px)`;
    }

    function activate(key) {
      current = key;
      const cfg = DD_MAILBOXES[key];
      if (titleEl) titleEl.textContent = cfg.title;
      if (rail) {
        rail.querySelectorAll('.dd-outlook__rail-item').forEach((el) => {
          el.classList.toggle('is-active', el.dataset.mailbox === key);
        });
      }
      positionHighlight(key);

      if (mailTimer) window.clearInterval(mailTimer);
      mailList.innerHTML = '';
      mailTimer = ddRotate(cfg.mails, (item) => {
        const li = document.createElement('li');
        li.className = 'dd-mail';
        li.innerHTML = `<span class="dd-mail__avatar">${ddInitials(item.who)}</span><span class="dd-mail__body"><span class="dd-mail__row"><span class="dd-mail__name">${item.who}</span><span class="dd-mail__time">${item.time}</span></span><span class="dd-mail__subject">${item.subject}</span></span>`;
        mailList.insertBefore(li, mailList.firstChild);
        while (mailList.children.length > 3) mailList.removeChild(mailList.lastChild);
      }, 3, 4400);
    }

    activate('personal');
    if (prefersReducedMotion() || !rail) return [mailTimer];

    const switchTimer = window.setInterval(() => {
      activate(current === 'personal' ? 'shared' : 'personal');
    }, 9000);

    return [mailTimer, switchTimer];
  }

  /* Teams: a aba "Conversas" entra em cena de vez em quando mostrando
     mensagens chegando, depois volta para "Contatos". Puramente decorativo. */
  function initTeamsActivity() {
    if (prefersReducedMotion()) return [];

    const chatTab = document.querySelector('[data-teams-tab="chats"]');
    const contactsTab = document.querySelector('[data-teams-tab="contacts"]');
    const chatList = document.getElementById('dd-chat-list');
    const contactsList = document.getElementById('dd-contacts-list');
    if (!chatTab || !contactsTab || !chatList || !contactsList) return [];

    let chatTimer = null;
    let showingChats = false;

    function stopChatTimer() {
      if (chatTimer) {
        window.clearInterval(chatTimer);
        chatTimer = null;
      }
    }

    function showChats() {
      showingChats = true;
      chatTab.classList.add('is-active');
      contactsTab.classList.remove('is-active');
      contactsList.classList.add('dd-app__list--hidden');
      chatList.classList.remove('dd-app__list--hidden');
      chatList.innerHTML = '';
      stopChatTimer();
      chatTimer = ddRotate(DD_CHAT, (item) => {
        const li = document.createElement('li');
        li.className = 'dd-msg';
        li.innerHTML = `<span class="dd-msg__avatar">${ddInitials(item.who)}</span><span class="dd-msg__body"><span class="dd-msg__name">${item.who}</span><span class="dd-msg__text">${item.text}</span></span>`;
        chatList.insertBefore(li, chatList.firstChild);
        while (chatList.children.length > 3) chatList.removeChild(chatList.lastChild);
      }, 3, 1700);
    }

    function showContacts() {
      showingChats = false;
      stopChatTimer();
      contactsTab.classList.add('is-active');
      chatTab.classList.remove('is-active');
      chatList.classList.add('dd-app__list--hidden');
      contactsList.classList.remove('dd-app__list--hidden');
    }

    const cycleTimer = window.setInterval(() => {
      if (showingChats) showContacts();
      else showChats();
    }, 6500);

    return [cycleTimer];
  }

  function initDeviceDemo() {
    const stage = document.querySelector('.device-demo__stage');
    const demo = document.querySelector('.device-demo');
    if (!stage || !demo) return;

    const canvas = stage.querySelector('.device-demo__canvas');
    const WIDTH = 520;
    const fit = () => stage.style.setProperty('--scene-scale', (stage.clientWidth / WIDTH).toFixed(4));
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
    else window.addEventListener('resize', fit);

    const liveDot = document.getElementById('dd-live-dot');
    const liveStatus = document.getElementById('dd-live-status');
    const onedriveText = document.getElementById('dd-onedrive-text');
    const timers = [];

    if (liveDot && liveStatus) {
      timers.push(ddRotate(DD_PRESENCE, (state) => {
        DD_PRESENCE.forEach((s) => liveDot.classList.remove(s.cls));
        liveDot.classList.add(state.cls);
        liveStatus.textContent = state.label;
        liveDot.classList.remove('is-pulsing');
        // reflow para poder reiniciar a animação do "ping" a cada troca
        void liveDot.offsetWidth;
        liveDot.classList.add('is-pulsing');
      }, 3, 3400));
    }

    timers.push(...initOutlookMailbox());
    timers.push(...initTeamsActivity());

    if (onedriveText) {
      timers.push(ddRotate(DD_ONEDRIVE, (text) => {
        onedriveText.textContent = text;
      }, 1, 9000));
    }

    if (prefersReducedMotion()) {
      demo.classList.add('is-paused');
      timers.forEach((id) => window.clearInterval(id));
      return;
    }

    const refresh = () => {
      demo.classList.toggle('is-paused', !(onScreen && !document.hidden));
    };
    let onScreen = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        refresh();
      }).observe(demo);
    }
    document.addEventListener('visibilitychange', refresh);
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

  initAnalytics();
  initStickyHeader();
  initMobileMenu();
  initMobileCtaBar();
  initLeadForm();
  initReveal();
  initDeviceDemo();
  initHeroScene();
})();
