/* Fills the Annexe B form by matching each control to its label text. Runs only when the popup asks. Never submits. */
(function () {
  const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  const CTRL = 'textarea,select,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]):not([type=reset])';
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);

  function setValue(el, v) {
    if (el.tagName === 'SELECT') {
      const n = norm(v);
      const o = [...el.options].find((x) => x.value && (norm(x.textContent).includes(n) || norm(x.value).includes(n)));
      if (!o) return false;
      el.value = o.value;
    } else {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); // works with React-controlled inputs
    }
    for (const t of ['input', 'change', 'blur']) el.dispatchEvent(new Event(t, {bubbles: true}));
    return true;
  }

  const textWithoutControls = (node) => {
    const c = node.cloneNode(true);
    c.querySelectorAll(CTRL + ',script,style').forEach((x) => x.remove());
    c.querySelectorAll('*').forEach((x) => x.append(' ')); // keep words of sibling elements apart
    return c.textContent;
  };

  /** Text that labels a control: <label for>, wrapping label/div (only if it holds this single control), or a preceding sibling. */
  function labelsOf(el) {
    const out = [];
    for (const l of el.labels || []) out.push(l.textContent);
    for (const a of ['aria-label', 'placeholder', 'name', 'id']) if (el.getAttribute(a)) out.push(el.getAttribute(a));
    let node = el;
    for (let d = 0; d < 5 && node.parentElement; d++, node = node.parentElement) {
      const prev = node.previousElementSibling;
      if (prev && !prev.querySelector(CTRL) && textWithoutControls(prev).length < 220) out.push(textWithoutControls(prev));
      const p = node.parentElement;
      if (p.querySelectorAll(CTRL).length !== 1) break;
      out.push(textWithoutControls(p));
    }
    return out.map(norm).filter(Boolean);
  }

  const controls = () => [...document.querySelectorAll(CTRL)].filter((e) => !e.disabled && !e.readOnly && visible(e));

  function fillTable(data, overwrite, report) {
    // locate the "Besoin / fonction" header, then group the controls that follow into rows (a row ends at a <select> or after 3 controls)
    const all = controls();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let start = null, stop = null, n;
    while ((n = walker.nextNode())) {
      const t = norm(n.textContent);
      if (!start && t.startsWith('besoin / fonction')) start = n;
      else if (start && !stop && /^4\.\s*integration/.test(t)) stop = n;
    }
    if (!start) { report.missing.push('Tableau « Fonctions médicales prioritaires » (en-tête introuvable)'); return; }
    const inRange = all.filter((c) => (start.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) && (!stop || (stop.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING)));
    const rows = []; let row = [];
    for (const c of inRange) { row.push(c); if (c.tagName === 'SELECT' || row.length === 3) { rows.push(row); row = []; } }
    if (row.length) rows.push(row);
    data.functions.forEach((vals, i) => {
      const r = rows[i];
      if (!r) return void report.missing.push(`Tableau fonctions, ligne ${i + 1} (ligne absente : cliquer « ajouter » puis relancer)`);
      vals.forEach((v, j) => {
        const el = r[j];
        if (!el) return;
        if (el.value && !overwrite) return void report.skipped.push(`Tableau ligne ${i + 1}, colonne ${j + 1} (déjà remplie)`);
        if (setValue(el, v)) report.filled.push(`Tableau ligne ${i + 1}, colonne ${j + 1}`); else report.missing.push(`Tableau ligne ${i + 1}, colonne ${j + 1} (option « ${v} » introuvable)`);
      });
    });
  }

  window.__annexeFill = function (data, overwrite) {
    const report = {filled: [], skipped: [], missing: []};
    const used = new Set();
    for (const [key, value] of Object.entries(data.fields)) {
      const k = norm(key);
      const el = controls().find((c) => !used.has(c) && labelsOf(c).some((l) => l.startsWith(k) && (l.length === k.length || !/[a-z0-9]/.test(l[k.length]))));
      if (!el) { report.missing.push(key); continue; }
      used.add(el);
      if (el.value && el.tagName !== 'SELECT' && !overwrite) { report.skipped.push(key + ' (déjà rempli)'); continue; }
      if (el.tagName === 'SELECT' && el.value && !overwrite) { report.skipped.push(key + ' (déjà choisi)'); continue; }
      if (setValue(el, value)) report.filled.push(key); else report.missing.push(key + ' (option introuvable)');
    }
    fillTable(data, overwrite, report);
    return report;
  };
})();
