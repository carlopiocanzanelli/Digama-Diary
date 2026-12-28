// Uso: node apps-script/test.js
// Esegue apps-script/Code.gs con un finto Google Drive e controlla le azioni principali.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
let n = 0;
const store = new Map(), sessions = new Map();
const iter = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
function node(name, parent, folder, extra = {}) {
  const x = { id: 'id' + ++n, name, parent, folder, trashed: false, created: new Date(), description: '', bytes: Buffer.alloc(0), ...extra };
  Object.assign(x, {
    getId: () => x.id, getName: () => x.name, setName: v => (x.name = v), isTrashed: () => x.trashed, setTrashed: v => (x.trashed = v),
    getParents: () => iter(x.parent ? [store.get(x.parent)] : []), getDateCreated: () => x.created, getMimeType: () => x.mime,
    getDescription: () => x.description, getSize: () => x.bytes.length,
    getFolders: () => iter([...store.values()].filter(c => c.parent === x.id && c.folder)),
    getFiles: () => iter([...store.values()].filter(c => c.parent === x.id && !c.folder)),
    getFilesByName: nm => iter([...store.values()].filter(c => c.parent === x.id && !c.folder && c.name === nm)),
    createFolder: nm => node(nm, x.id, true),
    createFile: (nm, text, mime) => node(nm, x.id, false, { bytes: Buffer.from(text), mime }),
    getBlob: () => ({ getDataAsString: () => x.bytes.toString() }),
    setContent: t => (x.bytes = Buffer.from(t)), moveTo: f => (x.parent = f.id), getOwner: () => ({ getName: () => 'Carlo Test' }),
  });
  store.set(x.id, x);
  return x;
}
const response = (code, body = '', headers = {}) => ({
  getResponseCode: () => code, getHeaders: () => headers, getContentText: () => String(body), getContent: () => body,
});
// Finto Drive API per caricamenti a pezzi (resumable) e download con Range
let slowList = false, pageMax = 1000;
const UrlFetchApp = {
  // Elenco veloce: q = ('a' in parents or 'b' in parents) and trashed = false
  fetchAll: list => list.map(o => {
    assert.ok(o.url.length < 2048, 'indirizzo troppo lungo'); assert.match(o.headers.Authorization, /^Bearer /);
    if (slowList) return response(403, '{}');
    const u = new URL(o.url).searchParams, ids = [...u.get('q').matchAll(/'([^']+)' in parents/g)].map(x => x[1]), from = +(u.get('pageToken') || 0);
    const all = [...store.values()].filter(c => ids.includes(c.parent) && !c.trashed), files = all.slice(from, from + pageMax);
    return response(200, JSON.stringify({ files: files.map(c => ({ id: c.id, name: c.name, mimeType: c.folder ? 'application/vnd.google-apps.folder' : c.mime, parents: [c.parent], createdTime: c.created.toISOString(), description: c.description || undefined, ...(!c.folder && { size: String(c.bytes.length) }) })), ...(from + pageMax < all.length && { nextPageToken: String(from + pageMax) }) }));
  }),
  fetch(url, o) {
    assert.match(o.headers.Authorization, /^Bearer /);
    if (url.includes('/chat/completions')) { // finto servizio IA
      lastAi = { url, auth: o.headers.Authorization, body: JSON.parse(o.payload) };
      if (o.headers.Authorization === 'Bearer sbagliata') return response(401, JSON.stringify({ error: { message: 'Invalid API key' } }));
      return response(200, JSON.stringify({ choices: [{ message: { content: '<think>ragiono</think>Risposta: ' + lastAi.body.messages.at(-1).content } }] }));
    }
    if (o.method === 'post') {
      const meta = JSON.parse(o.payload), id = 'S' + ++n;
      sessions.set(id, { meta, mime: o.headers['X-Upload-Content-Type'], total: +o.headers['X-Upload-Content-Length'], parts: [] });
      return response(200, '', { Location: url + '&upload_id=' + id });
    }
    if (o.method === 'put') {
      const s = sessions.get(url.split('upload_id=')[1]);
      const m = /bytes (?:(\d+)-(\d+)|\*)\/(\d+)/.exec(o.headers['Content-Range']);
      if (m[1]) { assert.equal(+m[1], Buffer.concat(s.parts).length); s.parts.push(Buffer.from(o.payload)); }
      if (Buffer.concat(s.parts).length < s.total) return response(308);
      const f = node(s.meta.name, s.meta.parents[0], false, { bytes: Buffer.concat(s.parts), mime: s.mime, description: s.meta.description });
      return response(200, JSON.stringify({ id: f.id }));
    }
    const f = store.get(/files\/([^?]+)/.exec(url)[1]), [, a, b] = /bytes=(\d+)-(\d+)/.exec(o.headers.Range);
    return response(206, f.bytes.subarray(+a, +b + 1));
  },
};
const myDrive = node('Il mio Drive', null, true);
const props = new Map(), cache = new Map(), crypto = require('crypto');
const ctx = {
  UrlFetchApp, ScriptApp: { getOAuthToken: () => 'token' },
  DriveApp: {
    getFolderById: id => { const x = store.get(id); if (!x || !x.folder) throw new Error('no'); return x; },
    getFileById: id => { const x = store.get(id); if (!x || x.folder) throw new Error('no'); return x; },
    getFoldersByName: nm => iter([...store.values()].filter(c => c.folder && c.name === nm)),
    createFolder: nm => myDrive.createFolder(nm), getRootFolder: () => myDrive,
  },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v), getKeys: () => [...props.keys()], deleteProperty: k => props.delete(k) }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => t }) },
  Utilities: { getUuid: () => props.has('ROOT') ? crypto.randomUUID() : props.has('KEY') ? 'chiave-123' : 'per-tutti', DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, x, c) => [...crypto.createHash(a).update(x, c).digest()], base64EncodeWebSafe: b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), base64Decode: s => [...Buffer.from(s, 'base64')], base64Encode: b => Buffer.from(b).toString('base64') },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'x@y' }) },
  console, Logger: { log: m => console.log('  log:', m) },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2] || __dirname + '/Code.gs', 'utf8') + '\nthis.setup = setup; this.doPost = doPost; this.CHUNK = CHUNK; this.esciTutti = esciTutti;', ctx);
