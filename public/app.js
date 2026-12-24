import { makeRecords, duplicateGroups } from '../src/core.js';
let records = [];
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function title(r) { return r.record.name || `Запись #${r.id}`; }
function typeLabel(t) { return ({clients:'Клиент', deals:'Сделка', leads:'Лид'})[t] || t; }
function render() {
  const mode = $('#mode').value; const q = $('#query').value.toLocaleLowerCase('ru-RU');
  const groups = duplicateGroups(records, { mode }).filter((g) => !q || g.records.some((r) => JSON.stringify(r.record).toLocaleLowerCase('ru-RU').includes(q)));
  $('#status').textContent = `Найдено групп: ${groups.length}`;
  $('#groups').innerHTML = groups.length ? groups.map((g, i) => `<article class="group"><div class="group-head"><b>Группа ${i + 1}</b><span>${g.reasons.map((r) => `${esc(r.kind)}: ${esc(r.value)}`).join(' · ')}</span><button disabled title="В Open API v2 операция merge не опубликована">Объединить — недоступно</button></div><div class="records">${g.records.map((r) => `<div class="record"><span class="badge">${typeLabel(r.entity)}</span><strong>${esc(title(r))}</strong><code>#${esc(r.id)}</code><a href="#" data-entity="${esc(r.entity)}" data-id="${esc(r.id)}">Открыть в CRM</a></div>`).join('')}</div></article>`).join('') : '<div class="empty">Дубли по выбранному признаку не найдены.</div>';
}
$('#scan').onclick = async () => { $('#status').textContent = 'Загрузка данных…'; $('#scan').disabled = true; try { const r = await fetch('/api/duplicates'); if (!r.ok) throw new Error((await r.json()).error || r.statusText); records = makeRecords(await r.json()); render(); } catch (e) { $('#status').textContent = e.message; $('#groups').innerHTML = `<div class="empty error">${esc(e.message)}</div>`; } finally { $('#scan').disabled = false; } };
$('#mode').onchange = render; $('#query').oninput = render;
