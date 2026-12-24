const CONTACT_TYPES = new Set(['mobile_phone', 'work_phone', 'home_phone', 'phone', 'email', 'telegram', 'whatsapp', 'max']);

export function normalizeName(value) {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/[ё]/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

export function normalizeContact(value, type = '') {
  if (value == null || value === '') return '';
  const raw = String(value).normalize('NFKC').trim().toLocaleLowerCase('ru-RU');
  if (type === 'email' || raw.includes('@')) return raw;
  if (CONTACT_TYPES.has(type) || /^\+?[\d ()-]{5,}$/.test(raw)) {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 11 && digits[0] === '8') return `7${digits.slice(1)}`;
    return digits;
  }
  return raw;
}

function add(map, key, value) { if (value) { if (!(map[key] instanceof Set)) map[key] = new Set(map[key] || []); map[key].add(value); } }

export function collectKeys(record) {
  const out = { name: [], phone: [], email: [], messenger: [] };
  const names = [record.name];
  const contacts = [...(record.contacts || [])];
  for (const c of contacts) {
    names.push(c.name);
    for (const e of c.elements || []) {
      const value = normalizeContact(e.value, e.type);
      if (!value) continue;
      if (e.type === 'email' || value.includes('@')) add(out, 'email', value);
      else if (['telegram', 'whatsapp'].includes(e.type)) add(out, 'messenger', `${e.type}:${value}`);
      else if (e.type === 'max') { add(out, 'messenger', `max:${value}`); add(out, 'phone', value); }
      else add(out, 'phone', value);
    }
  }
  for (const n of names) add(out, 'name', normalizeName(n));
  for (const key of ['phone', 'email']) {
    const value = normalizeContact(record[key], key);
    if (value) add(out, key, value);
  }
  for (const key of ['telegram', 'whatsapp', 'max']) {
    const value = normalizeContact(record[key], key);
    if (value) add(out, 'messenger', `${key}:${value}`);
  }
  for (const field of record.fields || []) {
    const value = normalizeContact(field.value, field.type || '');
    if (!value) continue;
    if (value.includes('@')) add(out, 'email', value);
    else if (/^\d{7,}$/.test(value)) add(out, 'phone', value);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
}

export function makeRecords(data) {
  return ['clients', 'leads', 'deals'].flatMap((entity) => (data[entity] || []).map((record) => ({ entity, id: record.id, record, keys: collectKeys(record) })));
}

export function duplicateGroups(records, options = {}) {
  const modes = options.mode === 'name' ? ['name'] : options.mode === 'contacts' ? ['phone', 'email', 'messenger'] : ['name', 'phone', 'email', 'messenger'];
  const buckets = new Map();
  for (const item of records) for (const kind of modes) for (const value of item.keys[kind] || []) {
    const key = `${kind}:${value}`;
    const bucket = buckets.get(key) || { kind, value, items: [] };
    if (!bucket.items.includes(item)) bucket.items.push(item);
    buckets.set(key, bucket);
  }
  const groups = new Map();
  for (const bucket of buckets.values()) if (bucket.items.length > 1) {
    const ids = bucket.items.map((x) => `${x.entity}:${x.id}`).sort().join('|');
    const group = groups.get(ids) || { records: bucket.items, reasons: [] };
    group.reasons.push({ kind: bucket.kind, value: bucket.value });
    groups.set(ids, group);
  }
  return [...groups.values()];
}
