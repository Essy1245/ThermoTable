import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertPressToMPa,
  findBoundingPressureBlockGap,
  findBoundingRowGap,
  formatFullPrecision,
  formatWithColumnPrecision,
  getColumnValueRange,
  getPressureBlockRange,
  getProgressiveColumns,
  getSortedBlockOrder,
  isProgressiveTable,
  solveInterpolatedPressureBlock,
  solveInterpolatedRow,
} from '../src/interpolation.ts';
import tableA1 from '../src/data/tables/tableA1.ts';
import tableA4 from '../src/data/tables/tableA4.ts';
import tableA6 from '../src/data/tables/tableA6.ts';
import tableA7 from '../src/data/tables/tableA7.ts';
import tableA17 from '../src/data/tables/tableA17.ts';
import tableA18 from '../src/data/tables/tableA18.ts';

test('identifies progressive tables vs discrete property tables', () => {
  assert.equal(isProgressiveTable(tableA4), true);
  assert.equal(isProgressiveTable(tableA6), true);
  assert.equal(isProgressiveTable(tableA17), true);
  assert.equal(isProgressiveTable(tableA18), true);
  assert.equal(isProgressiveTable(tableA1), false);
});

test('solves Table A-4 saturated water forward from T and backwards from hf', () => {
  assert.equal(tableA4.type, 'saturated');
  const idx20 = tableA4.rows.findIndex((r) => r.T?.v === 20);
  assert.ok(idx20 >= 0);
  assert.equal(tableA4.rows[idx20 + 1].T?.v, 25);

  const forward = solveInterpolatedRow(
    tableA4,
    { id: 'test-1', afterIndex: idx20, dominatingColId: 'T', inputValue: '22.5' },
    'C',
    'kPa'
  );
  assert.equal(forward.isValidInput, true);
  assert.equal(forward.isExtrapolated, false);
  assert.ok(Math.abs((forward.weight ?? 0) - 0.5) < 1e-12);

  const expectedHf = (tableA4.rows[idx20].hf!.v + tableA4.rows[idx20 + 1].hf!.v) / 2;
  assert.ok(Math.abs(forward.cells.hf.value - expectedHf) < 1e-9);
  assert.equal(
    forward.cells.hf.display,
    formatWithColumnPrecision(expectedHf, tableA4.rows[idx20].hf!.s, tableA4.rows[idx20 + 1].hf!.s)
  );

  // Reverse solve given hf = 100 kJ/kg between T=20 (83.915) and T=25 (104.83)
  const reverse = solveInterpolatedRow(
    tableA4,
    { id: 'test-2', afterIndex: idx20, dominatingColId: 'hf', inputValue: '100' },
    'C',
    'kPa'
  );
  assert.equal(reverse.isValidInput, true);
  assert.equal(reverse.isExtrapolated, false);
  const w = (100 - tableA4.rows[idx20].hf!.v) / (tableA4.rows[idx20 + 1].hf!.v - tableA4.rows[idx20].hf!.v);
  assert.ok(Math.abs((reverse.weight ?? 0) - w) < 1e-12);
  assert.ok(Math.abs(reverse.cells.T.value - (20 + w * 5)) < 1e-9);
  assert.ok(reverse.cells.T.analyticSubstituted.includes('100'));
});

test('solves Table A-17 in both K and C with column vs full precision', () => {
  assert.equal(tableA17.type, 'ideal_gas_air');
  const idx298 = tableA17.rows.findIndex((r) => r.T.v === 298);
  assert.ok(idx298 >= 0);
  assert.equal(tableA17.rows[idx298 + 1].T.v, 300);

  const solvedK = solveInterpolatedRow(
    tableA17,
    { id: 'air-k', afterIndex: idx298, dominatingColId: 'T', inputValue: '299' },
    'K',
    'kPa'
  );
  assert.equal(solvedK.isValidInput, true);
  assert.ok(Math.abs((solvedK.weight ?? 0) - 0.5) < 1e-12);

  const expectedH = (tableA17.rows[idx298].h.v + tableA17.rows[idx298 + 1].h.v) / 2;
  assert.equal(solvedK.cells.h.display, expectedH.toFixed(2));
  assert.equal(solvedK.cells.h.fullPrecision, formatFullPrecision(expectedH, tableA17.rows[idx298].h.s, tableA17.rows[idx298 + 1].h.s));
  assert.ok(solvedK.cells.h.fullPrecision.length > solvedK.cells.h.display.length);

  // 299 K = 25.85 °C between 24.85 °C (298 K) and 26.85 °C (300 K)
  const solvedC = solveInterpolatedRow(
    tableA17,
    { id: 'air-c', afterIndex: idx298, dominatingColId: 'T', inputValue: '25.85' },
    'C',
    'kPa'
  );
  assert.equal(solvedC.isValidInput, true);
  assert.ok(Math.abs((solvedC.weight ?? 0) - 0.5) < 1e-10);
  assert.equal(solvedC.cells.h.display, solvedK.cells.h.display);
});

