// Prova le funzioni delle calcolatrici: node test-calcoli.js
const assert = require('assert'), src = require('fs').readFileSync(__dirname + '/index.html', 'utf8');
const code = /\/\* calcoli:inizio[^]*?\/\* calcoli:fine \*\//.exec(src)[0];
const { num, scale, readBits, ipNum, ipText, subnet, pulsesPerMm } = new Function(code + '; return { num, scale, readBits, ipNum, ipText, subnet, pulsesPerMm };')();
assert.equal(num('12,5'), 12.5); assert.ok(Number.isNaN(num(''))); assert.ok(Number.isNaN(num('1a')));
assert.equal(scale(12, 4, 20, 0, 100), 50); assert.equal(scale(13824, 0, 27648, 4, 20), 12); assert.ok(Number.isNaN(scale(1, 2, 2, 0, 1)));
let r = readBits('16#00FF'); assert.deepEqual([r.unsigned, r.signed, r.hex, r.bin, r.swapped, r.bits.length], [255, 255, '00FF', '0000 0000 1111 1111', 'FF00', 8]);
r = readBits('-1'); assert.deepEqual([r.size, r.unsigned, r.signed, r.hex], [16, 65535, -1, 'FFFF']);
r = readBits('32768'); assert.deepEqual([r.size, r.signed], [16, -32768]);
r = readBits('-32769'); assert.deepEqual([r.size, r.signed, r.hex], [32, -32769, 'FFFF7FFF']);
r = readBits('3F800000', 16); assert.equal(r.real, 1); assert.equal(r.size, 32);
r = readBits('FFFFFFFF', 16); assert.deepEqual([r.unsigned, r.signed], [4294967295, -1]);
assert.equal(readBits('1010', 2).unsigned, 10); assert.equal(readBits('102', 2), null); assert.equal(readBits('4294967296'), null); assert.equal(readBits(''), null);
const s = (ip, m) => { const x = subnet(ip, m); return x && [ipText(x.net), x.mask, ipText(x.first), ipText(x.end), ipText(x.last), x.hosts, x.bits]; };
assert.deepEqual(s('192.168.0.10', '255.255.255.0'), ['192.168.0.0', '255.255.255.0', '192.168.0.1', '192.168.0.254', '192.168.0.255', 254, 24]);
assert.deepEqual(s('10.1.2.200', '/26'), ['10.1.2.192', '255.255.255.192', '10.1.2.193', '10.1.2.254', '10.1.2.255', 62, 26]);
assert.deepEqual(s('200.0.0.1', '0').slice(0, 2), ['0.0.0.0', '0.0.0.0']); assert.equal(s('10.0.0.1', '32')[5], 1);
assert.equal(s('10.0.0.1', '255.0.255.0'), null); assert.equal(s('10.0.0.256', '24'), null); assert.equal(ipNum('1.2.3'), null);
assert.equal(pulsesPerMm(1024, 4, 1, 200), 20.48);
console.log('Calcolatrici: tutti i controlli sono passati.');

// QR ed Excel. Con «node test-calcoli.js cartella» scrive anche i file, per controllarli con un lettore vero.
const { qr, xlsx } = new Function(/\/\* qr:inizio[^]*?\/\* qr:fine \*\//.exec(src)[0] + '; return { qr, xlsx };')();
const side = n => qr('x'.repeat(n)).length;
assert.deepEqual([side(14), side(15), side(62), side(63), side(106), side(107), side(213)], [21, 25, 33, 37, 41, 45, 57]); assert.throws(() => qr('x'.repeat(214)));
const book = xlsx([['Nome', 'Matricola'], ['PLC <1> & "2"', '000123']]); assert.equal(String.fromCharCode(...book.slice(0, 2)), 'PK');
if (process.argv[2]) {
  const fs = require('fs'), out = process.argv[2] + '/';
  fs.writeFileSync(out + 'prova.xlsx', book);
  fs.writeFileSync(out + 'qr.json', JSON.stringify([1, 14, 40, 62, 84, 88, 106, 122, 152, 180, 213].map(n => { const t = ('https://carlopiocanzanelli.github.io/Digama-Diary/#/m/1AbC_dEf-GhI' + 'jK7'.repeat(70)).slice(0, n); return [t, qr(t).map(r => r.map(Number))]; })));
}
console.log('QR ed Excel: tutti i controlli sono passati.');
{ // ricerca dei ricambi
  const { partTerms, partHit } = new Function(/\/\* ricambi:inizio[^]*?\/\* ricambi:fine \*\//.exec(src)[0] + '; return { partTerms, partHit };')(), has = (t, q) => partHit(t, partTerms(q)[0]) >= 0;
  assert.deepEqual(partTerms('In quante e quali macchine ho inserito il cuscinetto 6205-2RS?'), ['cuscinetto', '6205-2rs']);
  for (const [t, q] of [['Cuscinetti a sfere', 'cuscinetto'], ['SKF 6205-2RS C3', '6205'], ['6ES7 512-1DK01-0AB0', '6es7512-1dk01-0ab0'], ['6ES75121DK010AB0', '6ES7 512'], ['Unità ventilazione', 'unita']]) assert.ok(has(t, q), t + ' / ' + q);
  for (const [t, q] of [['cod. 16205', '6205'], ['cod. 62051', '6205'], ['sottocuscinetto', 'cuscinetto'], ['a.b', 'a+b1']]) assert.ok(!has(t, q), t + ' / ' + q);
  console.log('Ricerca ricambi: tutti i controlli sono passati.');
}
