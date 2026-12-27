/*
  Tenant Flow · teste de e-mail (MX, SPF, DKIM e DMARC)

  Lê os registros públicos de DNS do domínio direto do navegador do visitante,
  pelo DNS público do Google (e pelo da Cloudflare, se o primeiro falhar).
  Nada passa por servidor da Tenant Flow e nada é gravado.

  Uso no HTML: um bloco com data-email-check contendo um <form>, um elemento
  [data-status] e um [data-results]. Com data-email-check="completo" o
  resultado traz explicação, registro encontrado e ações.
*/
(() => {
  'use strict';

  const RESOLVERS = ['https://dns.google/resolve', 'https://cloudflare-dns.com/dns-query'];
  const TYPE = { MX: 15, TXT: 16 };

  /* Nomes de chave DKIM mais usados. O DNS não permite listar as chaves de um
     domínio, só perguntar por um nome: por isso "não localizado" não é o
     mesmo que "não existe". */
  const DKIM_SELECTORS = [
    'selector1', 'selector2', 'google', 'zoho', 'zmail', 'default', 'dkim', 'mail',
    'k1', 'k2', 'k3', 's1', 's2', 'brevo1', 'brevo2', 'hostingermail1', 'hostingermail-a', 'titan1',
    'locaweb', 'x', 'smtp', 'key1', 'protonmail', 'fm1', 'sig1', 'resend', 'mandrill', 'hs1'
  ];

  const PROVIDERS = [
    [/\.mail\.protection\.outlook\.com$|\.mx\.microsoft$/, 'Microsoft 365'],
    [/google(mail)?\.com$/, 'Google Workspace'],
    [/zoho(mail)?\./, 'Zoho Mail'],
    [/hostinger/, 'Hostinger'],
    [/titan\.email$/, 'Titan'],
    [/locaweb/, 'Locaweb'],
    [/uhserver|uol/, 'UOL Host'],
    [/secureserver\.net$/, 'GoDaddy'],
    [/protonmail/, 'Proton Mail'],
    [/icloud\.com$/, 'iCloud']
  ];

  const LABEL = { ok: 'Correto', warn: 'Ajustar', bad: 'Corrigir', info: 'Conferir' };

  function parseDomain(raw) {
    let text = String(raw || '').trim().toLowerCase();
    if (text.includes('@')) text = text.split('@').pop();
    text = text.replace(/^[a-z]+:\/\//, '').split(/[/?#:\s]/)[0].replace(/^www\./, '').replace(/\.+$/, '');
    try {
      text = new URL(`https://${text}`).hostname;
    } catch {
      return null;
    }
    return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(text) ? text : null;
  }

  async function ask(resolver, name, type) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(`${resolver}?name=${encodeURIComponent(name)}&type=${type}`, {
        headers: { Accept: 'application/dns-json' },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      /* 0 = respondeu, 3 = nome não existe. O resto é falha de consulta. */
      if (body.Status !== 0 && body.Status !== 3) throw new Error(`DNS ${body.Status}`);
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  async function lookup(name, type) {
    let body;
    try {
      body = await ask(RESOLVERS[0], name, type);
    } catch {
      body = await ask(RESOLVERS[1], name, type);
    }
    const records = (body.Answer || []).filter((a) => a.type === TYPE[type]).map((a) => cleanData(a.data));
    return { missing: body.Status === 3, records };
  }

  /* Registros longos chegam em pedaços entre aspas: "parte 1" "parte 2". */
  function cleanData(data) {
    const text = String(data).trim();
    if (!text.startsWith('"')) return text;
    return (text.match(/"((?:[^"\\]|\\.)*)"/g) || []).map((p) => p.slice(1, -1).replace(/\\(.)/g, '$1')).join('');
  }

  const tagsOf = (record) => Object.fromEntries(record.split(';').map((part) => {
    const at = part.indexOf('=');
    return at < 0 ? ['', ''] : [part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim()];
  }));

  function checkMx({ records }) {
    const hosts = records.map((r) => r.split(/\s+/)).sort((a, b) => a[0] - b[0]).map((p) => (p[1] || '').replace(/\.$/, '').toLowerCase()).filter(Boolean);
    if (!hosts.length) {
      return { state: 'bad', title: 'Este domínio não recebe e-mail', text: 'Não há servidor de e-mail (registro MX) publicado. Quem escrever para este domínio recebe a mensagem de volta.' };
    }
    const provider = (PROVIDERS.find(([pattern]) => hosts.some((h) => pattern.test(h))) || [])[1];
    return { state: 'ok', provider, title: provider ? `E-mail em ${provider}` : 'Servidor de e-mail publicado', text: 'As mensagens enviadas para este domínio têm um destino definido.', raw: hosts.join('\n') };
  }

  /* O SPF pode consultar no máximo 10 endereços. Passou disso, ele é
     tratado como inválido, mesmo com o texto certo. */
  async function countSpfLookups(record, seen = new Set()) {
    let total = 0;
    for (const term of record.split(/\s+/).slice(1)) {
      const nested = term.match(/^[+?~-]?include:(.+)$/i) || term.match(/^redirect=(.+)$/i);
      if (nested) {
        total += 1;
        const name = nested[1].toLowerCase();
        if (seen.has(name) || seen.size >= 15 || name.includes('%')) continue;
        seen.add(name);
        const { records } = await lookup(name, 'TXT');
        const next = records.find((r) => /^v=spf1(\s|$)/i.test(r));
        if (next) total += await countSpfLookups(next, seen);
      } else if (/^[+?~-]?(a|mx|ptr|exists)([:/]|$)/i.test(term)) {
        total += 1;
      }
    }
    return total;
  }

  async function checkSpf({ records }) {
    const spf = records.filter((r) => /^v=spf1(\s|$)/i.test(r));
    if (!spf.length) return { state: 'bad', title: 'SPF não encontrado', text: 'O domínio não diz quais servidores podem enviar e-mail em nome dele. Qualquer um pode tentar se passar pela sua empresa.' };
    if (spf.length > 1) return { state: 'bad', title: `${spf.length} registros SPF ao mesmo tempo`, text: 'Só pode existir um. Com mais de um, os provedores ignoram todos. É preciso juntar tudo em um registro só.', raw: spf.join('\n') };

    const raw = spf[0];
    const all = (raw.match(/(?:^|\s)([+?~-]?)all(?:\s|$)/i) || [])[1];
    if (all === '' || all === '+') return { state: 'bad', title: 'SPF libera qualquer servidor', text: 'O registro termina em +all, que autoriza qualquer um a enviar em nome do domínio.', raw };

    let lookups = null;
    try { lookups = await countSpfLookups(raw); } catch { /* segue sem a contagem */ }
    if (lookups > 10) return { state: 'bad', title: `SPF passa do limite: ${lookups} consultas`, text: 'O máximo é 10. Acima disso, os provedores tratam o SPF como inválido.', raw };
    if (all === '?' || (all === undefined && !/\sredirect=/i.test(raw))) return { state: 'warn', title: 'SPF sem regra final', text: 'O registro lista servidores, mas não diz o que fazer com os outros. O final deveria ser ~all ou -all.', raw };
    return { state: 'ok', title: 'SPF publicado', text: `Os servidores autorizados estão declarados${lookups === null ? '' : `, com ${lookups} de 10 consultas usadas`}.`, raw };
  }

  async function checkDkim(domain) {
    const answers = await Promise.allSettled(DKIM_SELECTORS.map(async (selector) => {
      const { records } = await lookup(`${selector}._domainkey.${domain}`, 'TXT');
      const key = records.find((r) => tagsOf(r).p);
      return key ? selector : null;
    }));
    const found = answers.filter((a) => a.status === 'fulfilled' && a.value).map((a) => a.value);
    if (found.length) return { state: 'ok', title: 'Assinatura DKIM encontrada', text: 'Há chave publicada para assinar as mensagens. Falta só confirmar que o provedor está mesmo assinando com ela.', raw: found.map((s) => `${s}._domainkey.${domain}`).join('\n') };
    if (answers.every((a) => a.status === 'rejected')) throw new Error('dkim');
    return { state: 'info', title: 'DKIM não localizado', text: 'Procuramos nos nomes de chave mais comuns e não achamos. Pode existir com outro nome: a confirmação é feita no painel do seu provedor de e-mail.' };
  }

  async function checkDmarc(domain) {
    const labels = domain.split('.');
    for (let i = 0; i <= labels.length - 2; i += 1) {
      const name = labels.slice(i).join('.');
      /* com.br, org.br, com.pt…: terminação pública, não é a empresa. */
      if (i > 0 && /^[a-z]{2,4}\.[a-z]{2}$/.test(name)) break;
      const { records } = await lookup(`_dmarc.${name}`, 'TXT');
      const dmarc = records.filter((r) => /^v=DMARC1\s*(;|$)/i.test(r));
      if (dmarc.length > 1) return { state: 'bad', title: `${dmarc.length} registros DMARC ao mesmo tempo`, text: 'Só pode existir um. Com mais de um, os provedores ignoram a política.', raw: dmarc.join('\n') };
      if (dmarc.length) return readDmarc(dmarc[0], i > 0 ? name : null);
    }
    return { state: 'bad', title: 'DMARC não encontrado', text: 'Sem ele, ninguém sabe o que fazer com um e-mail falso em nome da sua empresa, e você não é avisado.' };
  }

  function readDmarc(raw, inheritedFrom) {
    const tags = tagsOf(raw);
    const policy = ((inheritedFrom && tags.sp) || tags.p || '').toLowerCase();
    const origin = inheritedFrom ? ` Política herdada de ${inheritedFrom}.` : '';
    const reports = tags.rua ? '' : ' Não há endereço para receber relatórios.';
    if (policy === 'none') return { state: 'warn', title: 'DMARC só observa', text: `A política p=none registra e-mails falsos, mas não barra nenhum.${reports}${origin}`, raw };
    if (policy !== 'quarantine' && policy !== 'reject') return { state: 'bad', title: 'DMARC sem política válida', text: `O registro existe, mas não diz o que fazer com e-mail falso.${origin}`, raw };
    if (tags.pct && Number(tags.pct) < 100) return { state: 'warn', title: `DMARC vale para ${tags.pct}% dos e-mails`, text: `O resto passa sem a política.${reports}${origin}`, raw };
    return { state: 'ok', title: 'DMARC protege o domínio', text: `E-mails falsos ${policy === 'reject' ? 'são recusados' : 'vão para o spam'}.${reports}${origin}`, raw };
  }

  const failed = () => ({ state: 'info', title: 'Não deu para consultar', text: 'A consulta falhou desta vez. Tente de novo em instantes.', failed: true });

  async function runCheck(domain) {
    const [mx, txt] = await Promise.all([lookup(domain, 'MX'), lookup(domain, 'TXT')]);
    if (mx.missing && txt.missing) return { notFound: true };
    const [spf, dkim, dmarc] = await Promise.all([
      checkSpf(txt).catch(failed), checkDkim(domain).catch(failed), checkDmarc(domain).catch(failed)
    ]);
    return { rows: [
      { key: 'mx', name: 'Recebimento (MX)', ...checkMx(mx) },
      { key: 'spf', name: 'SPF', ...spf },
      { key: 'dkim', name: 'DKIM', ...dkim },
      { key: 'dmarc', name: 'DMARC', ...dmarc }
    ] };
  }

  function summaryOf(rows) {
    const count = (state) => rows.filter((r) => r.state === state).length;
    const toFix = count('bad') + count('warn');
    const toReview = count('info');
    if (toFix) return `${toFix} ${toFix === 1 ? 'ponto precisa' : 'pontos precisam'} de atenção`;
    if (toReview) return `${toReview} ${toReview === 1 ? 'ponto' : 'pontos'} para conferir`;
    return 'Tudo certo nos quatro registros';
  }

  const asText = (domain, rows) => [`Teste de e-mail do domínio ${domain}`, ...rows.map((r) => `${r.name}: ${LABEL[r.state]}. ${r.title}.`)].join('\n');

  /* Tudo entra por textContent: o conteúdo do DNS é escrito por terceiros. */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function contactLink(domain, rows, className) {
    const link = el('a', className, 'Pedir ajuda com este resultado');
    link.href = '/?assunto=email#contato';
    link.addEventListener('click', () => {
      try { sessionStorage.setItem('tf_lead_message', asText(domain, rows)); } catch { /* segue sem preencher */ }
    });
    return link;
  }

  function render(root, domain, rows) {
    const full = root.dataset.emailCheck === 'completo';
    const results = root.querySelector('[data-results]');
    const list = el('ul', 'check__rows');
    rows.forEach((row) => {
      const item = el('li', `check__row check__row--${row.state}`);
      const body = el('div', 'check__body');
      body.append(el('p', 'check__name', row.name), el('p', 'check__title', row.title));
      if (full) {
        body.append(el('p', 'check__text', row.text));
        if (row.raw) {
          const details = el('details', 'check__raw');
          details.append(el('summary', '', 'Ver registro'), el('pre', '', row.raw));
          body.append(details);
        }
      }
      item.append(body, el('span', 'check__state', LABEL[row.state]));
      list.append(item);
    });

    const actions = el('div', 'check__actions');
    if (full) {
      actions.append(contactLink(domain, rows, 'button'));
      if (navigator.clipboard) {
        const copy = el('button', 'button button--outline', 'Copiar resultado');
        copy.type = 'button';
        copy.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(asText(domain, rows));
            copy.textContent = 'Copiado';
          } catch {
            copy.textContent = 'Não foi possível copiar';
          }
        });
        actions.append(copy);
      }
    } else {
      const more = el('a', 'link-arrow', 'Ver o que cada item significa');
      more.href = `/ferramentas/teste-spf-dkim-dmarc/#${domain}`;
      actions.append(more);
    }
    results.replaceChildren(list, actions);
  }

  document.querySelectorAll('[data-email-check]').forEach((root) => {
    const form = root.querySelector('form');
    const input = form.querySelector('input');
    const button = form.querySelector('button');
    const status = root.querySelector('[data-status]');
    const results = root.querySelector('[data-results]');
    const label = button.textContent;
    const idle = [...results.childNodes];
    let running = false;

    const say = (text, isError) => {
      status.textContent = text;
      status.classList.toggle('is-error', Boolean(isError));
      input.setAttribute('aria-invalid', String(Boolean(isError)));
    };

    async function start() {
      if (running) return;
      const domain = parseDomain(input.value);
      if (!domain) {
        say('Digite um domínio válido, como suaempresa.com.br.', true);
        input.focus();
        return;
      }
      running = true;
      input.value = domain;
      button.disabled = true;
      button.textContent = 'Testando…';
      root.classList.add('is-running');
      say(`Consultando ${domain}…`);
      try {
        const outcome = await runCheck(domain);
        if (outcome.notFound) {
          results.replaceChildren(...idle);
          say(`Não encontramos o domínio ${domain}. Confira se está escrito certo.`, true);
        } else {
          render(root, domain, outcome.rows);
          say(`${domain}: ${summaryOf(outcome.rows)}.`);
          if (typeof window.gtag === 'function') window.gtag('event', 'teste_email', { origem: root.dataset.emailCheck || 'home' });
        }
      } catch {
        results.replaceChildren(...idle);
        say('Não conseguimos consultar o DNS agora. Verifique sua conexão e tente de novo.', true);
      } finally {
        running = false;
        button.disabled = false;
        button.textContent = label;
        root.classList.remove('is-running');
      }
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      start();
    });

    /* Quem vem da home já chega com o domínio no endereço (#dominio.com.br). */
    if (root.dataset.emailCheck === 'completo' && parseDomain(location.hash.slice(1))) {
      input.value = location.hash.slice(1);
      start();
    }
  });
})();
