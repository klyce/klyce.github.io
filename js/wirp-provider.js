/*
 * WIRP (WebInferenceRapidProtocol) local browser inference provider for Klyce.
 * Runs GGUF Q4_K_M models directly on WebGPU or WASM SIMD128 (with OPFS caching).
 */
(function () {
  'use strict';

  const MODELS = [
    {
      id: 'klyce-300m',
      label: 'Klyce 300M',
      desc: 'Local Q4_K_M · 182 MB · WebGPU / WASM',
      source: 'klyce-ai/Klyce-300M-Instruct:Klyce-300M-Instruct-Q4_K_M.gguf',
    },
    {
      id: 'quill-500m',
      label: 'Quill 500M',
      desc: 'Local Q4_K_M · 182 MB · WebGPU / WASM',
      source: 'klyce-ai/Quill-500M-Instruct:Quill-500M-Instruct-Q4_K_M.gguf',
    },
  ];

  let wirpModulePromise = null;
  let engine = null;
  let loadedKey = null;
  let loadPromise = null;
  let localFile = null;
  let localModelEntry = null;
  let lastStatus = { phase: 'idle', text: 'Not loaded yet (downloads on first message)', percent: 0, backend: null };

  function loadWirpModule() {
    if (!wirpModulePromise) {
      const modUrl = new URL('./vendor/wirp/wirp.js', window.location.href).href;
      wirpModulePromise = import(modUrl);
    }
    return wirpModulePromise;
  }

  function emitStatus(patch) {
    lastStatus = Object.assign({}, lastStatus, patch);
    window.dispatchEvent(new CustomEvent('wirp:status', { detail: lastStatus }));
  }

  function getModelsList() {
    return localModelEntry ? [localModelEntry].concat(MODELS) : MODELS.slice();
  }

  function findModel(id) {
    const all = getModelsList();
    return all.find((m) => m.id === id) || MODELS[0];
  }

  function formatMB(bytes) {
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function formatMessage(m) {
    let content = m.content || '';
    if (m.attachments && m.attachments.length) {
      const parts = [];
      if (content) parts.push(content);
      for (const a of m.attachments) {
        if (a.kind === 'text' && a.text != null) {
          parts.push(`[File: ${a.name}]\n${a.text}`);
        } else if (a.kind === 'image') {
          parts.push(`[Image: ${a.name}]`);
        }
      }
      content = parts.join('\n\n');
    }
    return { role: m.role, content };
  }

  async function ensureLoaded(settings, signal) {
    const model = findModel(settings.wirpModel);
    const backend = settings.wirpBackend || 'auto';
    const maxContextLength = Number(settings.wirpContext) || 2048;
    const key = `${model.id}|${backend}|${maxContextLength}|${model.id === 'local-gguf' && localFile ? localFile.name + ':' + localFile.size : ''}`;

    if (engine && engine.isLoaded && loadedKey === key) {
      return engine;
    }

    if (loadPromise) {
      await loadPromise;
      if (engine && engine.isLoaded && loadedKey === key) return engine;
    }

    const runLoad = async () => {
      const wirp = await loadWirpModule();
      const caps = await wirp.detectCapabilities();
      const useSimd = backend === 'wasm-scalar' ? false : caps.wasmSimd;
      const wasmUrl = new URL(
        `./vendor/wirp/wasm/${useSimd ? 'wirp_simd.wasm' : 'wirp_scalar.wasm'}`,
        window.location.href,
      ).href;

      if (!engine) {
        engine = wirp.createWirpEngine();
      }

      const source = model.id === 'local-gguf' && localFile ? localFile : model.source;
      emitStatus({ phase: 'downloading', text: `Loading ${model.label}…`, percent: 2 });

      const stats = await engine.loadModel(source, {
        backend,
        maxContextLength,
        useCache: true,
        wasmUrl,
        signal,
        onProgress(p) {
          const pct = Math.round(p.percent || 0);
          if (p.phase === 'downloading') {
            const text = p.fromCache
              ? `Loading ${model.label} from OPFS cache (${formatMB(p.totalBytes)})…`
              : `Downloading ${model.label} · ${formatMB(p.loadedBytes)} / ${formatMB(p.totalBytes)} (${pct}%)`;
            emitStatus({ phase: 'downloading', text, percent: pct });
          } else if (p.phase === 'uploading') {
            emitStatus({
              phase: 'uploading',
              text: `Preparing ${model.label} (${p.tensorIndex}/${p.tensorCount} tensors)…`,
              percent: pct,
            });
          } else if (p.phase === 'parsing') {
            emitStatus({ phase: 'parsing', text: `Parsing GGUF header…`, percent: pct });
          }
        },
      });

      loadedKey = key;
      emitStatus({
        phase: 'ready',
        text: `Ready · ${model.label} on ${stats.deviceLabel} (${(stats.loadMs / 1000).toFixed(2)}s${stats.fromCache ? ', cached' : ''})`,
        percent: 100,
        backend: stats.backend,
        deviceLabel: stats.deviceLabel,
      });
      return engine;
    };

    loadPromise = runLoad();
    try {
      return await loadPromise;
    } catch (err) {
      loadedKey = null;
      if (err && err.name !== 'AbortError') {
        emitStatus({ phase: 'error', text: `Load failed: ${err.message || err}`, percent: 0 });
      }
      throw err;
    } finally {
      loadPromise = null;
    }
  }

  async function loadLocalFile(file, settings) {
    localFile = file;
    localModelEntry = {
      id: 'local-gguf',
      label: file.name.replace(/\.gguf$/i, ''),
      desc: `Local file · ${formatMB(file.size)}`,
      source: file,
    };
    const nextSettings = Object.assign({}, settings, { wirpModel: 'local-gguf' });
    await ensureLoaded(nextSettings);
    return localModelEntry;
  }

  async function clearCache() {
    const wirp = await loadWirpModule();
    await wirp.clearModelCache();
    emitStatus({ phase: 'idle', text: 'OPFS model cache cleared.', percent: 0 });
  }

  async function detectCaps() {
    const wirp = await loadWirpModule();
    return wirp.detectCapabilities();
  }

  function resetConversation() {
    if (engine && engine.isLoaded) {
      engine.resetConversation();
    }
  }

  window.WirpControl = {
    ensureLoaded,
    loadLocalFile,
    clearCache,
    detectCapabilities: detectCaps,
    resetConversation,
    getStatus: () => lastStatus,
    getModels: getModelsList,
  };

  window.Providers.register('wirp', {
    label: 'WIRP (Local GPU / WASM)',
    get models() { return getModelsList(); },
    async listModels() { return getModelsList(); },

    async chat({ messages, settings, signal, onDelta }) {
      const eng = await ensureLoaded(settings, signal);
      const formatted = messages.map(formatMessage);
      const maxTokens = Math.min(Number(settings.maxTokens) || 512, 1024);

      const res = await eng.chat(formatted, {
        maxTokens,
        temperature: settings.temperature ?? 0.7,
        topK: 40,
        topP: 0.9,
        minP: 0.05,
        repeatPenalty: 1.1,
        signal,
        onToken(piece) {
          if (piece && onDelta) onDelta({ content: piece });
        },
      });

      emitStatus({
        phase: 'ready',
        text: `Ready · ${res.stats.decodeTokPerSec.toFixed(1)} tok/s decode · ${res.stats.prefillTokPerSec.toFixed(1)} tok/s prefill (${res.stats.deviceLabel})`,
        percent: 100,
        backend: res.stats.backend,
        deviceLabel: res.stats.deviceLabel,
      });

      return {
        content: res.text,
        reasoning: '',
        finishReason: signal && signal.aborted ? 'abort' : 'stop',
        usage: {
          prompt_tokens: res.stats.promptTokens,
          completion_tokens: res.stats.generatedTokens,
          decode_tok_s: Number(res.stats.decodeTokPerSec.toFixed(1)),
          backend: res.stats.backend,
        },
      };
    },
  });
})();
