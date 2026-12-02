// Compare the Lua port against the web application's actual interpolation solver.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function('exports', 'require', js)(exports, name => load(path.resolve(path.dirname(file), name)));
  return exports;
}
const { tableA4: table } = load('src/data/tables/tableA4.ts');
const { solveInterpolatedRow, findBoundingRowGap } = load('src/interpolation.ts');
const { formatPressure } = load('src/data/pressureUnits.ts');
const keys = ['T','P','vf','vg','uf','ufg','ug','hf','hfg','hg','sf','sfg','sg'];
const lua = process.env.LUA || path.resolve('nspire/.tools/deps/root/usr/bin/lua5.1');
const cases = [];
for (const temp of ['C', 'K']) for (const press of ['kPa', 'MPa', 'bar']) {
  for (let gap = 0; gap < table.rows.length-1; gap++) {
    for (let col = 0; col < keys.length; col++) {
      const key = keys[col];
      const native = (table.rows[gap][key].v + table.rows[gap+1][key].v) / 2;
      const value = col === 0 && temp === 'K' ? native + 273.15
        : col === 1 ? native / ({kPa:1, MPa:1000, bar:100}[press]) : native;
      const input = String(value);
      const afterIndex = findBoundingRowGap(table, key, value, temp, press);
      if (afterIndex < 0 || table.rows.some(row => Math.abs(row[key].v-native) <= 1e-12*Math.max(1,Math.abs(native)))) continue;
      cases.push({ col, input, temp, press, afterIndex });
    }
  }
}
const script = [
  'dofile("nspire/tests/runtime.lua")', 'dofile("nspire/build/TabTab_A4.lua")',
  'function compare(i,col,input,temp,press) local r=assert(TabTabCore.solve(col,input,temp,press)); local v={i}; for c=1,13 do v[#v+1]=string.format("%.17g",TabTabCore.displayNumber(c,r.cells[c].v,temp,press)) end; print(table.concat(v,"\\t")) end',
  'function source(i,temp,press) local v={"source",i,temp,press}; for c=1,13 do v[#v+1]=TabTabCore.display(TabTabData[i],c,temp,press) end; print(table.concat(v,"\\t")) end',
  ...cases.map(({col,input,temp,press}, i) => `compare(${i+1},${col+1},${JSON.stringify(input)},"${temp}","${press}")`),
  ...table.rows.flatMap((row, i) => ['C','K'].flatMap(temp => ['kPa','MPa','bar'].map(press =>
    `source(${i+1},"${temp}","${press}")`))),
].join('\n');
const scriptPath = 'nspire/build/parity.lua'; fs.writeFileSync(scriptPath,script);
const run = spawnSync(lua,[scriptPath],{encoding:'utf8',maxBuffer:16*1024*1024});
assert.equal(run.status,0,run.stderr);
let numeric=0,formatted=0;
for (const line of run.stdout.trim().split('\n')) {
  const fields=line.split('\t');
  if (fields[0] === 'source') {
    const [,index,temp,press,...actual] = fields;
    const row = table.rows[Number(index)-1];
    keys.forEach((key,c) => {
      const expected = c===0 && temp==='K' ? (row[key].v+273.15).toFixed(2)
        : c===1 ? formatPressure(row[key],'kPa',press) : row[key].s;
      assert.equal(actual[c],expected,`${index}/${key}/${temp}/${press}`); formatted++;
    });
  } else {
    const {col,input,temp,press,afterIndex}=cases[Number(fields[0])-1];
    const solved=solveInterpolatedRow(table,{id:'parity',afterIndex,dominatingColId:keys[col],inputValue:input},temp,press);
    assert(solved.isValidInput);
    keys.forEach((key,c) => {
      const a=Number(fields[c+1]), b=solved.cells[key].value;
      assert(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),`${fields[0]}/${key}: ${a} vs ${b}`); numeric++;
    });
  }
}
console.log(`PASS: ${numeric} Lua/web numeric comparisons; ${formatted} exact source-format comparisons across all six unit combinations.`);