let TOK;
const post = (action, data = {}, key = TOK) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ ...data, action, key }) } }));
const ok = (action, data) => { const r = post(action, data); assert.ok(!r.error, action + ': ' + r.error); return r.result; };

// Carica e riscarica un file a pezzi, come fa l'app
function upload(bytes, name, parent, day) {
  const session = ok('uploadStart', { name, parent, mimeType: 'video/mp4', size: bytes.length, day });
  for (let start = 0; ; start += ctx.CHUNK) {
    const meta = ok('uploadChunk', { session, start, total: bytes.length, data: bytes.subarray(start, start + ctx.CHUNK).toString('base64') });
    if (meta) return meta;
  }
}
function download(id) {
  const parts = []; let start = 0, size;
  do { const r = ok('download', { id, start }); parts.push(Buffer.from(r.data, 'base64')); size = r.size; start += ctx.CHUNK; } while (start < size);
  return Buffer.concat(parts);
}

ctx.setup();
// utenti: iscrizione, accesso, blocco dopo 5 errori, inviti, recupero
const P = x => crypto.createHash('sha256').update(x).digest('hex'), who = (nome, cognome, password, codice) => ({ username: (nome.trim() + '.' + cognome).replace(/[^\w.]/g, ''), nome, cognome, password: P(password), codice });
for (const k of ['chiave-123', undefined, 'x.' + 'a'.repeat(64)]) assert.match(post('hello', {}, k).error, /Accesso scaduto/); // la vecchia chiave comune non basta più
assert.match(post('iscriviti', who('Carlo', 'Rossi', 'uno', 'boh')).error, /invito/); assert.match(post('iscriviti', who('Carlo', '<b>', 'uno', 'chiave-123')).error, /lettere/);
assert.match(post('iscriviti', who('Carlo', 'Rossi', 'uno', 'chiave-123')).error, /invito/); // KEY_AMM vale solo con la casellina, KEY solo senza
const boss = (...a) => ({ ...who(...a), admin: true }); assert.equal(post('admin').result, true); assert.match(post('iscriviti', boss('Carlo', 'Rossi', 'uno', 'per-tutti')).error, /non corretta/);
assert.match(post('iscriviti', { ...boss('Carlo', 'Rossi', 'uno', 'chiave-123'), password: 'in chiaro' }).error, /non valida/);
assert.ok(props.has('KEY_AMM')); const first = ok('iscriviti', boss(' Carlo ', 'Rossi', 'uno', 'chiave-123')); assert.equal(first.nome, 'Carlo Rossi'); assert.equal(first.admin, true); TOK = first.token;
// usata una volta, non esiste più
assert.ok(!props.has('KEY_AMM')); assert.equal(props.get('KEY'), 'per-tutti'); assert.equal(post('admin', {}, '').result, false); assert.match(post('iscriviti', boss('Altro', 'Capo', 'x', 'chiave-123'), '').error, /già usata/); assert.match(post('iscriviti', boss('Altro', 'Capo', 'x', ''), '').error, /già usata/); props.delete('ERRORI_KEY_AMM');
for (const n of ['Uno', 'Due']) { const u = post('iscriviti', who(n, 'Normale', 'x', 'per-tutti'), '').result; assert.equal(u.admin, false); props.delete('U:' + n.toLowerCase() + '.normale'); } // KEY vale più volte
assert.match(post('iscriviti', who('carlo', 'ROSSI', 'due', ok('invita')), '').error, /già usato/);
assert.ok(![...props.values()].some(v => v.includes(P('uno')) || v.includes(TOK.split('.').at(-1))), 'solo impronte');
const inv = ok('invita'), luca = post('iscriviti', who('Luca', "D’Angelo", 'due', inv), '').result; assert.equal(luca.nome, "Luca D'Angelo");
assert.match(post('iscriviti', who('Terzo', 'Uomo', 'x', inv), '').error, /invito/);
assert.match(post('invita', {}, '').error, /scaduto/);
// un utente normale non gestisce gli altri
assert.equal(luca.admin, false); for (const a of ['invita', 'riabilita', 'codice-recupero', 'sospendi', 'elimina-utente']) assert.match(post(a, { username: 'carlo.rossi' }, luca.token).error, /riservata/);
assert.deepEqual(JSON.parse(JSON.stringify(post('utenti', {}, luca.token).result)), [{ nome: 'Carlo Rossi' }, { nome: "Luca D'Angelo" }]); assert.equal(ok('hello').admin, true); assert.equal(post('hello', {}, luca.token).result.admin, false);
for (const n of ['Luca', 'Nessuno']) for (let i = 1; i <= 6; i++) assert.match(post('accedi', who(n, "D'Angelo", 'no'), '').error, i < 5 ? /non corretti/ : /disabilitato/);
assert.match(post('accedi', who('Luca', "D'Angelo", 'due'), '').error, /disabilitato/); assert.ok(post('hello', {}, luca.token).result, 'chi è già dentro continua');
assert.deepEqual(JSON.parse(JSON.stringify(ok('utenti'))), [{ username: 'carlo.rossi', nome: 'Carlo Rossi', admin: true, sospeso: false, disabilitato: false }, { username: 'luca.dangelo', nome: "Luca D'Angelo", admin: false, sospeso: false, disabilitato: true }]);
ok('riabilita', { username: 'luca.dangelo' }); const l2 = post('accedi', who('LUCA', "d'angelo", 'due'), '').result; assert.ok(l2);
assert.match(post('recupera', who('Luca', "D'Angelo", 'tre', 'no'), '').error, /non valido/);
const rc = ok('codice-recupero', { username: 'luca.dangelo' }); assert.match(post('recupera', who('Carlo', 'Rossi', 'tre', rc), '').error, /non valido/); // vale solo per quell'utente
const l3 = post('recupera', who('Luca', "D'Angelo", 'tre', rc), '').result; assert.match(post('recupera', who('Luca', "D'Angelo", 'tre', rc), '').error, /non valido/); assert.match(post('hello', {}, l2.token).error, /scaduto/);
assert.match(post('cambia-password', { attuale: P('no'), password: P('q') }, l3.token).error, /attuale/);
const l4 = post('cambia-password', { attuale: P('tre'), password: P('q') }, l3.token).result; assert.match(post('hello', {}, l3.token).error, /scaduto/);
for (let i = 0; i < 25; i++) post('accedi', who('Luca', "D'Angelo", 'q'), ''); assert.equal(Object.keys(JSON.parse(props.get('U:luca.dangelo')).accessi).length, 20);
const l5 = post('accedi', who('Luca', "D'Angelo", 'q'), '').result; post('esci', {}, l5.token); assert.match(post('hello', {}, l5.token).error, /scaduto/);
const old = JSON.parse(props.get('U:carlo.rossi')); for (const k in old.accessi) old.accessi[k] -= 91 * 864e5; const keep = props.get('U:carlo.rossi'); props.set('U:carlo.rossi', JSON.stringify(old)); assert.match(post('hello').error, /scaduto/); props.set('U:carlo.rossi', keep);
// sospendere ed eliminare: esce subito, non rientra nemmeno con un codice; mai sé stessi
const eva = who('Eva', 'Verdi', 'e'), E = { username: 'eva.verdi' }, reg = () => post('iscriviti', who('Eva', 'Verdi', 'e', 'per-tutti'), '').result.token; let et = reg();
for (const a of ['sospendi', 'elimina-utente']) { assert.match(post(a, { username: 'carlo.rossi', si: true }).error, /il tuo utente/); assert.match(post(a, { username: 'nessuno', si: true }).error, /non trovato/); }
ok('sospendi', { ...E, si: true }); assert.match(post('hello', {}, et).error, /scaduto/); assert.match(post('accedi', eva, '').error, /sospeso/); assert.match(post('recupera', { ...eva, codice: ok('codice-recupero', E) }, '').error, /sospeso/); assert.match(post('iscriviti', who('Eva', 'Verdi', 'e', 'per-tutti'), '').error, /già usato/); assert.equal(ok('utenti').find(u => u.username === E.username).sospeso, true);
ok('sospendi', { ...E, si: false }); et = post('accedi', eva, '').result.token; assert.ok(post('hello', {}, et).result);
ok('elimina-utente', E); assert.match(post('hello', {}, et).error, /scaduto/); assert.match(post('accedi', eva, '').error, /non corretti/); const et2 = reg(); assert.match(post('hello', {}, et).error, /scaduto/, 'il vecchio accesso non torna valido'); ok('elimina-utente', E);
// username: maiuscole e spazi non contano, unico; nome e cognome possono essere uguali a quelli di un altro
for (const u of ['', 'ab', 'a b c', 'mario@x', 'perché', 'x'.repeat(31), null, { a: 1 }]) assert.match(post('iscriviti', { ...who('Uno', 'Due', 'x', 'per-tutti'), username: u }, '').error, /Username non valido/);
assert.equal(post('accedi', { username: ' Carlo.ROSSI ', password: P('uno') }, '').result.username, 'carlo.rossi'); assert.match(post('accedi', { username: 'rossi', password: P('uno') }, '').error, /non corretti/);
assert.match(post('iscriviti', { ...who('Altro', 'Uomo', 'x', 'per-tutti'), username: 'CARLO.rossi' }, '').error, /già usato/); assert.equal(post('iscriviti', { ...who('Carlo', 'Rossi', 'x', 'per-tutti'), username: 'carlo2' }, '').result.nome, 'Carlo Rossi'); props.delete('U:carlo2');
// password amministratore: 5 errori, poi bloccata per un'ora anche se giusta; gli inviti passano. Una KEY nuova promuove chi è già iscritto
const inv2 = ok('invita'); props.set('KEY_AMM', 'Pallet blu 47 volpe!'); props.delete('ERRORI_KEY');
for (let i = 0; i < 5; i++) assert.match(post('iscriviti', boss('Luca', "D'Angelo", 'x', 'prova' + i), '').error, /non corretta/);
assert.match(post('iscriviti', boss('Luca', "D'Angelo", 'x', 'Pallet blu 47 volpe!'), '').error, /riprova tra 60 minuti/); assert.ok(props.has('KEY_AMM'));
assert.ok(post('iscriviti', who('Terzo', 'Utente', 'x', 'per-tutti'), '').result, 'i due blocchi sono separati'); props.delete('U:terzo.utente');
for (let i = 0; i < 5; i++) post('iscriviti', who('Terzo', 'Utente', 'x', 'no' + i), ''); assert.match(post('iscriviti', who('Terzo', 'Utente', 'x', 'per-tutti'), '').error, /60 minuti/);
assert.ok(post('iscriviti', who('Con', 'Invito', 'x', inv2), '').result); props.delete('U:con.invito');
props.set('ERRORI_KEY_AMM', JSON.stringify({ n: 5, fine: Date.now() - 1 })); assert.equal(post('iscriviti', boss('Luca', "D'Angelo", 'x', 'Pallet blu 47 volpe!'), '').result.admin, true); assert.ok(!props.has('KEY_AMM')); assert.equal(ok('utenti').length, 2); ctx.setup(); assert.ok(!props.has('KEY_AMM'), 'setup non ne crea un\'altra');
ctx.esciTutti(); assert.match(post('hello').error, /scaduto/); TOK = post('accedi', who('Carlo', 'Rossi', 'uno'), '').result.token;
// eliminaUtenti: via tutti, anche quelli della versione vecchia; poi ci si iscrive di nuovo
props.set('U:vecchio utente', '{"nome":"Vecchio Utente","accessi":{}}'); assert.equal(ok('utenti').length, 2); ctx.eliminaUtenti(); assert.ok(![...props.keys()].some(k => k.startsWith('U:'))); assert.equal(props.get('KEY'), 'per-tutti'); assert.match(post('hello').error, /scaduto/);
props.set('KEY_AMM', 'nuova-password-amm'); TOK = post('iscriviti', boss('Carlo', 'Rossi', 'uno', 'nuova-password-amm'), '').result.token;
const { root, user } = ok('hello');
assert.equal(user, 'Carlo Test');
const c = ok('createFolder', { name: 'Bianchi', parent: root });
const m = ok('createFolder', { name: 'Cella', parent: c.id });