test('preserves thousands commas on Table A-18 and finds bounding row gaps', () => {
  assert.equal(tableA18.type, 'ideal_gas_molar');
  const idx220 = tableA18.rows.findIndex((r) => r.T.v === 220);
  assert.ok(idx220 >= 0);

  const gap = findBoundingRowGap(tableA18, 'T', 225, 'K', 'kPa');
  assert.equal(gap, idx220);

  const solved = solveInterpolatedRow(
    tableA18,
    { id: 'n2-225', afterIndex: gap, dominatingColId: 'T', inputValue: '225' },
    'K',
    'kPa'
  );
  assert.equal(solved.isValidInput, true);
  assert.ok(solved.cells.h_bar.display.includes(','));
  assert.equal(solved.cells.h_bar.display, '6,537');
  assert.equal(solved.cells.h_bar.fullPrecision, '6,537.00');

  // Extrapolation detection when input is outside surrounding pair
  const extrap = solveInterpolatedRow(
    tableA18,
    { id: 'n2-extrap', afterIndex: gap, dominatingColId: 'T', inputValue: '250' },
    'K',
    'kPa'
  );
  assert.equal(extrap.isValidInput, true);
  assert.equal(extrap.isExtrapolated, true);
});

test('lists progressive columns and supports superheated Sat. row interpolation', () => {
  assert.equal(tableA6.type, 'superheated');
  const cols = getProgressiveColumns(tableA6, 'C', 'MPa');
  assert.deepEqual(
    cols.map((c) => c.id),
    ['T', 'v', 'u', 'h', 's']
  );

  // Block with Sat. row at index 0 followed by first superheated temp
  const blockIdx = tableA6.blocks.findIndex((b) => b.rows[0]?.isSaturationState && b.Tsat.s !== 'N/A');
  assert.ok(blockIdx >= 0);
  const block = tableA6.blocks[blockIdx];
  const midT = (block.Tsat.v + block.rows[1].T!.v) / 2;
  const solved = solveInterpolatedRow(
    tableA6,
    { id: 'sup-1', blockIndex: blockIdx, afterIndex: 0, dominatingColId: 'T', inputValue: String(midT) },
    'C',
    'MPa'
  );
  assert.equal(solved.isValidInput, true);
  assert.ok(Math.abs((solved.weight ?? 0) - 0.5) < 1e-10);
});

test('returns -1 from findBoundingRowGap when value is outside column range', () => {
  const range = getColumnValueRange(tableA17, 'u', 'K', 'kPa');
  assert.ok(range !== null);
  assert.equal(range.min, tableA17.rows[0].u.v);
  assert.equal(range.max, tableA17.rows[tableA17.rows.length - 1].u.v);

  // Below table minimum (e.g., 5 vs 142.56) must NOT fall back to gap 0
  assert.equal(findBoundingRowGap(tableA17, 'u', 5, 'K', 'kPa'), -1);
  // Above table maximum must also return -1
  assert.equal(findBoundingRowGap(tableA17, 'u', range.max + 50, 'K', 'kPa'), -1);
  // Value inside [142.56, 149.69] returns gap 0
  assert.equal(findBoundingRowGap(tableA17, 'u', 145, 'K', 'kPa'), 0);
});

