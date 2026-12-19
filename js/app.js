/* Klyce app: UI wiring. Depends on Icons, Store, Providers, Markdown. */
(function () {
  'use strict';
  const VERSION = '1.0.0';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => Markdown.escapeHtml(String(s == null ? '' : s));
  const S = Store.settings;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

  const el = {
    app: $('#app'), sidebar: $('#sidebar'), scrim: $('#sbScrim'),
    recentList: $('#recentList'), starredList: $('#starredList'), starredSection: $('#starredSection'), recentEmpty: $('#recentEmpty'),
    welcome: $('#welcome'), thread: $('#thread'), threadWrap: $('#threadWrap'), messages: $('#messages'),
    composer: $('#composer'), input: $('#input'), sendBtn: $('#sendBtn'), stopBtn: $('#stopBtn'),
    dock: $('#composerDock'), slotWelcome: $('#composerSlotWelcome'), slotDock: $('#composerSlotDock'),
    attachments: $('#attachments'), fileInput: $('#fileInput'), modelBtn: $('#modelBtn'), modelName: $('#modelName'),
    titleBtn: $('#titleBtn'), chatTitle: $('#chatTitle'), shareBtn: $('#shareBtn'), scrollDown: $('#scrollDown'),
    menuRoot: $('#menuRoot'), toastRoot: $('#toastRoot'),
  };

  const state = {
    chatId: null,
    pending: [],            // attachments for the next message
    gen: null,              // { ctrl, chatId, msgId }
  };

  /* ------------------------------------------------------------------ */
  /* Small utilities                                                     */
  /* ------------------------------------------------------------------ */

  function toast(msg, ms) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    el.toastRoot.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 250); }, ms || 2200);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* ignore */ }
      ta.remove(); return ok;
    }
  }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function fmtBytes(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }

  function relTime(ts) {
    const d = (Date.now() - ts) / 1000;
    if (d < 60) return 'just now';
    if (d < 3600) return Math.floor(d / 60) + ' min ago';
    if (d < 86400) return Math.floor(d / 3600) + ' h ago';
    if (d < 86400 * 7) return Math.floor(d / 86400) + ' d ago';
    return new Date(ts).toLocaleDateString();
  }

  function ask({ title, text, input, okText, danger }) {
    const dlg = $('#askDlg');
    $('#askTitle').textContent = title || '';
    $('#askText').textContent = text || '';
    $('#askText').hidden = !text;
    const inp = $('#askInput');
    inp.hidden = input == null;
    inp.value = input || '';
    const ok = $('#askOk');
    ok.textContent = okText || 'OK';
    ok.className = danger ? 'danger-btn solid' : 'primary-btn';
    dlg.returnValue = '';
    dlg.showModal();
    if (input != null) { inp.focus(); inp.select(); } else ok.focus();
    return new Promise((resolve) => {
      dlg.addEventListener('close', function onClose() {
        dlg.removeEventListener('close', onClose);
        if (dlg.returnValue !== 'ok') return resolve(null);
        resolve(input != null ? inp.value : true);
      });
    });
  }
  $('#askInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); $('#askDlg').close('ok'); }
  });

  /* ------------------------------------------------------------------ */
  /* Popover menus                                                       */
  /* ------------------------------------------------------------------ */

  let openMenu = null;
  function closeMenu() {
    if (openMenu) { openMenu.el.remove(); if (openMenu.anchor) openMenu.anchor.classList.remove('menu-open'); openMenu = null; }
  }
  // items: [{ label, icon, desc, onClick, checked, danger, kbd } | 'sep' | { header }]
  function showMenu(anchor, items, opts) {
    closeMenu();
    opts = opts || {};
    const m = document.createElement('div');
    m.className = 'menu' + (opts.className ? ' ' + opts.className : '');
    m.setAttribute('role', 'menu');
    for (const it of items) {
      if (it === 'sep') { m.insertAdjacentHTML('beforeend', '<div class="menu-sep"></div>'); continue; }
      if (it.header) { m.insertAdjacentHTML('beforeend', `<div class="menu-header">${esc(it.header)}</div>`); continue; }
      if (it.html) { const d = document.createElement('div'); d.innerHTML = it.html; m.appendChild(d.firstElementChild); continue; }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'menu-item' + (it.danger ? ' danger' : '') + (it.desc ? ' two-line' : '');
      b.setAttribute('role', 'menuitem');
      b.innerHTML = `${it.icon ? Icons.svg(it.icon, 18) : ''}<span class="mi-text"><span class="mi-label">${esc(it.label)}</span>${it.desc ? `<span class="mi-desc">${esc(it.desc)}</span>` : ''}</span>${it.kbd ? `<span class="mi-kbd">${esc(it.kbd)}</span>` : ''}${it.checked ? `<span class="mi-check">${Icons.svg('check', 18)}</span>` : ''}`;
      b.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); it.onClick && it.onClick(); });
      m.appendChild(b);
    }
    el.menuRoot.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let left = opts.align === 'right' ? r.right - mw : r.left;
    let top = opts.placement === 'top' ? r.top - mh - 6 : r.bottom + 6;
    if (top + mh > innerHeight - 8) top = r.top - mh - 6;
    if (top < 8) top = Math.min(r.bottom + 6, innerHeight - mh - 8);
    left = Math.max(8, Math.min(left, innerWidth - mw - 8));
    m.style.left = left + 'px';
    m.style.top = top + 'px';
    anchor.classList.add('menu-open');
    openMenu = { el: m, anchor };
    const first = m.querySelector('.menu-item');
    if (first && opts.focus !== false) first.focus({ preventScroll: true });
    return m;
  }
  document.addEventListener('mousedown', (e) => {
    if (openMenu && !openMenu.el.contains(e.target) && !openMenu.anchor.contains(e.target)) closeMenu();
  });
  addEventListener('resize', closeMenu);
  addEventListener('blur', closeMenu);

  /* ------------------------------------------------------------------ */
  /* Theme, font, greeting                                               */
  /* ------------------------------------------------------------------ */

  const mql = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const dark = S.theme === 'dark' || (S.theme === 'system' && mql.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('meta[name="theme-color"]').content = dark ? '#0f0f0f' : '#ffffff';
  }
  mql.addEventListener('change', applyTheme);

  function applyFont() { document.documentElement.dataset.font = S.font || 'sans'; }

  function greeting() {
    const h = new Date().getHours();
    const part = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const name = (S.name || '').trim();
    const extra = ['Ready when you are', 'What\'s on your mind', 'Let\'s make something'];
    if (!name && Math.random() < 0.35) return extra[Math.floor(Math.random() * extra.length)];
    return name ? `${part}, ${name}` : part;
  }

  function renderProfile() {
    const name = (S.name || '').trim() || 'You';
    const wirpSt = window.WirpControl && window.WirpControl.getStatus();
    const suffix = wirpSt && wirpSt.backend ? `WIRP · ${wirpSt.backend}` : 'WIRP local';
    $('#profileName').textContent = name;
    $('#profileAvatar').textContent = name[0].toUpperCase();
    $('#profilePlan').textContent = `${currentModelLabel()} · ${suffix}`;
    $('#planPillModel').textContent = `${currentModelLabel()} (${suffix})`;
  }

  /* ------------------------------------------------------------------ */
  /* Suggestion chips                                                    */
  /* ------------------------------------------------------------------ */

  const CHIPS = [
    { icon: 'code', label: 'Code', prompts: ['Write a Python function that sorts a list with merge sort', 'Write a JavaScript fetch helper with retries', 'Write a SQL query for the top customers this month', 'Write a small Rust program that counts words'] },
    { icon: 'pen', label: 'Write', prompts: ['Write a short poem about late-night coding', 'Write a haiku about the first snow', 'Show me a markdown demo'] },
    { icon: 'book', label: 'Learn', prompts: ['Explain how a transformer language model works', 'What is gradient checkpointing?', 'Compare SQLite, Postgres and MySQL in a table'] },
    { icon: 'bulb', label: 'Plan', prompts: ['Give me ideas for a weekend side project', 'How do I plan a 2-week study schedule?', 'List steps to launch a small website'] },
  ];

  function renderChips() {
    const box = $('#chips');
    box.innerHTML = '';
    CHIPS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.innerHTML = `${Icons.svg(c.icon, 16)}<span>${esc(c.label)}</span>`;
      b.addEventListener('click', () => {
        if (c.action) return c.action();
        showMenu(b, c.prompts.map((p) => ({ label: p, onClick: () => { setInput(p); el.input.focus(); } })), { className: 'chip-menu' });
      });
      box.appendChild(b);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Sidebar                                                             */
  /* ------------------------------------------------------------------ */

  function chatItem(c) {
    const li = document.createElement('li');
    li.className = 'chat-item' + (c.id === state.chatId ? ' active' : '');
    li.dataset.id = c.id;
    const busy = state.gen && state.gen.chatId === c.id;
    li.innerHTML = `<a href="#/chat/${c.id}" class="chat-link" title="${esc(c.title)}"><span class="chat-title">${esc(c.title)}</span>${busy ? '<span class="busy-dot"></span>' : ''}</a>
      <button class="chat-more" aria-label="Chat options">${Icons.svg('dots', 18)}</button>`;
    li.querySelector('.chat-link').addEventListener('click', (e) => { e.preventDefault(); openChat(c.id); closeMobileSidebar(); });
    li.querySelector('.chat-more').addEventListener('click', (e) => {
      e.stopPropagation();
      showMenu(e.currentTarget, chatMenuItems(c), { align: 'left' });
    });
    return li;
  }

  function chatMenuItems(c) {
    return [
      { label: c.starred ? 'Unstar' : 'Star', icon: 'star', onClick: () => { c.starred = !c.starred; Store.saveChats(); renderSidebar(); } },
      { label: 'Rename', icon: 'edit', onClick: () => renameChat(c) },
      { label: 'Export as Markdown', icon: 'download', onClick: () => exportChat(c) },
      'sep',
      { label: 'Delete', icon: 'trash', danger: true, onClick: () => deleteChat(c) },
    ];
  }

  function renderSidebar() {
    const starred = Store.chats.filter((c) => c.starred);
    const recent = Store.chats.filter((c) => !c.starred && c.messages.length);
    el.starredSection.hidden = !starred.length;
    el.starredList.replaceChildren(...starred.map(chatItem));
    el.recentList.replaceChildren(...recent.map(chatItem));
    el.recentEmpty.hidden = recent.length + starred.length > 0;
  }

  async function renameChat(c) {
    const name = await ask({ title: 'Rename chat', input: c.title, okText: 'Save' });
    if (name == null || !name.trim()) return;
    c.title = name.trim().slice(0, 120);
    c.titleLocked = true;
    Store.saveChats();
    renderSidebar();
    if (c.id === state.chatId) el.chatTitle.textContent = c.title;
  }

  async function deleteChat(c) {
    const ok = await ask({ title: 'Delete chat?', text: `"${c.title}" will be removed from this browser. This can't be undone.`, okText: 'Delete', danger: true });
    if (!ok) return;
    if (state.gen && state.gen.chatId === c.id) stopGeneration();
    Store.deleteChat(c.id);
    if (state.chatId === c.id) newChat();
    renderSidebar();
    toast('Chat deleted');
  }

  function exportChat(c) {
    const lines = [`# ${c.title}`, '', `_Exported from Klyce on ${new Date().toLocaleString()}_`, ''];
    for (const m of c.messages) {
      if (m.role === 'user') {
        lines.push('## You', '', m.content || '');
        (m.attachments || []).forEach((a) => lines.push(`- 📎 ${a.name}`));
      } else {
        const v = cur(m);
        lines.push(`## Klyce${v.model ? ` (${v.model})` : ''}`, '', v.content || (v.error ? `_Error: ${v.error}_` : ''));
      }
      lines.push('');
    }
    const fname = (c.title || 'chat').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'chat';
    download(fname + '.md', lines.join('\n'), 'text/markdown');
  }

  function setCollapsed(v) {
    S.sidebarCollapsed = v;
    Store.saveSettings();
    document.documentElement.classList.toggle('sb-collapsed', v);
  }
  function toggleSidebar() {
    if (innerWidth <= 768) {
      document.documentElement.classList.toggle('sb-mobile-open');
    } else setCollapsed(!S.sidebarCollapsed);
  }
  function closeMobileSidebar() { document.documentElement.classList.remove('sb-mobile-open'); }

  /* ------------------------------------------------------------------ */
  /* Views                                                               */
  /* ------------------------------------------------------------------ */

  function mountComposer(where) {
    const slot = where === 'welcome' ? el.slotWelcome : el.slotDock;
    if (el.composer.parentElement !== slot) slot.appendChild(el.composer);
  }

  function showWelcome() {
    el.welcome.hidden = false;
    el.thread.hidden = true;
    el.dock.hidden = true;
    el.titleBtn.hidden = true;
    el.shareBtn.hidden = true;
    document.title = 'Klyce';
    $('#greetingText').textContent = greeting();
    mountComposer('welcome');
    el.input.placeholder = 'How can I help you today?';
  }

  function showThread() {
    el.welcome.hidden = true;
    el.thread.hidden = false;
    el.dock.hidden = false;
    el.titleBtn.hidden = false;
    el.shareBtn.hidden = false;
    mountComposer('dock');
    el.input.placeholder = 'Reply to Klyce…';
  }

  function newChat() {
    state.chatId = null;
    if (window.WirpControl) window.WirpControl.resetConversation();
    el.messages.innerHTML = '';
    showWelcome();
    renderSidebar();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    setTimeout(() => el.input.focus(), 0);
  }

  function openChat(id) {
    const c = Store.getChat(id);
    if (!c) return newChat();
    state.chatId = id;
    showThread();
    el.chatTitle.textContent = c.title;
    document.title = c.title + ' · Klyce';
    renderMessages(c);
    renderSidebar();
    if (location.hash !== '#/chat/' + id) history.replaceState(null, '', '#/chat/' + id);
    requestAnimationFrame(() => scrollToBottom(false));
    updateSendState();
  }

  /* ------------------------------------------------------------------ */
  /* Messages                                                            */
  /* ------------------------------------------------------------------ */

  function cur(m) {
    if (!m.variants) m.variants = [{ content: m.content || '', reasoning: '', model: m.model || '' }];
    if (m.vi == null || m.vi >= m.variants.length) m.vi = m.variants.length - 1;
    return m.variants[m.vi];
  }

  function renderMessages(c) {
    el.messages.innerHTML = '';
    c.messages.forEach((m, i) => el.messages.appendChild(m.role === 'user' ? userNode(c, m, i) : assistantNode(c, m, i)));
  }

  function attachmentChips(atts) {
    if (!atts || !atts.length) return '';
    return `<div class="msg-atts">${atts.map((a) => a.kind === 'image'
      ? `<div class="att-thumb" title="${esc(a.name)}"><img src="${a.dataUrl}" alt="${esc(a.name)}"></div>`
      : `<div class="att-card" title="${esc(a.name)}">${Icons.svg('file', 18)}<span><b>${esc(a.name)}</b><small>${fmtBytes(a.size)} · ${(a.text || '').split('\n').length} lines</small></span></div>`).join('')}</div>`;
  }

  function userNode(c, m, i) {
    const d = document.createElement('div');
    d.className = 'msg user';
    d.dataset.id = m.id;
    d.innerHTML = `${attachmentChips(m.attachments)}
      <div class="user-row">
        <div class="bubble">${m.content ? `<div class="user-text">${esc(m.content)}</div>` : ''}</div>
      </div>
      <div class="msg-actions user-actions">
        <button class="act" data-act="copy" title="Copy">${Icons.svg('copy', 16)}</button>
        <button class="act" data-act="edit" title="Edit">${Icons.svg('edit', 16)}</button>
      </div>`;
    if (!m.content) d.querySelector('.user-row').remove();
    return d;
  }

  function assistantNode(c, m, i) {
    const v = cur(m);
    const d = document.createElement('div');
    d.className = 'msg assistant';
    d.dataset.id = m.id;
    d.innerHTML = `<div class="ai-head"><span class="ai-mark" data-logo></span></div>
      <div class="ai-body">
        <details class="reasoning" ${v.reasoning ? '' : 'hidden'}><summary><span class="r-label">Thought process</span>${Icons.svg('chevronDown', 16)}</summary><div class="r-text"></div></details>
        <div class="md"></div>
        <div class="err" hidden></div>
      </div>
      <div class="msg-actions ai-actions"></div>`;
    Icons.hydrate(d);
    fillAssistant(d, c, m, i);
    return d;
  }

  function fillAssistant(d, c, m, i) {
    const v = cur(m);
    const md = $('.md', d);
    Markdown.render(md, v.content || '');
    const rs = $('.reasoning', d);
    rs.hidden = !v.reasoning;
    $('.r-text', d).textContent = v.reasoning || '';
    const err = $('.err', d);
    err.hidden = !v.error;
    if (v.error) err.innerHTML = `${Icons.svg('help', 16)}<span>${esc(v.error)}</span><button class="link-btn" data-act="retry">Try again</button>`;
    if (v.stopped) { md.insertAdjacentHTML('beforeend', '<p class="stopped-note">Response stopped.</p>'); }
    renderAiActions(d, c, m, i);
  }

  function renderAiActions(d, c, m, i) {
    const v = cur(m);
    const isLast = i === c.messages.length - 1;
    const n = m.variants.length;
    const acts = $('.ai-actions', d);
    acts.innerHTML = `
      <button class="act" data-act="copy" title="Copy">${Icons.svg('copy', 16)}</button>
      <button class="act ${m.feedback === 'up' ? 'on' : ''}" data-act="up" title="Good response">${Icons.svg('thumbUp', 16)}</button>
      <button class="act ${m.feedback === 'down' ? 'on' : ''}" data-act="down" title="Bad response">${Icons.svg('thumbDown', 16)}</button>
      ${isLast ? `<button class="act retry-act" data-act="retry-menu" title="Retry">${Icons.svg('retry', 16)}<span>Retry</span></button>` : ''}
      ${n > 1 ? `<span class="variant-nav"><button class="act" data-act="prev" ${m.vi === 0 ? 'disabled' : ''} aria-label="Previous version">‹</button><span>${m.vi + 1} / ${n}</span><button class="act" data-act="next" ${m.vi === n - 1 ? 'disabled' : ''} aria-label="Next version">›</button></span>` : ''}
      <span class="act-spacer"></span>
      ${v.model ? `<span class="model-tag" title="${esc(v.usage ? `${v.usage.prompt_tokens || '?'} prompt + ${v.usage.completion_tokens || '?'} completion tokens${v.usage.decode_tok_s ? ` · ${v.usage.decode_tok_s} tok/s (${v.usage.backend || 'wirp'})` : ''}` : '')}">${esc(v.model)}</span>` : ''}`;
    d.classList.toggle('last', isLast);
  }

  // One delegated handler for every message action.
  el.messages.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const node = b.closest('.msg');
    const c = Store.getChat(state.chatId);
    if (!c) return;

    const act = b.dataset.act;
    if (act === 'copy-code') {
      const code = b.closest('.code-block').querySelector('code').textContent;
      if (await copyText(code)) flashCopied(b);
      return;
    }
    if (act === 'wrap') { b.closest('.code-block').classList.toggle('wrap'); return; }
    if (act === 'settings') { openSettings('model'); return; }

    if (!node) return;
    const i = c.messages.findIndex((m) => m.id === node.dataset.id);
    const m = c.messages[i];
    if (!m) return;

    if (act === 'copy') {
      const text = m.role === 'user' ? m.content : cur(m).content;
      if (await copyText(text || '')) flashCopied(b);
    } else if (act === 'edit') {
      startEdit(node, c, m, i);
    } else if (act === 'up' || act === 'down') {
      m.feedback = m.feedback === act ? null : act;
      Store.saveChats();
      renderAiActions(node, c, m, i);
      if (m.feedback) toast(act === 'up' ? 'Thanks for the feedback!' : 'Thanks. Noted for this chat.');
    } else if (act === 'retry' || act === 'retry-menu') {
      if (act === 'retry-menu') {
        const models = await getModels();
        showMenu(b, [
          { label: 'Try again', icon: 'retry', onClick: () => regenerate(c, i) },
          ...(models.length > 1 ? ['sep', { header: 'Try with another model' }] : []),
          ...(models.length > 1 ? models.map((md) => ({ label: md.label, checked: md.provider === S.provider && md.id === currentModelId(), onClick: () => { selectModel(md.provider, md.id); regenerate(c, i); } })) : []),
        ], { placement: 'top' });
      } else regenerate(c, i);
    } else if (act === 'prev' || act === 'next') {
      if (state.gen && state.gen.msgId === m.id) return;
      m.vi = Math.max(0, Math.min(m.variants.length - 1, m.vi + (act === 'next' ? 1 : -1)));
      Store.saveChats();
      fillAssistant(node, c, m, i);
    }
  });

  function flashCopied(b) {
    const old = b.innerHTML;
    const hasLabel = !!b.querySelector('span');
    b.innerHTML = Icons.svg('check', b.classList.contains('code-btn') ? 15 : 16) + (hasLabel ? '<span>Copied</span>' : '');
    b.classList.add('copied');
    setTimeout(() => { b.innerHTML = old; b.classList.remove('copied'); }, 1500);
  }

  function startEdit(node, c, m, i) {
    if (state.gen) return toast('Wait for the response to finish, or stop it first.');
    const row = node.querySelector('.user-row') || node;
    const box = document.createElement('div');
    box.className = 'edit-box';
    box.innerHTML = `<textarea rows="1"></textarea><div class="edit-btns"><button class="ghost-btn bordered" data-e="cancel">Cancel</button><button class="primary-btn" data-e="save">Save &amp; send</button></div>`;
    const ta = box.querySelector('textarea');
    ta.value = m.content || '';
    node.classList.add('editing');
    row.after(box);
    autoGrow(ta);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    ta.addEventListener('input', () => autoGrow(ta));
    const cancel = () => { box.remove(); node.classList.remove('editing'); };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
      if (e.key === 'Enter' && !e.shiftKey && (S.enterSends || e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    });
    const save = () => {
      const text = ta.value.trim();
      if (!text && !(m.attachments || []).length) return;
      m.content = text;
      c.messages.splice(i + 1);
      Store.saveChats();
      renderMessages(c);
      runAssistant(c);
    };
    box.querySelector('[data-e="cancel"]').onclick = cancel;
    box.querySelector('[data-e="save"]').onclick = save;
  }

  /* ------------------------------------------------------------------ */
  /* Sending & generation                                                */
  /* ------------------------------------------------------------------ */

  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 320) + 'px';
  }

  function setInput(v) { el.input.value = v; autoGrow(el.input); updateSendState(); }

  function updateSendState() {
    const has = el.input.value.trim().length > 0 || state.pending.length > 0;
    const busy = !!state.gen && state.gen.chatId === state.chatId;
    el.sendBtn.disabled = !has || busy;
    el.sendBtn.hidden = busy;
    el.stopBtn.hidden = !busy;
  }

  function autoTitle(text) {
    let t = (text || '').replace(/\s+/g, ' ').trim().replace(/^(please|can you|could you|hey|hi)[, ]+/i, '');
    if (!t) return 'New chat';
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (t.length > 42) t = t.slice(0, 42).replace(/\s+\S*$/, '') + '…';
    return t;
  }

  function send() {
    const text = el.input.value.trim();
    if (!text && !state.pending.length) return;
    if (state.gen) return;
    let c = state.chatId && Store.getChat(state.chatId);
    const fresh = !c;
    if (!c) c = Store.createChat();
    const m = { id: Store.uid(), role: 'user', content: text, created: Date.now() };
    if (state.pending.length) m.attachments = state.pending.slice();
    c.messages.push(m);
    if (!c.titleLocked && c.messages.filter((x) => x.role === 'user').length === 1) c.title = autoTitle(text || (m.attachments && m.attachments[0].name));
    Store.touch(c);
    Store.saveChats();
    state.pending = [];
    renderAttachments();
    setInput('');
    if (fresh) { openChat(c.id); }
    else el.messages.appendChild(userNode(c, m, c.messages.length - 1));
    scrollToBottom(true);
    runAssistant(c);
  }

  function regenerate(c, i) {
    if (state.gen) return;
    const m = c.messages[i];
    if (!m || m.role !== 'assistant') return;
    c.messages.splice(i + 1);
    renderMessages(c);
    runAssistant(c, m);
  }

  function historyFor(c, uptoIndex) {
    const out = [];
    const sp = (S.systemPrompt && S.systemPrompt.trim()) || currentModelSystemPrompt();
    if (sp) out.push({ role: 'system', content: sp });
    for (let k = 0; k < uptoIndex; k++) {
      const m = c.messages[k];
      if (m.role === 'user') out.push({ role: 'user', content: m.content || '', attachments: m.attachments });
      else {
        const v = cur(m);
        if (v.content && !v.error) out.push({ role: 'assistant', content: v.content });
      }
    }
    return out;
  }

  // Start (or restart, for retries) an assistant reply at the end of chat `c`.
  async function runAssistant(c, existing) {
    let m = existing;
    if (!m) {
      m = { id: Store.uid(), role: 'assistant', created: Date.now(), variants: [], vi: 0 };
      c.messages.push(m);
    }
    m.variants = m.variants || [];
    if (m.variants.length === 1 && !m.variants[0].content && m.variants[0].error) m.variants = [];
    const v = { content: '', reasoning: '', model: currentModelLabel(), created: Date.now() };
    m.variants.push(v);
    m.vi = m.variants.length - 1;
    m.feedback = null;

    const i = c.messages.indexOf(m);
    let node = el.messages.querySelector(`.msg[data-id="${m.id}"]`);
    if (!node) { node = assistantNode(c, m, i); el.messages.appendChild(node); }
    else fillAssistant(node, c, m, i);
    node.classList.add('streaming', 'waiting');
    node.classList.remove('has-reasoning');
    const mdEl = $('.md', node), rsEl = $('.reasoning', node), rText = $('.r-text', node);
    mdEl.innerHTML = '';
    $('.ai-actions', node).innerHTML = '';

    const ctrl = new AbortController();
    state.gen = { ctrl, chatId: c.id, msgId: m.id };
    updateSendState();
    renderSidebar();
    scrollToBottom(true);

    let raf = 0;
    const paint = () => {
      raf = 0;
      if (state.chatId !== c.id || !mdEl.isConnected) return;
      const stick = isNearBottom();
      node.classList.toggle('waiting', !v.content && !v.reasoning);
      node.classList.toggle('has-reasoning', !!v.reasoning);
      if (v.reasoning) {
        rsEl.hidden = false;
        rText.textContent = v.reasoning;
        if (!v.content) { rsEl.open = true; rsEl.querySelector('.r-label').textContent = 'Thinking…'; }
      }
      if (v.content) {
        if (rsEl.open && rsEl.dataset.autoOpened !== 'no') { rsEl.open = false; rsEl.dataset.autoOpened = 'no'; }
        rsEl.querySelector('.r-label').textContent = 'Thought process';
        Markdown.render(mdEl, v.content, true);
        mdEl.insertAdjacentHTML('beforeend', '<span class="caret"></span>');
        moveCaret(mdEl);
      }
      if (stick && S.autoScroll) scrollToBottom(false);
    };

    const settings = providerSettings();
    const provider = activeProvider();
    try {
      const res = await provider.chat({
        messages: historyFor(c, i),
        settings,
        signal: ctrl.signal,
        onDelta: (d) => {
          if (d.content) v.content += d.content;
          if (d.reasoning) v.reasoning += d.reasoning;
          if (!raf) raf = requestAnimationFrame(paint);
        },
      });
      if (res) {
        if (!v.content && res.content) v.content = res.content;
        if (res.usage) v.usage = res.usage;
        if (res.finishReason === 'length') v.error = 'The reply hit the length limit.';
      }
      if (!v.content && !v.error) v.error = 'The model returned an empty reply.';
    } catch (err) {
      if (err.name === 'AbortError') v.stopped = true;
      else { v.error = err.message || String(err); console.error(err); }
    } finally {
      if (raf) cancelAnimationFrame(raf);
      state.gen = null;
      Store.touch(c);
      Store.saveChats();
      if (state.chatId === c.id && node.isConnected) {
        node.classList.remove('streaming', 'waiting', 'has-reasoning');
        const idx = c.messages.indexOf(m);
        fillAssistant(node, c, m, idx);
        // the previous assistant message loses its Retry button
        $$('.msg.assistant', el.messages).forEach((n) => {
          if (n !== node) { const mm = c.messages.find((x) => x.id === n.dataset.id); if (mm) renderAiActions(n, c, mm, c.messages.indexOf(mm)); }
        });
      }
      updateSendState();
      renderSidebar();
    }
  }

  // Put the blinking caret at the end of the last text block instead of on its own line.
  function moveCaret(root) {
    const caret = root.querySelector(':scope > .caret');
    if (!caret) return;
    let last = root.lastElementChild && root.lastElementChild.previousElementSibling;
    while (last && last.lastElementChild && /^(UL|OL|LI|BLOCKQUOTE)$/.test(last.tagName)) last = last.lastElementChild;
    if (last && /^(P|LI|H[1-6])$/.test(last.tagName)) last.appendChild(caret);
    else if (last && last.classList.contains('code-block')) { const code = last.querySelector('code'); if (code) code.appendChild(caret); }
  }

  function stopGeneration() {
    if (state.gen) state.gen.ctrl.abort();
  }

  /* ------------------------------------------------------------------ */
  /* Models                                                              */
  /* ------------------------------------------------------------------ */

  function providerSettings() { return Object.assign({}, S); }
  function activeProvider() { return Providers.get(S.provider); }

  function currentModelId() {
    return S.wirpModel || 'klyce-300m';
  }
  function currentModelObj() {
    const p = activeProvider();
    const id = currentModelId();
    return (p.models || []).find((x) => x.id === id) || null;
  }
  function currentModelLabel() {
    const p = activeProvider();
    const m = currentModelObj();
    return m ? m.label : currentModelId() || p.label;
  }
  function currentModelSystemPrompt() {
    const m = currentModelObj();
    return (m && m.systemPrompt) || 'You are Klyce, a helpful, concise assistant.';
  }

  async function getModels() {
    const all = [];
    for (const p of Object.values(Providers.all)) {
      const list = await p.listModels(S);
      list.forEach((m) => all.push(Object.assign({ provider: p.id }, m)));
    }
    return all;
  }

  function selectModel(providerId, modelId) {
    if (modelId === undefined) { modelId = providerId; providerId = 'wirp'; }
    Store.saveSettings({ provider: 'wirp', wirpModel: modelId });
    if (window.WirpControl && window.WirpControl.syncSelectedModel) {
      window.WirpControl.syncSelectedModel(S);
    }
    renderModelBtn();
    renderProfile();
  }

  function renderModelBtn() {
    el.modelName.textContent = currentModelLabel();
  }

  el.modelBtn.addEventListener('click', () => {
    if (openMenu && openMenu.anchor === el.modelBtn) return closeMenu();
    const items = [];
    if (Providers.all.wirp) {
      items.push({ header: Providers.all.wirp.label });
      Providers.all.wirp.models.forEach((m) => items.push({
        label: m.label,
        desc: m.desc,
        checked: m.id === currentModelId(),
        onClick: () => selectModel('wirp', m.id),
      }));
    }
    items.push('sep');
    items.push({ label: 'Model settings', icon: 'sliders', onClick: () => openSettings('model') });
    showMenu(el.modelBtn, items, { align: 'right', placement: 'top', className: 'model-menu' });
  });

  $('#toolsBtn').addEventListener('click', (e) => {
    const items = [
      { label: 'Add files or photos', icon: 'plus', onClick: () => el.fileInput.click() },
      'sep',
      { label: 'Model settings', icon: 'sliders', onClick: () => openSettings('model') },
    ];
    showMenu(e.currentTarget, items, { placement: el.dock.hidden ? 'bottom' : 'top' });
  });

  /* ------------------------------------------------------------------ */
  /* Attachments                                                         */
  /* ------------------------------------------------------------------ */

  const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|jsonl|xml|html?|css|js|mjs|ts|tsx|jsx|py|rb|go|rs|java|kt|c|h|cpp|hpp|cs|php|sh|bat|ps1|ya?ml|toml|ini|cfg|conf|sql|log|r|swift|lua|pl|tex|srt|vtt|env|gitignore)$/i;

  function readFile(file) {
    return new Promise((resolve) => {
      const isImg = /^image\//.test(file.type);
      const isText = /^text\//.test(file.type) || TEXT_EXT.test(file.name) || /json|xml|javascript/.test(file.type);
      if (!isImg && !isText) return resolve({ error: `${file.name}: only text and image files are supported.` });
      if (isImg && file.size > 8 * 1048576) return resolve({ error: `${file.name} is over 8 MB.` });
      if (isText && file.size > 1048576) return resolve({ error: `${file.name} is over 1 MB.` });
      const r = new FileReader();
      r.onerror = () => resolve({ error: `Could not read ${file.name}.` });
      if (isImg) {
        r.onload = () => resolve({ id: Store.uid(), kind: 'image', name: file.name || 'image.png', size: file.size, type: file.type, dataUrl: r.result });
        r.readAsDataURL(file);
      } else {
        r.onload = () => resolve({ id: Store.uid(), kind: 'text', name: file.name, size: file.size, type: file.type || 'text/plain', text: r.result });
        r.readAsText(file);
      }
    });
  }

  async function addFiles(files) {
    for (const f of Array.from(files)) {
      if (state.pending.length >= 10) { toast('You can attach up to 10 files.'); break; }
      const a = await readFile(f);
      if (a.error) toast(a.error, 3500);
      else state.pending.push(a);
    }
    renderAttachments();
    updateSendState();
    el.input.focus();
  }

  function renderAttachments() {
    el.attachments.hidden = !state.pending.length;
    el.attachments.innerHTML = state.pending.map((a) => `<div class="pending-att ${a.kind}" data-id="${a.id}">
      ${a.kind === 'image' ? `<img src="${a.dataUrl}" alt="">` : `<div class="pa-file">${Icons.svg('file', 18)}<div><b>${esc(a.name)}</b><small>${fmtBytes(a.size)}</small></div></div>`}
      <button type="button" class="pa-x" aria-label="Remove ${esc(a.name)}">${Icons.svg('x', 12)}</button></div>`).join('');
  }
  el.attachments.addEventListener('click', (e) => {
    const x = e.target.closest('.pa-x');
    if (!x) return;
    const id = x.closest('.pending-att').dataset.id;
    state.pending = state.pending.filter((a) => a.id !== id);
    renderAttachments(); updateSendState();
  });

  $('#attachBtn').addEventListener('click', () => el.fileInput.click());
  el.fileInput.addEventListener('change', () => { addFiles(el.fileInput.files); el.fileInput.value = ''; });
  el.input.addEventListener('paste', (e) => {
    const files = Array.from(e.clipboardData && e.clipboardData.files || []);
    if (files.length) { e.preventDefault(); addFiles(files); }
  });

  let dragDepth = 0;
  addEventListener('dragenter', (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) { dragDepth++; $('#dropOverlay').hidden = false; } });
  addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#dropOverlay').hidden = true; } });
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); dragDepth = 0; $('#dropOverlay').hidden = true; if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

  /* ------------------------------------------------------------------ */
  /* Scrolling                                                           */
  /* ------------------------------------------------------------------ */

  function isNearBottom() {
    const w = el.threadWrap;
    return w.scrollHeight - w.scrollTop - w.clientHeight < 120;
  }
  function scrollToBottom(smooth) {
    const w = el.threadWrap;
    w.scrollTo({ top: w.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }
  el.threadWrap.addEventListener('scroll', () => {
    el.scrollDown.hidden = el.thread.hidden || isNearBottom();
  }, { passive: true });
  el.scrollDown.addEventListener('click', () => scrollToBottom(true));

  /* ------------------------------------------------------------------ */
  /* Composer events                                                     */
  /* ------------------------------------------------------------------ */

  el.input.addEventListener('input', () => { autoGrow(el.input); updateSendState(); });
  el.input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      const mod = e.ctrlKey || e.metaKey;
      if ((S.enterSends && !e.shiftKey && !mod) || (!S.enterSends && mod)) {
        e.preventDefault();
        send();
      }
    } else if (e.key === 'ArrowUp' && !el.input.value && state.chatId) {
      const c = Store.getChat(state.chatId);
      const idx = c ? c.messages.map((m) => m.role).lastIndexOf('user') : -1;
      if (idx >= 0) {
        e.preventDefault();
        const node = el.messages.querySelector(`.msg[data-id="${c.messages[idx].id}"]`);
        if (node) startEdit(node, c, c.messages[idx], idx);
      }
    }
  });
  el.composer.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  el.stopBtn.addEventListener('click', stopGeneration);
  el.composer.addEventListener('click', (e) => { if (e.target === el.composer) el.input.focus(); });

  /* ------------------------------------------------------------------ */
  /* Top bar, sidebar, profile                                           */
  /* ------------------------------------------------------------------ */

  $('#sbToggle').addEventListener('click', toggleSidebar);
  $('#sbOpenMobile').addEventListener('click', toggleSidebar);
  el.scrim.addEventListener('click', closeMobileSidebar);
  $('#newChatBtn').addEventListener('click', () => { newChat(); closeMobileSidebar(); });
  $('#brandHome').addEventListener('click', (e) => { e.preventDefault(); newChat(); closeMobileSidebar(); });
  $('#searchBtn').addEventListener('click', openSearch);
  $('#newChatMobile').addEventListener('click', newChat);
  $('#chatsBtn').addEventListener('click', openSearch);

  el.titleBtn.addEventListener('click', () => {
    const c = Store.getChat(state.chatId);
    if (c) showMenu(el.titleBtn, chatMenuItems(c));
  });
  el.shareBtn.addEventListener('click', () => { const c = Store.getChat(state.chatId); if (c) exportChat(c); });

  $('#profileBtn').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (openMenu && openMenu.anchor === b) return closeMenu();
    const mod = isMac ? '⌘' : 'Ctrl+';
    showMenu(b, [
      { html: `<div class="menu-profile"><span class="avatar">${esc(((S.name || 'You').trim() || 'Y')[0].toUpperCase())}</span><div><b>${esc(S.name || 'You')}</b><small>${esc($('#profilePlan').textContent)}</small></div></div>` },
      'sep',
      { label: 'Settings', icon: 'sliders', kbd: mod + ',', onClick: () => openSettings('general') },
      { label: 'Light', icon: 'sun', checked: S.theme === 'light', onClick: () => setTheme('light') },
      { label: 'Dark', icon: 'moon', checked: S.theme === 'dark', onClick: () => setTheme('dark') },
      { label: 'Match system', icon: 'globe', checked: S.theme === 'system', onClick: () => setTheme('system') },
      'sep',
      { label: 'Keyboard shortcuts', icon: 'help', onClick: () => openSettings('shortcuts') },
      { label: 'About Klyce', icon: 'help', onClick: () => openSettings('about') },
    ], { placement: 'top', className: 'profile-menu' });
  });

  function setTheme(t) { Store.saveSettings({ theme: t }); applyTheme(); syncThemeCards(); }

  /* ------------------------------------------------------------------ */
  /* Search                                                              */
  /* ------------------------------------------------------------------ */

  function openSearch() {
    closeMobileSidebar();
    const dlg = $('#searchDlg');
    $('#searchInput').value = '';
    renderSearch('');
    dlg.showModal();
    $('#searchInput').focus();
  }
  function snippet(text, q) {
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return '';
    const s = Math.max(0, i - 40);
    const part = text.slice(s, i + q.length + 60).replace(/\s+/g, ' ');
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
    return (s > 0 ? '…' : '') + esc(part).replace(re, (x) => `<mark>${x}</mark>`) + '…';
  }
  function renderSearch(q) {
    q = q.trim().toLowerCase();
    const ul = $('#searchResults');
    const rows = [];
    for (const c of Store.chats) {
      if (!c.messages.length) continue;
      if (!q) { rows.push({ c, snip: '' }); continue; }
      if (c.title.toLowerCase().includes(q)) { rows.push({ c, snip: '' }); continue; }
      for (const m of c.messages) {
        const t = m.role === 'user' ? m.content || '' : cur(m).content || '';
        const s = snippet(t, q);
        if (s) { rows.push({ c, snip: s }); break; }
      }
    }
    if (!rows.length) { ul.innerHTML = `<li class="sr-empty">${q ? 'No chats match that.' : 'No chats yet.'}</li>`; return; }
    ul.innerHTML = (q ? '' : '<li class="sr-heading">Recent chats</li>') + rows.slice(0, 50).map(({ c, snip }) =>
      `<li><button class="sr-item" data-id="${c.id}">${Icons.svg('chats', 18)}<span class="sr-main"><span class="sr-title">${esc(c.title)}</span>${snip ? `<span class="sr-snip">${snip}</span>` : ''}</span><span class="sr-time">${relTime(c.updated)}</span></button></li>`).join('');
  }
  $('#searchInput').addEventListener('input', (e) => renderSearch(e.target.value));
  $('#searchInput').addEventListener('keydown', (e) => {
    const items = $$('.sr-item');
    if (!items.length) return;
    let idx = items.indexOf(document.querySelector('.sr-item.kb'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      idx = e.key === 'ArrowDown' ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx - 1);
      items.forEach((x) => x.classList.remove('kb'));
      items[idx].classList.add('kb');
      items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      (items[idx] || items[0]).click();
    }
  });
  $('#searchResults').addEventListener('click', (e) => {
    const b = e.target.closest('.sr-item');
    if (!b) return;
    $('#searchDlg').close();
    openChat(b.dataset.id);
  });

  /* ------------------------------------------------------------------ */
  /* Settings                                                            */
  /* ------------------------------------------------------------------ */

  const dlg = $('#settingsDlg');

  function switchTab(tab) {
    $$('#settingsTabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.settings-panes .pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab));
    if (tab === 'data') renderStorageStat();
  }
  $('#settingsTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) switchTab(b.dataset.tab); });

  function syncThemeCards() { $$('#themeCards button').forEach((b) => b.classList.toggle('active', b.dataset.themeChoice === S.theme)); }

  function openSettings(tab, focusSel) {
    closeMenu();
    closeMobileSidebar();
    $('#setName').value = S.name || '';
    $('#setFont').value = S.font || 'sans';
    $('#setEnterSend').checked = !!S.enterSends;
    $('#setAutoScroll').checked = !!S.autoScroll;
    if ($('#setWirpBackend')) $('#setWirpBackend').value = S.wirpBackend || 'auto';
    if ($('#setWirpContext')) $('#setWirpContext').value = String(S.wirpContext || 2048);
    if ($('#wirpStatusText') && window.WirpControl) {
      $('#wirpStatusText').textContent = 'Status: ' + window.WirpControl.getStatus().text;
    }
    syncThemeCards();
    switchTab(tab || 'general');
    if (!dlg.open) dlg.showModal();
    if (focusSel) setTimeout(() => $(focusSel).focus(), 50);
  }

  // Save fields as soon as they change.
  const bind = (sel, key, fn) => $(sel).addEventListener(fn ? 'input' : 'change', () => {});
  void bind;
  function on(sel, evt, fn) { $(sel).addEventListener(evt, fn); }
  on('#setName', 'input', (e) => { Store.saveSettings({ name: e.target.value.trim() }); renderProfile(); if (!el.welcome.hidden) $('#greetingText').textContent = greeting(); });
  on('#setFont', 'change', (e) => { Store.saveSettings({ font: e.target.value }); applyFont(); });
  on('#setEnterSend', 'change', (e) => Store.saveSettings({ enterSends: e.target.checked }));
  on('#setAutoScroll', 'change', (e) => Store.saveSettings({ autoScroll: e.target.checked }));
  on('#themeCards', 'click', (e) => { const b = e.target.closest('button'); if (b) setTheme(b.dataset.themeChoice); });
  if ($('#setWirpBackend')) {
    on('#setWirpBackend', 'change', (e) => {
      Store.saveSettings({ wirpBackend: e.target.value });
      if (window.WirpControl && window.WirpControl.syncSelectedModel) window.WirpControl.syncSelectedModel(S);
      toast(`WIRP backend set to ${e.target.value}`);
    });
  }
  if ($('#setWirpContext')) {
    on('#setWirpContext', 'change', (e) => {
      Store.saveSettings({ wirpContext: Number(e.target.value) || 2048 });
      if (window.WirpControl && window.WirpControl.syncSelectedModel) window.WirpControl.syncSelectedModel(S);
      toast(`Context window set to ${e.target.value} tokens`);
    });
  }
  if ($('#wirpLoadLocalBtn')) {
    on('#wirpLoadLocalBtn', 'click', () => $('#wirpLocalFile').click());
    on('#wirpLocalFile', 'change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f || !window.WirpControl) return;
      try {
        toast(`Loading ${f.name}…`);
        await window.WirpControl.loadLocalFile(f, S);
        selectModel('wirp', 'local-gguf');
        toast(`Loaded ${f.name} locally with WIRP!`);
      } catch (err) {
        toast('Failed to load GGUF: ' + (err.message || err), 4000);
      }
    });
  }
  if ($('#wirpClearCacheBtn')) {
    on('#wirpClearCacheBtn', 'click', async () => {
      if (!window.WirpControl) return;
      await window.WirpControl.clearCache();
      toast('WIRP OPFS model cache cleared.');
    });
  }
  window.addEventListener('wirp:status', (e) => {
    const st = e.detail;
    if (!st) return;
    if ($('#wirpStatusText')) $('#wirpStatusText').textContent = 'Status: ' + st.text;
    renderProfile();
    // Show live download/tensor progress inside the active waiting assistant bubble
    if (state.gen && (st.phase === 'downloading' || st.phase === 'uploading' || st.phase === 'parsing')) {
      const node = el.messages.querySelector(`.msg[data-id="${state.gen.msgId}"]`);
      if (node && node.classList.contains('waiting')) {
        const mdEl = $('.md', node);
        if (mdEl) mdEl.innerHTML = `<p class="wirp-load-status" style="margin:0;padding-left:36px;font-size:13.5px;line-height:26.35px;color:var(--text-2)">${esc(st.text)}</p>`;
      }
    }
  });
  function renderStorageStat() {
    const n = Store.chats.length;
    const msgs = Store.chats.reduce((a, c) => a + c.messages.length, 0);
    $('#storageStat').innerHTML = `<div><b>${n}</b><span>chats</span></div><div><b>${msgs}</b><span>messages</span></div><div><b>${fmtBytes(Store.bytesUsed())}</b><span>of ~5 MB used</span></div>`;
  }
  on('#exportAll', 'click', () => download(`klyce-chats-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(Store.exportAll(), null, 2), 'application/json'));
  on('#importAll', 'click', () => $('#importFile').click());
  on('#importFile', 'change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const n = Store.importAll(JSON.parse(await f.text()));
      renderSidebar(); renderStorageStat();
      toast(`Imported ${n} chat${n === 1 ? '' : 's'}`);
    } catch (err) { toast('Import failed: ' + err.message, 4000); }
  });
  on('#deleteAll', 'click', async () => {
    if (!await ask({ title: 'Delete all chats?', text: 'Every chat in this browser will be removed. Settings stay. This can\'t be undone.', okText: 'Delete all', danger: true })) return;
    stopGeneration();
    Store.clearChats(); newChat(); renderStorageStat(); toast('All chats deleted');
  });
  on('#resetAll', 'click', async () => {
    if (!await ask({ title: 'Reset everything?', text: 'This deletes all chats and settings, then reloads the page.', okText: 'Reset', danger: true })) return;
    stopGeneration();
    Store.resetAll();
    location.hash = '';
    location.reload();
  });

  // Close any dialog via its [data-close] button or by clicking the backdrop.
  $$('dialog').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) d.close();
      else if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
      }
    });
  });

  /* ------------------------------------------------------------------ */
  /* Keyboard shortcuts                                                  */
  /* ------------------------------------------------------------------ */

  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && e.shiftKey && k === 'o') { e.preventDefault(); newChat(); }
    else if (mod && !e.shiftKey && k === 'k') { e.preventDefault(); openSearch(); }
    else if (mod && !e.shiftKey && k === 'b') { e.preventDefault(); toggleSidebar(); }
    else if (mod && e.key === ',') { e.preventDefault(); openSettings('general'); }
    else if (e.key === 'Escape') {
      if (openMenu) { closeMenu(); e.preventDefault(); }
      else if (state.gen && !document.querySelector('dialog[open]')) { stopGeneration(); e.preventDefault(); }
      closeMobileSidebar();
    } else if (e.key === '/' && !mod && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) {
      e.preventDefault(); el.input.focus();
    }
  });

  addEventListener('hashchange', () => {
    const m = location.hash.match(/^#\/chat\/(.+)$/);
    if (m && m[1] !== state.chatId) openChat(m[1]);
    else if (!m && state.chatId) newChat();
  });

  addEventListener('klyce:storage-full', () => toast('Browser storage is full. Delete or export old chats in Settings → Data.', 5000));
  addEventListener('beforeunload', () => { if (state.gen) stopGeneration(); });

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function boot() {
    Icons.hydrate();
    $('#appVersion').textContent = VERSION;
    applyTheme();
    applyFont();
    renderChips();
    renderProfile();
    renderModelBtn();
    // Drop empty chats left from an earlier session (e.g. a reload mid-stream)
    Store.chats = Store.chats.filter((c) => c.messages.length);
    Store.chats.forEach((c) => c.messages.forEach((m) => { if (m.role === 'assistant') cur(m); }));
    Store.saveChats();
    const m = location.hash.match(/^#\/chat\/(.+)$/);
    if (m && Store.getChat(m[1])) openChat(m[1]);
    else newChat();
    updateSendState();
  }

  window.Klyce = { openSettings, newChat, openChat, state, version: VERSION };
  boot();

  // Enable Cross-Origin Isolation on GitHub Pages so SharedArrayBuffer WASM workers unlock automatically.
  if (
    !window.crossOriginIsolated &&
    window.isSecureContext &&
    'serviceWorker' in navigator
  ) {
    const key = 'klyce_coi_reloaded';
    navigator.serviceWorker
      .register('./coi-sw.js')
      .then((reg) => {
        if (reg.active && !navigator.serviceWorker.controller && !sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, '1');
          window.location.reload();
        }
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'activated' && !window.crossOriginIsolated && !sessionStorage.getItem(key)) {
              sessionStorage.setItem(key, '1');
              window.location.reload();
            }
          });
        });
      })
      .catch(() => {});
  }
})();
