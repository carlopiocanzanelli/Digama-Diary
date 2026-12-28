// Controlli di sicurezza: node test-sicurezza.js   (dopo ogni modifica a index.html: node test-sicurezza.js scrivi)
const assert = require('assert'), fs = require('fs'), crypto = require('crypto'), file = __dirname + '/index.html';
let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
// Impronte degli script nella pagina: se non coincidono il browser blocca l'app intera.
const hashes = [...src.matchAll(/<script>([^]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`), want = `script-src ${hashes.join(' ')} blob:;`;
if (process.argv[2] === 'scrivi') { src = src.replace(/script-src [^;]*;/, want); fs.writeFileSync(file, src); }
assert.equal(hashes.length, 2); assert.ok(src.includes(want), 'Impronte non aggiornate: esegui «node test-sicurezza.js scrivi»');
assert.ok(!/\son(click|error|load|submit)=/.test(src.replace(/<script>[^]*?<\/script>/g, '')));
// Dati avvelenati
const { cleanEntries, cleanItems, okScript } = new Function('const COMP_TYPES = { plc: 1, other: 1 };' + /\/\* pulizia:inizio[^]*?\/\* pulizia:fine \*\//.exec(src)[0] + '; return { cleanEntries, cleanItems, okScript };')();
const now = Date.now(), x = '"><img src=x onerror=alert(1)>', one = e => cleanEntries([{ id: 'a', updated: 1, ...e }])[0];
assert.equal(cleanEntries([null, 1, 'x', [], { id: x, updated: 1 }, { id: 'a' }, { id: 'a', updated: '1' }, { id: 'a', updated: 1, kind: x }]).length, 0);
for (const k of ['client', 'machine', 'manual', 'comp', 'file']) assert.equal(one({ kind: 'cphoto', [k]: x })[k], '');
assert.deepEqual(one({ kind: 'mlink', machines: ['ok', x, 3] }).machines, ['ok']); assert.deepEqual(one({ kind: 'views', counts: { ok: 2, [x]: 1, b: x } }).counts, { ok: 2 });
assert.equal(one({ kind: 'comp', type: 'constructor' }).type, 'other'); assert.equal(one({ kind: 'comp', name: { a: 1 } }).name, ''); assert.equal(one({ kind: 'code' }).title, '');
assert.equal(one({ kind: 'mfile', group: x }).group, 'sch'); assert.equal(one({ kind: 'mfile', group: 'lay' }).group, 'lay'); assert.equal(one({ kind: 'part', group: x }).group, 'mec'); assert.equal(one({ kind: 'part', group: 'ele' }).group, 'ele'); assert.equal(one({ kind: 'part', name: { a: 1 } }).name, '');
assert.ok(one({ updated: 9e15 }).updated <= Date.now()); assert.match(one({ date: x, text: 'c' }).date, /^\d{4}-\d\d-\d\d$/); assert.throws(() => cleanEntries({}));
const good = { id: 'e-1', updated: now, date: '2026-12-10', text: '<b>&"', client: 'C1', machine: 'local-1', author: 'Carlo', place: '', hours: 2, deleted: true }; assert.deepEqual(cleanEntries([good])[0], good);
const it = cleanItems([{ id: x }, { id: 'f', name: 'a.pdf', mimeType: 'text/html;base64,x', parents: ['p', x], modifiedTime: 'boh', size: '7', day: x }]); assert.equal(it.length, 1);
assert.deepEqual([it[0].mimeType, it[0].parents, it[0].size, it[0].day], ['application/octet-stream', ['p'], 7, '']); assert.ok(!isNaN(new Date(it[0].modifiedTime)));
// Link di collegamento
assert.ok(okScript('https://script.google.com/macros/s/AKf_x-1/exec') && okScript('https://script.google.com/a/macros/digama.it/s/AKf/exec'));
for (const u of ['http://script.google.com/macros/s/a/exec', 'https://script.google.com.evil.it/macros/s/a/exec', 'https://evil.it/?https://script.google.com/macros/s/a/exec', 'https://script.google.com@evil.it/macros/s/a/exec', 'javascript:alert(1)', 'https://script.google.com/macros/s/a/exec?x']) assert.ok(!okScript(u), u);
console.log('Sicurezza: tutti i controlli sono passati.');