test('interpolates pressure blocks on Table A-6 and A-7 and supports 2D double interpolation', () => {
  assert.equal(tableA6.type, 'superheated');
  assert.equal(tableA7.type, 'compressed');

  assert.equal(convertPressToMPa(700, 'kPa'), 0.7);
  assert.equal(convertPressToMPa(7, 'bar'), 0.7);
  assert.equal(convertPressToMPa(0.7, 'MPa'), 0.7);

  const rangeMPa = getPressureBlockRange(tableA6, 'MPa');
  assert.ok(rangeMPa !== null);
  assert.equal(rangeMPa.min, 0.01);
  assert.equal(rangeMPa.max, 60);

  // Out-of-range and exact-match checks
  assert.deepEqual(findBoundingPressureBlockGap(tableA6, 0.005), { gapIndex: -1, exactMatchIndex: -1 });
  assert.deepEqual(findBoundingPressureBlockGap(tableA6, 75), { gapIndex: -1, exactMatchIndex: -1 });
  const exact600 = findBoundingPressureBlockGap(tableA6, 0.6);
  assert.equal(exact600.gapIndex, -1);
  assert.ok(exact600.exactMatchIndex >= 0);

  // Midpoint P = 0.70 MPa (700 kPa) between 0.60 and 0.80 MPa
  const match700 = findBoundingPressureBlockGap(tableA6, 0.7);
  assert.equal(match700.exactMatchIndex, -1);
  assert.ok(match700.gapIndex >= 0);
  const b1 = tableA6.blocks[match700.gapIndex];
  const b2 = tableA6.blocks[match700.gapIndex + 1];
  assert.equal(b1.P.v, 0.6);
  assert.equal(b2.P.v, 0.8);

  const solvedBlock = solveInterpolatedPressureBlock(
    tableA6,
    {
      id: 'p-700',
      pressureMPa: 0.7,
      inputValue: '700',
      inputUnit: 'kPa',
      afterBlockIndex: match700.gapIndex,
    },
    'kPa'
  );
  assert.ok(solvedBlock !== null);
  assert.ok(Math.abs(solvedBlock.weight - 0.5) < 1e-12);
  assert.equal(solvedBlock.pDisplayStr, '700');
  assert.ok(Math.abs(solvedBlock.block.Tsat.v - (b1.Tsat.v + b2.Tsat.v) / 2) < 1e-10);
  assert.equal(solvedBlock.block.rows[0].isSaturationState, true);

  // 2D double interpolation inside the interpolated pressure block at T = 225 C (between 200 and 250 C)
  const augmentedA6 = {
    ...tableA6,
    blocks: [...tableA6.blocks, solvedBlock.block],
  };
  const synthBlockIdx = tableA6.blocks.length;
  const order = getSortedBlockOrder(augmentedA6.blocks);
  assert.equal(order.indexOf(synthBlockIdx), order.indexOf(match700.gapIndex) + 1);

  const gapT225 = findBoundingRowGap(augmentedA6, 'T', 225, 'C', 'MPa', synthBlockIdx);
  assert.ok(gapT225 >= 0);
  const solved2D = solveInterpolatedRow(
    augmentedA6,
    {
      id: 'row-2d',
      blockIndex: synthBlockIdx,
      afterIndex: gapT225,
      dominatingColId: 'T',
      inputValue: '225',
    },
    'C',
    'MPa'
  );
  assert.equal(solved2D.isValidInput, true);
  assert.ok(Math.abs((solved2D.weight ?? 0) - 0.5) < 1e-12);

  const h1_200 = b1.rows.find((r) => r.T?.v === 200)!.h.v;
  const h1_250 = b1.rows.find((r) => r.T?.v === 250)!.h.v;
  const h2_200 = b2.rows.find((r) => r.T?.v === 200)!.h.v;
  const h2_250 = b2.rows.find((r) => r.T?.v === 250)!.h.v;
  const expectedBilinearH = (h1_200 + h1_250 + h2_200 + h2_250) / 4;
  assert.ok(Math.abs(solved2D.cells.h.value - expectedBilinearH) < 1e-9);

  // Supercritical pressure block (27.5 MPa between 25.0 and 30.0 MPa -> Tsat = N/A, no Sat. row)
  const matchSupercrit = findBoundingPressureBlockGap(tableA6, 27.5);
  assert.ok(matchSupercrit.gapIndex >= 0);
  const solvedSupercrit = solveInterpolatedPressureBlock(
    tableA6,
    {
      id: 'p-27.5',
      pressureMPa: 27.5,
      inputValue: '27.5',
      inputUnit: 'MPa',
      afterBlockIndex: matchSupercrit.gapIndex,
    },
    'MPa'
  );
  assert.ok(solvedSupercrit !== null);
  assert.equal(solvedSupercrit.block.Tsat.s, 'N/A');
  assert.equal(solvedSupercrit.block.rows[0].isSaturationState, false);

  // Compressed liquid Table A-7 (7.5 MPa between 5 and 10 MPa)
  const matchA7 = findBoundingPressureBlockGap(tableA7, 7.5);
  assert.equal(matchA7.gapIndex, 0);
  const solvedA7 = solveInterpolatedPressureBlock(
    tableA7,
    {
      id: 'a7-7.5',
      pressureMPa: 7.5,
      inputValue: '7.5',
      inputUnit: 'MPa',
      afterBlockIndex: matchA7.gapIndex,
    },
    'MPa'
  );
  assert.ok(solvedA7 !== null);
  assert.ok(Math.abs(solvedA7.weight - 0.5) < 1e-12);
});
