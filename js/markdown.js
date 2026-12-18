/* Klyce markdown: marked + DOMPurify + highlight.js, with code-block headers and copy buttons. */
(function () {
  marked.setOptions({ gfm: true, breaks: false });

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A' && node.getAttribute('href')) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
    if (node.tagName === 'INPUT') node.setAttribute('disabled', '');
  });

  const LANG_NAMES = {
    js: 'javascript', ts: 'typescript', py: 'python', sh: 'bash', shell: 'bash', zsh: 'bash',
    yml: 'yaml', md: 'markdown', 'c++': 'cpp', rs: 'rust', golang: 'go', ps1: 'powershell', html: 'xml',
  };

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toHtml(md) {
    const raw = marked.parse(md || '');
    return DOMPurify.sanitize(raw, { ADD_ATTR: ['target'] });
  }

  // Render markdown into `el`. `streaming` skips work that only matters once text is final.
  function render(el, md, streaming) {
    el.innerHTML = toHtml(md);
    enhance(el, streaming);
  }

  function enhance(el) {
    el.querySelectorAll('pre > code').forEach((code) => {
      const pre = code.parentElement;
      if (pre.parentElement && pre.parentElement.classList.contains('code-block')) return;
      const m = (code.className || '').match(/language-([\w+#.-]+)/);
      let label = m ? m[1] : '';
      const lang = LANG_NAMES[label.toLowerCase()] || label.toLowerCase();
      const text = code.textContent;
      if (lang && hljs.getLanguage(lang)) {
        try { code.innerHTML = hljs.highlight(text, { language: lang, ignoreIllegals: true }).value; code.classList.add('hljs'); }
        catch (e) { /* leave as text */ }
      } else {
        code.classList.add('hljs');
      }
      const wrap = document.createElement('div');
      wrap.className = 'code-block';
      wrap.innerHTML = `<div class="code-head"><span class="code-lang">${escapeHtml(label || 'text')}</span>
        <span class="code-tools">
          <button type="button" class="code-btn" data-act="wrap" title="Toggle line wrap">${Icons.svg('wrap', 15)}</button>
          <button type="button" class="code-btn" data-act="copy-code">${Icons.svg('copy', 15)}<span>Copy</span></button>
        </span></div>`;
      pre.replaceWith(wrap);
      wrap.appendChild(pre);
    });
    el.querySelectorAll('table').forEach((t) => {
      if (t.parentElement.classList.contains('table-wrap')) return;
      const w = document.createElement('div');
      w.className = 'table-wrap';
      t.replaceWith(w);
      w.appendChild(t);
    });
  }

  window.Markdown = { render, toHtml, escapeHtml };
})();
