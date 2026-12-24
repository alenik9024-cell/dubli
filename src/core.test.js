import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeName, normalizeContact, collectKeys, duplicateGroups, makeRecords } from './core.js';

test('normalizes names without collapsing meaningful letters', () => {
  assert.equal(normalizeName('  Иван-Петров, ООО  '), 'иван петров ооо');
});

test('normalizes phones across CRM contact types', () => {
  assert.equal(normalizeContact('+7 (999) 123-45-67', 'mobile_phone'), '79991234567');
  assert.equal(normalizeContact('89991234567', 'max'), '79991234567');
});

test('collects cross-type contacts from client contacts and lead fields', () => {
  const records = makeRecords({
    clients: [{ id: 1, name: 'Иван', phone: null, contacts: [{ elements: [{ type: 'max', value: '+7 999 123-45-67' }] }] }],
    leads: [{ id: 2, name: 'Заявка', phone: '89991234567', email: 'x@example.com' }],
    deals: []
  });
  const keys = collectKeys(records[0].record);
  assert.deepEqual(keys.messenger, ['max:79991234567']);
  assert.deepEqual(collectKeys(records[1].record).phone, ['79991234567']);
});

test('groups only exact duplicate keys and reports why they match', () => {
  const records = makeRecords({
    clients: [
      { id: 1, name: 'Иван Петров', phone: '89991234567' },
      { id: 2, name: 'Иван Петров', email: 'a@example.com' },
      { id: 3, name: 'Пётр Иванов', phone: '87770000000' }
    ], leads: [], deals: []
  });
  const groups = duplicateGroups(records, { mode: 'all' });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].records.length, 2);
  assert.ok(groups[0].reasons.some((r) => r.kind === 'name'));
});