// video da 20 MB (3 pezzi), assegnato a un giorno
const video = Buffer.alloc(20 * 1024 * 1024, 7); video[123] = 42; video[video.length - 1] = 99;
const v = upload(video, 'collaudo.mp4', m.id, '2026-12-10');
assert.deepEqual(v.parents, [m.id]);
assert.equal(v.day, '2026-12-10');
assert.equal(v.size, video.length);
assert.ok(download(v.id).equals(video), 'il video riscaricato deve essere identico');
// file piccolo e file vuoto
const pdf = upload(Buffer.from('%PDF ciao'), 'a.pdf', m.id, '');
assert.equal(download(pdf.id).toString(), '%PDF ciao');
assert.equal(pdf.day, '');
assert.equal(download(upload(Buffer.alloc(0), 'vuoto.txt', m.id, '').id).length, 0);
assert.match(post('uploadChunk', { session: 'https://example.com/x', start: 0, total: 1, data: 'AA==' }).error, /non valida/);

// spostare un file in un'altra cartella, mai fuori da Digama Diary
const man = ok('createFolder', { name: 'Manuali', parent: root }), abb = ok('createFolder', { name: 'ABB', parent: man.id });
const manual = upload(Buffer.from('%PDF manuale'), 'IRC5.pdf', man.id, '');
ok('move', { id: manual.id, to: abb.id });
assert.equal(store.get(manual.id).parent, abb.id);
assert.match(post('move', { id: manual.id, to: myDrive.id }).error, /non trovato/);
store.get(manual.id).trashed = true;

