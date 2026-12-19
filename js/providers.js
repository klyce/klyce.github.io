/*
 * Klyce model providers.
 *
 * Klyce runs locally via WIRP (WebInferenceRapidProtocol) with Klyce 300M (default) and Quill 500M on WebGPU / WASM SIMD128.
 *
 * Every provider has the same small interface:
 *
 *   provider.label                      -> display name
 *   provider.listModels(settings)       -> Promise<[{ id, label, desc }]>
 *   provider.chat({ messages, settings, signal, onDelta })
 *        messages: [{ role: 'system'|'user'|'assistant', content, attachments? }]
 *        onDelta({ content?, reasoning? }) is called for every streamed piece
 *        resolves to { content, reasoning, finishReason, usage }
 */
(function () {
  const registry = {};

  function register(id, provider) { registry[id] = Object.assign({ id }, provider); }
  function get(id) { return registry[id] || registry.wirp; }

  window.Providers = { register, get, all: registry };
})();
