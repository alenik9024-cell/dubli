import { makeRecords, duplicateGroups } from '../src/core.js';
let records = [];
let source = 'Ожидание текущей сделки/клиента из CRM';
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function title(r) { return r.record.name || `Запись #${r.id || 'без ID'}`; }
function typeLabel(t) { return ({clients:'Клиент', deals:'Сделка', leads:'Лид'})[t] || t; }
function render() {
  const mode = $('#mode').value; const q = $('#query').value.toLocaleLowerCase('ru-RU');
  const groups = duplicateGroups(records, { mode }).filter((g) => !q || g.records.some((r) => JSON.stringify(r.record).toLocaleLowerCase('ru-RU').includes(q)));
  $('#status').textContent = `${source} · групп: ${groups.length}`;
  $('#groups').innerHTML = groups.length ? groups.map((g, i) => `<article class="group"><div class="group-head"><b>Группа ${i + 1}</b><span>${g.reasons.map((r) => `${esc(r.kind)}: ${esc(r.value)}`).join(' · ')}</span><button disabled title="В Open API v2 операция merge не опубликована">Объединить — недоступно</button></div><div class="records">${g.records.map((r) => `<div class="record"><span class="badge">${typeLabel(r.entity)}</span><strong>${esc(title(r))}</strong><code>#${esc(r.id)}</code></div>`).join('')}</div></article>`).join('') : `<div class="empty">${records.length ? 'Дубли по выбранному признаку не найдены.' : 'Откройте расширение из карточки сделки или меню CRM.'}</div>`;
}
function normalizeEntity(value, entity) {
  if (!value || typeof value !== 'object') return null;
  const record = value.data && typeof value.data === 'object' ? value.data : value;
  return { ...record, id: record.id || record.deal_id || record.client_id, _entity: entity };
}
function receiveContext(payload) {
  const deal = normalizeEntity(payload.deal, 'deals');
  const client = normalizeEntity(payload.client, 'clients');
  records = makeRecords({ deals: deal ? [deal] : [], clients: client ? [client] : [], leads: [] });
  source = `CRM SDK · сделка ${deal?.id || '—'} · клиент ${client?.id || '—'}`;
  render();
}
function readHashContext() {
  const match = location.hash.match(/context=([^&]+)/);
  if (!match) return;
  try {
    const json = decodeURIComponent(escape(atob(decodeURIComponent(match[1]))));
    const payload = JSON.parse(json);
    if (payload.sdk_error) { source = `Ошибка SDK: ${payload.sdk_error}`; $('#status').textContent = source; return; }
    receiveContext(payload);
  } catch (error) { source = `Ошибка контекста: ${error.message}`; $('#status').textContent = source; }
}
window.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'envycrm-duplicates:context') receiveContext(event.data.payload || {});
  if (event.data && event.data.type === 'envycrm-duplicates:context-error') {
    source = `Ошибка SDK: ${event.data.error || 'неизвестная ошибка'}`;
    $('#status').textContent = source;
  }
});
function requestContext() {
  source = 'Запрос текущей сделки/клиента…';
  $('#status').textContent = source;
  window.parent.postMessage({ type: 'envycrm-duplicates:ready', version: 1 }, '*');
  setTimeout(() => window.parent.postMessage({ type: 'envycrm-duplicates:ready', version: 1 }, '*'), 1200);
}
$('#scan').textContent = 'Обновить данные CRM';
$('#scan').onclick = async () => {
  requestContext();
  try {
    const r = await fetch('https://steep-water-1968.alenik9024.workers.dev/api/duplicates');
    if (!r.ok) throw new Error((await r.json()).error || `API HTTP ${r.status}`);
    const data = await r.json();
    records = makeRecords(data);
    source = `API proxy · клиентов ${data.clients?.length || 0} · сделок ${data.deals?.length || 0} · лидов ${data.leads?.length || 0}`;
    render();
  } catch (error) {
    source = `Ошибка API proxy: ${error.message}`;
    $('#status').textContent = source;
  }
};
$('#mode').onchange = render; $('#query').oninput = render; render();
readHashContext();
requestContext();
