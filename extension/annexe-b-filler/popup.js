const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c]));
const list = (cls, title, items) => (items.length ? `<div class="${cls}"><b>${title} (${items.length})</b><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : '');

$('go').onclick = async () => {
  $('res').textContent = 'Remplissage…';
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (!tab || !/^https:\/\/hacknheal-2026\.vercel\.app\//.test(tab.url || '')) throw new Error('Ouvrez la page de l’Annexe B sur hacknheal-2026.vercel.app, puis relancez.');
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['filler.js']});
    const [{result}] = await chrome.scripting.executeScript({target: {tabId: tab.id}, func: (d, o) => window.__annexeFill(d, o), args: [self.ANNEXE_DATA, $('ow').checked]});
    $('res').innerHTML = list('ok', 'Remplis', result.filled) + list('warn', 'Ignorés', result.skipped) + list('ko', 'Non trouvés : à copier à la main ci-dessous', result.missing);
  } catch (e) { $('res').innerHTML = `<div class="ko">${esc(e.message)}</div>`; }
};

const items = [...Object.entries(self.ANNEXE_DATA.fields), ...self.ANNEXE_DATA.functions.map((r, i) => [`Fonction ${i + 1} — ${r[0]}`, r.join('\n')])];
$('copy').innerHTML = items.map(([k], i) => `<div class="f"><span>${esc(k)}</span><button data-i="${i}">Copier</button></div>`).join('');
$('copy').onclick = async (e) => {
  const i = e.target.dataset?.i; if (i === undefined) return;
  await navigator.clipboard.writeText(items[i][1]); e.target.textContent = 'Copié ✓'; setTimeout(() => (e.target.textContent = 'Copier'), 1200);
};
