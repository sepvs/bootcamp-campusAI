/** Navegador mínimo para probar módulos del frontend en Node, sin librerías de DOM. */
export function installFakeBrowser(responses = {}) {
  const elements = new Map();
  const element = (key) => {
    if (!elements.has(key)) elements.set(key, { innerHTML: '', textContent: '', value: '', className: '' });
    return elements.get(key);
  };
  globalThis.document = {
    getElementById: element,
    querySelector: (selector) => element(selector.replace(/^#/, '')),
    querySelectorAll: () => [],
  };
  globalThis.window = { addEventListener() {}, scrollTo() {} };
  globalThis.location = { hash: '', origin: 'http://localhost' };
  globalThis.fetch = async (url) => ({ ok: url in responses, status: url in responses ? 200 : 404, json: async () => responses[url] ?? {} });
  /** Los campos del formulario falso se leen de `form.fields`. */
  globalThis.FormData = class {
    constructor(form) { this.form = form; }
    entries() { return Object.entries(this.form.fields); }
  };
  return { element };
}