// elenco veloce: identico a quello lento, anche con molte cartelle e più pagine; se Google lo rifiuta si usa quello lento
const byId = l => JSON.parse(JSON.stringify(l)).sort((a, b) => a.id < b.id ? -1 : 1), extra = [];
for (let i = 0; i < 40; i++) { const f = ok('createFolder', { name: 'Tanti ' + i, parent: c.id }); extra.push(f.id); node('doc' + i, f.id, false, { mime: 'text/plain', bytes: Buffer.from('x') }); }
store.get(extra[3]).trashed = true; // una cartella nel cestino nasconde anche ciò che contiene
const fast = byId(ok('list')); pageMax = 7; assert.deepEqual(byId(ok('list')), fast); slowList = true; assert.deepEqual(byId(ok('list')), fast); slowList = false; pageMax = 1000; assert.equal(fast.filter(x => /^doc/.test(x.name)).length, 39);
for (const id of extra) store.get(id).trashed = true;
// una richiesta sola: modifiche in coda, diario ed elenco; una modifica non valida non ferma le altre. File piccolo in una richiesta
const one = ok('upload', { name: 'uno.txt', parent: m.id, mimeType: 'text/plain', size: 4, day: '2026-12-11', data: Buffer.from('ciao').toString('base64') }); assert.equal(download(one.id).toString(), 'ciao'); assert.equal(one.day, '2026-12-11');
const sy = ok('sync', { entries: [{ id: 's1', text: 'x', updated: 1 }], ops: [{ type: 'rename', id: one.id, name: 'due.txt' }, { type: 'trash', id: 'boh' }, { type: 'esci' }, { type: 'trash', id: pdf.id }] });
assert.equal(sy.ops[0], ''); assert.match(sy.ops[1], /non trovato/); assert.match(sy.ops[2], /non valida/); assert.equal(sy.ops[3], ''); assert.equal(sy.root, root); assert.equal(sy.admin, true);
assert.equal(sy.items.find(x => x.id === one.id).name, 'due.txt'); assert.ok(!sy.items.some(x => x.id === pdf.id || x.name === 'diario.json')); assert.equal(sy.entries[0].id, 's1'); assert.match(post('sync', {}, '').error, /scaduto/);
for (const f of [...store.values()]) if (f.name === 'diario.json') f.trashed = true;
store.get(one.id).trashed = true; store.get(pdf.id).trashed = false; props.delete('BACKUP_DAY');
// diario: unione, vince la modifica più recente
ok('diary', { entries: [{ id: 'e1', text: 'vecchio', updated: 1 }] });
const merged = ok('diary', { entries: [{ id: 'e1', text: 'nuovo', updated: 2 }, { id: 'e2', text: 'altro', updated: 1 }] });
assert.deepEqual(merged.map(e => e.text), ['nuovo', 'altro']);
// elenco: niente diario.json, niente cestino
ok('rename', { id: c.id, folder: true, name: 'Bianchi Srl' });
assert.deepEqual(ok('list').map(x => x.name).sort(), ['ABB', 'Bianchi Srl', 'Cella', 'Manuali', 'a.pdf', 'collaudo.mp4', 'vuoto.txt']);
ok('trash', { id: pdf.id, folder: false });
assert.ok(!ok('list').some(x => x.name === 'a.pdf'));
// sicurezza: nulla fuori dalla cartella Digama Diary
const outside = myDrive.createFile('privato.txt', 'segreto', 'text/plain');
assert.match(post('download', { id: outside.id }).error, /non trovato/);
assert.match(post('trash', { id: outside.id, folder: false }).error, /non trovato/);
assert.match(post('createFolder', { name: 'x', parent: myDrive.id }).error, /non trovato/);
assert.match(post('uploadStart', { name: 'x', parent: myDrive.id, mimeType: 'text/plain', size: 1 }).error, /non trovato/);
// assistente IA: chiave solo nello script, errori chiari, servizio e modello cambiabili
let lastAi;
assert.equal(ok('hello').ai, false);
assert.match(post('ai', { messages: [{ role: 'user', content: 'ciao' }] }).error, /non configurato/);
props.set('AI_KEY', 'nvapi-segreta');
assert.equal(ok('hello').ai, true);
const ans = ok('ai', { messages: [{ role: 'system', content: 'sei utile' }, { role: 'user', content: 'ciao' }, { role: 'tool', content: 'x' }] });
assert.equal(ans.text, 'Risposta: ciao');
assert.equal(lastAi.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
assert.equal(lastAi.body.model, 'qwen/qwen4-35b-a3b');
assert.equal(lastAi.body.messages.length, 2);
assert.equal(lastAi.body.chat_template_kwargs.enable_thinking, false);
ok('ai', { model: 'z-ai/glm-5.3-flash', messages: [{ role: 'user', content: 'x' }] }); assert.equal(lastAi.body.model, 'z-ai/glm-5.3-flash');
ok('ai', { model: 'x y', messages: [{ role: 'user', content: 'x' }] }); assert.equal(lastAi.body.model, 'qwen/qwen4-35b-a3b');
assert.equal(lastAi.auth, 'Bearer nvapi-segreta');
props.set('AI_URL', 'https://openrouter.ai/api/v1/chat/completions'); props.set('AI_MODEL', 'altro/modello');
ok('ai', { messages: [{ role: 'user', content: 'x' }] });
assert.equal(lastAi.url, 'https://openrouter.ai/api/v1/chat/completions'); assert.equal(lastAi.body.model, 'altro/modello'); assert.ok(!lastAi.body.chat_template_kwargs);
assert.match(post('readImage', { data: 'QUJD' }).error, /serve Groq/);
props.set('AI_URL', 'https://api.groq.com/openai/v1/chat/completions'); post('readImage', { data: 'QUJD' });
assert.equal(lastAi.body.model, 'qwen/qwen3.8-27b'); assert.equal(lastAi.body.reasoning_effort, 'none'); assert.equal(lastAi.body.messages[0].content[1].image_url.url, 'data:image/jpeg;base64,QUJD');
props.set('AI_KEY', 'sbagliata');
assert.match(post('ai', { messages: [{ role: 'user', content: 'x' }] }).error, /Assistente \(401\): Invalid API key/);
assert.match(post('ai', { messages: [] }).error, /non valida/);
assert.match(post('readImage', { data: '"><x' }).error, /Immagine non valida/);
assert.match(post('ai', { messages: [{ role: 'user', content: 'x' }] }, 'chiave-errata').error, /Accesso scaduto/);
// attacchi: chiavi strane, elementi protetti, diario sostituito o avvelenato
for (const k of [null, '', 0, true, {}, ['chiave-123'], 'chiave-124', 'chiave-1234']) assert.match(post('hello', {}, k).error, /Accesso scaduto/);
for (const a of ['constructor', '__proto__', 'toString']) assert.match(post(a).error, /sconosciuta/);
const diaryFile = [...store.values()].find(x => x.name === 'diario.json');
assert.match(post('trash', { id: root, folder: true }).error, /protetto/); assert.match(post('rename', { id: root, folder: true, name: 'x' }).error, /protetto/);
assert.match(post('trash', { id: diaryFile.id, folder: false }).error, /protetto/); assert.match(post('move', { id: diaryFile.id, to: c.id }).error, /protetto/);
assert.match(post('uploadStart', { name: 'Diario.json', parent: root, mimeType: 'application/json', size: 1 }).error, /Nome/); assert.match(post('rename', { id: v.id, name: 'diario.json' }).error, /Nome/);
const bad = ok('diary', { entries: [{ id: '"><img src=x>', updated: 5 }, { id: 'senzadata' }, null, 'x', [], { id: 'e1', text: 'futuro', updated: 9e15 }] });
assert.deepEqual(bad.map(e => e.id), ['e1', 'e2']); assert.ok(bad[0].updated <= Date.now());
ok('diary', { entries: [{ id: 'e1', text: 'corretto', updated: Date.now() + 1000 }] }); assert.equal(ok('diary', { entries: [] })[0].text, 'corretto');
assert.match(post('diary', { entries: {} }).error, /non valido/); assert.match(post('diary', {}).error, /non valido/);
// backup: uno al giorno, massimo 30, fuori dalla portata dell'app
const dir = store.get(props.get('BACKUP_ROOT')), copies = () => [...store.values()].filter(x => x.parent === dir.id && !x.trashed);
assert.equal(copies().length, 1); assert.equal(JSON.parse(copies()[0].bytes)[0].text, 'vecchio');
assert.match(post('trash', { id: dir.id, folder: true }).error, /non trovato/); assert.match(post('trash', { id: copies()[0].id, folder: false }).error, /non trovato/);
for (let i = 10; i < 45; i++) dir.createFile(`diario-2020-01-${i}.json`, '[]'); props.set('BACKUP_DAY', ''); ok('diary', { entries: [{ id: 'e3', text: 'x', updated: 1 }] });
assert.equal(copies().length, 30); assert.ok(copies().some(x => !x.name.includes('2020')));
console.log('Tutti i controlli dello script Google sono passati.');
