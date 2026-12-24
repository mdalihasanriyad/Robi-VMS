import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSheets } from '../backend/utils/excelParser.js';
import { buildPlan } from '../backend/services/excelImportService.js';
import { slotKeys } from '../backend/utils/slots.js';
test('Dhaka and Region tabs import separately and blanks stay blank', () => {
  const { records } = parseSheets([
    { name: 'Dhaka', rows: [['Department', 'Vehicle No', 'Driver Name', 'Ticket ID', '7:00 AM', '7:30 AM'], ['IT', '', '', '', 1, '']] },
    { name: 'Region', rows: [['Region Office', 'Reporting Office', 'Vehicle No', 'Comment'], ['Sylhet', '', 'T-2', 'ok']] },
  ], {}, '2026-12-24');
  const { items } = buildPlan(records, [], new Set());
  assert.deepEqual(items.map((i) => i.data.area), ['dhaka', 'region']);
  assert.equal(items[0].data.vehicle, '');
  assert.equal(items[0].data.driver, '');
  assert.equal(items[1].data.regionOffice, 'Sylhet');
  assert.equal(items[1].data.remarks, 'ok');
  assert.deepEqual(slotKeys('2026-12-24', items[0].data), []); // no number, nothing to block
});
