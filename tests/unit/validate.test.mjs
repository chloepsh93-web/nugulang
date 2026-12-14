import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateCatalog, diffRows, ITEM_FIELDS } from '../../scripts/lib/validate.mjs';

test('실제 수집 데이터는 오류 없이 통과', () => {
  const doc = JSON.parse(readFileSync(new URL('../../web/data/catalog.json', import.meta.url)));
  const { errors } = validateCatalog(doc);
  assert.deepEqual(errors, []);
  assert.ok(doc.items.length >= 40);
});

test('잘못된 데이터는 걸러냄', () => {
  const { errors } = validateCatalog({ collected_at: '2026-12-14', venues: [{ id: 'v-a', name: 'A', type: 'zoo', region: '부산' }],
    items: [{ id: 'e-a', venue_id: 'v-x', title: '', category: '전시', start_date: '2026-12-10', end_date: '2026-12-01', poster_url: 'javascript:1' }] });
  assert.ok(errors.length >= 4, errors.join('\n'));
});

test('주간 비교: 추가·변경·그대로·빠짐', () => {
  const cur = [{ id: 'e-1', title: 'A', end_date: '2027-01-01' }, { id: 'e-2', title: 'B' }, { id: 'e-3', title: 'C' }];
  const inc = [{ id: 'e-1', title: 'A', end_date: '2027-02-01' }, { id: 'e-2', title: 'B' }, { id: 'e-4', title: 'D' }];
  const d = diffRows(cur, inc, ITEM_FIELDS);
  assert.deepEqual(d.added.map((x) => x.id), ['e-4']);
  assert.deepEqual(d.changed.map((x) => x.id), ['e-1']);
  assert.deepEqual(d.unchanged.map((x) => x.id), ['e-2']);
  assert.deepEqual(d.missing.map((x) => x.id), ['e-3']);
});
