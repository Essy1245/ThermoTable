import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSnippetCanvas } from '../src/snippet/renderSnippetCanvas.ts';
import type { SnippetRenderConfig } from '../src/snippet/renderSnippetCanvas.ts';

// Record drawing operations so these regressions exercise the shared renderer
// without depending on installed browser fonts or PNG rasterization.
async function recordRender(config: SnippetRenderConfig) {
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const labels: { text: string; y: number }[] = [];
  let start = [0, 0];
  let end = [0, 0];
  const ctx = {
    measureText: (text: string) => ({ width: text.length * 8 }),
    scale() {},
    fillRect() {},
    beginPath() {},
    moveTo(x: number, y: number) { start = [x, y]; },
    lineTo(x: number, y: number) { end = [x, y]; },
    stroke() { lines.push({ x1: start[0], y1: start[1], x2: end[0], y2: end[1] }); },
    fillText(text: string, _x: number, y: number) { labels.push({ text, y }); },
  };
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => ({
        getContext: () => ctx,
        toBlob: (callback: (blob: Blob) => void) => callback(new Blob()),
      }),
    },
  });
  try {
    const result = await renderSnippetCanvas(config);
    return {
      ...result,
      labels,
      rulesBetween: (top: number, bottom: number) => lines.filter(
        (line) => line.y1 === line.y2 && line.y1 > top && line.y1 < bottom
      ),
    };
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
}

const base: SnippetRenderConfig = {
  tableName: 'Table A-4',
  tableTitle: 'Saturated water — Temperature table',
  columns: [{ id: 'T', symbol: 'T', unit: '°C', label: 'Temperature' }],
  groups: [{ rows: [{ rowKey: '100', cells: { T: '100' } }] }],
  emphasizedCells: new Set(),
};

test('a single saturated block has one rule between banner and column labels', async () => {
  const result = await recordRender(base);
  const title = result.labels.find((label) => label.text === base.tableTitle)!;
  const header = result.labels.find((label) => label.text === 'T')!;
  assert.equal(result.rulesBetween(title.y, header.y).length, 1);
  const row = result.labels.find((label) => label.text === '100')!;
  assert.equal(result.rulesBetween(header.y, row.y).length, 1);
  assert.equal(result.hitboxes.length, 1);
});

for (const [tableName, tableTitle] of [
  ['Table A-6', 'Superheated water'],
  ['Table A-7', 'Compressed liquid water'],
]) {
  test(`${tableTitle} has one rule below each pressure heading`, async () => {
    const result = await recordRender({
      ...base, tableName, tableTitle,
      groups: ['P = 1 MPa', 'P = 2 MPa'].map((blockTitle, i) => ({
        blockTitle,
        rows: [{ rowKey: String(i), cells: { T: '100' } }],
      })),
    });
    for (const heading of result.labels.filter((label) => label.text.startsWith('P ='))) {
      const header = result.labels.find((label) => label.text === 'T' && label.y > heading.y)!;
      assert.equal(result.rulesBetween(heading.y, header.y).length, 1);
    }
    assert.equal(result.hitboxes.length, 2);
  });
}

test('a table note retains a rule before the column labels', async () => {
  const note = 'Reference state';
  const result = await recordRender({ ...base, note });
  const noteLabel = result.labels.find((label) => label.text === note)!;
  const header = result.labels.find((label) => label.text === 'T')!;
  assert.equal(result.rulesBetween(noteLabel.y, header.y).length, 1);
});

test('stacked untitled segments retain their column-header separator', async () => {
  const result = await recordRender({ ...base, groups: [base.groups[0], base.groups[0]] });
  const headers = result.labels.filter((label) => label.text === 'T');
  const firstRow = result.labels.find((label) => label.text === '100')!;
  assert.equal(headers.length, 2);
  assert.equal(result.rulesBetween(firstRow.y, headers[1].y).length, 1);
});
