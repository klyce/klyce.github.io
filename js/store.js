/* Klyce storage: settings and chats in localStorage. */
(function () {
  const K_SETTINGS = 'klyce.settings';
  const K_CHATS = 'klyce.chats';

  const DEFAULTS = {
    name: '',
    theme: 'system',            // light | dark | system
    font: 'sans',
    enterSends: true,
    autoScroll: true,
    sidebarCollapsed: false,
    provider: 'wirp',           // local WIRP (WebGPU / WASM SIMD128)
    wirpModel: 'klyce-300m',
    wirpBackend: 'auto',        // auto | webgpu | wasm-simd-mt | wasm-simd | wasm-scalar
    wirpContext: 2048,
    temperature: 0.7,
    maxTokens: 512,
    stream: true,
    systemPrompt: '',
  };

  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { console.warn('Klyce: could not save', e); return false; }
  }

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  const VALID_MODELS = ['klyce-300m', 'quill-500m'];
  const LEGACY_SYSTEM_PROMPT = 'You are Klyce, a helpful, concise assistant.';

  function migrate(s) {
    s.provider = 'wirp';
    delete s.preset; delete s.endpoints; delete s.klyceModel;
    delete s.dummyModel; delete s.think;
    delete s.baseUrl; delete s.apiKey; delete s.model;
    delete s.settingsVersion;
    if (!VALID_MODELS.includes(s.wirpModel)) s.wirpModel = 'klyce-300m';
    if (s.systemPrompt === LEGACY_SYSTEM_PROMPT) s.systemPrompt = '';
    if (!['auto', 'webgpu', 'wasm-simd-mt', 'wasm-simd', 'wasm-scalar'].includes(s.wirpBackend)) s.wirpBackend = 'auto';
    if (![1024, 2048, 4096].includes(Number(s.wirpContext))) s.wirpContext = 2048;
    return s;
  }

  const Store = {
    uid,
    settings: migrate(Object.assign({}, DEFAULTS, read(K_SETTINGS, {}))),
    chats: read(K_CHATS, []),
    defaults: DEFAULTS,

    saveSettings(patch) {
      Object.assign(this.settings, patch || {});
      write(K_SETTINGS, this.settings);
    },
    saveChats() {
      if (!write(K_CHATS, this.chats)) window.dispatchEvent(new CustomEvent('klyce:storage-full'));
    },
    getChat(id) { return this.chats.find((c) => c.id === id); },
    createChat() {
      const now = Date.now();
      const chat = { id: uid(), title: 'New chat', created: now, updated: now, starred: false, messages: [] };
      this.chats.unshift(chat);
      return chat;
    },
    deleteChat(id) {
      this.chats = this.chats.filter((c) => c.id !== id);
      this.saveChats();
    },
    touch(chat) {
      chat.updated = Date.now();
      this.chats.sort((a, b) => b.updated - a.updated);
    },
    bytesUsed() {
      let n = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('klyce.')) n += (localStorage.getItem(k) || '').length * 2;
      }
      return n;
    },
    exportAll() {
      return { app: 'klyce', version: 1, exported: new Date().toISOString(), chats: this.chats };
    },
    importAll(data) {
      const list = Array.isArray(data) ? data : data && data.chats;
      if (!Array.isArray(list)) throw new Error('This file has no chats in it.');
      const have = new Set(this.chats.map((c) => c.id));
      let added = 0;
      for (const c of list) {
        if (!c || !Array.isArray(c.messages)) continue;
        if (have.has(c.id)) c.id = uid();
        this.chats.push(c); added++;
      }
      this.chats.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      this.saveChats();
      return added;
    },
    clearChats() { this.chats = []; this.saveChats(); },
    resetAll() {
      localStorage.removeItem(K_CHATS);
      localStorage.removeItem(K_SETTINGS);
    },
  };

  // Save the migrated settings right away so old endpoint settings and API keys are removed from storage.
  if (read(K_SETTINGS, null)) write(K_SETTINGS, Store.settings);
  window.Store = Store;
})();
