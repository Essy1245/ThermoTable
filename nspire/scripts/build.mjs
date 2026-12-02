import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, '../src/data/tables/tableA4.ts');
const exports = {};
new Function('exports', ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText)(exports);
const table = exports.tableA4;
const keys = ['T', 'P', 'vf', 'vg', 'uf', 'ufg', 'ug', 'hf', 'hfg', 'hg', 'sf', 'sfg', 'sg'];
const quote = value => JSON.stringify(value);
const rows = table.rows.map((row, i) => {
  const cells = keys.map(key => {
    const value = row[key];
    if (!value || !Number.isFinite(value.v)) throw Error(`Invalid ${key} at row ${i}`);
    return `{v=${value.v},s=${quote(value.s)}}`;
  });
  return `  {id="r${i + 1}",cells={${cells.join(',')}}}`;
});
fs.mkdirSync(path.join(root, 'build'), { recursive: true });
const data = `-- Generated from src/data/tables/tableA4.ts. Do not edit.\nTabTabData={\n${rows.join(',\n')}\n}\n`;
fs.writeFileSync(path.join(root, 'build/data.lua'), data);
const combined = [
  '-- TabTab A-4 / TI-Nspire CX II CAS / Lua 5.1\nplatform.apiLevel="2.0"\n', data,
  fs.readFileSync(path.join(root, 'src/diagnostics.lua'), 'utf8'),
  'local startupOK,startupError=pcall(function()',
  ...['core.lua', 'app.lua'].map(name => fs.readFileSync(path.join(root, 'src', name), 'utf8')),
  'end)\nif not startupOK then failure="Startup: "..tostring(startupError); on.paint=diagnostic end',
  `for name,handler in pairs(on) do
    if type(handler)=="function" then
      local fn,event=handler,name
      on[name]=function(...)
        if event=="paint" and failure then return diagnostic(...) end
        local ok,value=pcall(fn,...)
        if not ok then
          report(event,value)
          if event=="paint" then diagnostic(...) end
        else return value end
      end
    end
  end`,
].join('\n');
const luaPath = path.join(root, 'build/TabTab_A4.lua');
const tnsPath = path.join(root, 'TabTab_A4.tns');
fs.writeFileSync(luaPath, combined);
const luna = process.env.LUNA || path.join(root, '.tools/Luna/luna');
const result = spawnSync(luna, [luaPath, tnsPath], { encoding: 'utf8' });
if (result.error) throw Error(`Set LUNA to the Luna executable: ${result.error.message}`);
if (result.status !== 0) throw Error(result.stderr || result.stdout);
console.log(`Built ${tnsPath}: ${fs.statSync(tnsPath).size} bytes, ${rows.length} rows, ${keys.length} columns.`);
