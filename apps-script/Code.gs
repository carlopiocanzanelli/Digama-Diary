/**
 * Digama Diary – server su Google Apps Script.
 * Gira nel TUO account Google e lavora solo dentro la cartella "Digama Diary" del tuo Drive.
 * Installazione: vedi README.md, sezione "Collegare Google Drive".
 */
const ROOT_NAME = 'Digama Diary';
const DIARY_FILE = 'diario.json';
const FOLDER = 'application/vnd.google-apps.folder';
const API = 'https://www.googleapis.com';
const SESSION_PREFIX = API + '/upload/drive/v3/files?uploadType=resumable';
const CHUNK = 8 * 1024 * 1024; // i file viaggiano a pezzi da 8 MB: così passano anche i video grandi
const props = PropertiesService.getScriptProperties();
const auth = () => ({ Authorization: 'Bearer ' + ScriptApp.getOAuthToken() });

// Da eseguire UNA volta dall'editor: crea i due codici per iscriversi e chiede le autorizzazioni.
function setup() {
  if (!props.getProperty('KEY')) props.setProperty('KEY', Utilities.getUuid());
  if (!props.getProperty('KEY_AMM') && !userKeys().some(k => readUser(k).admin)) props.setProperty('KEY_AMM', Utilities.getUuid());
  rootFolder();
  Logger.log('KEY, codice per iscriversi come utente: ' + props.getProperty('KEY'));
  Logger.log('KEY_AMM, password amministratore (vale una volta sola): ' + (props.getProperty('KEY_AMM') || 'già usata'));
}

function doPost(e) {
  let res;
  rootMemo = null;
  try {
    const req = JSON.parse(e.postData.contents);
    const user = session(req.key), has = t => Object.prototype.hasOwnProperty.call(t, req.action), table = user ? ACTIONS : PUBLIC;
    if (!user && !has(PUBLIC)) throw new Error('Accesso scaduto: entra di nuovo con il tuo utente (se non te lo chiede, chiudi e riapri l\'app)');
    if (!has(table)) throw new Error('Azione sconosciuta: ' + String(req.action).slice(0, 50));
    res = { result: table[req.action](req, user) };
  } catch (err) {
    res = { error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

// Confronto che dura sempre uguale: dal tempo di risposta non si indovina la chiave un carattere alla volta.
// La chiave è un UUID casuale (122 bit): provarle tutte non è praticabile, quindi non serve un blocco (che un estraneo userebbe per chiudere fuori voi).
function sameKey(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- Utenti ----------
// Ogni utente è una proprietà dello script, «U:username». Contiene solo impronte della password e degli accessi: chi la legge non può entrare.
const DAY = 864e5, SESSION = 90 * DAY, INVITE = 7 * DAY, MAX_ERRORI = 5, MAX_DISPOSITIVI = 20;
// Da eseguire dall'editor per far uscire tutti gli utenti da tutti i dispositivi.
function esciTutti() {
  locked(() => userKeys().forEach(k => { const u = readUser(k); u.accessi = {}; saveUser(u); }));
  Logger.log('Tutti i dispositivi devono entrare di nuovo.');
}
// Da eseguire dall'editor per eliminare TUTTI gli utenti e gli inviti. Diario, foto e documenti restano. Per rientrare serve KEY_AMM.
function eliminaUtenti() {
  const n = locked(() => { const all = props.getKeys().filter(k => k.indexOf('U:') === 0); all.concat('INVITI', 'ERRORI_KEY', 'ERRORI_KEY_AMM', 'CODICE_ERRORI').forEach(k => props.deleteProperty(k)); return all.length; });
  Logger.log('Utenti eliminati: ' + n + (props.getProperty('KEY_AMM') ? '. KEY_AMM è pronta: iscriviti come amministratore.' : '. ATTENZIONE: manca KEY_AMM, aggiungila nelle Proprietà dello script.'));
}
const sha = s => Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
const code = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
const userKeys = () => props.getKeys().filter(k => /^U:[a-z0-9._-]+$/.test(k)).map(k => k.slice(2));
const readUser = k => JSON.parse(props.getProperty('U:' + k) || 'null'), saveUser = u => props.setProperty('U:' + u.username, JSON.stringify(u));
function locked(f) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return f(); } finally { lock.releaseLock(); }
}
function okUsername(x) {
  const u = String(x || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Username non valido: da 3 a 30 caratteri, solo lettere senza accenti, numeri, punto, trattino e _');
  return u;
}
function fullName(r) {
  const [n, c] = [r.nome, r.cognome].map(x => String(x || '').normalize('NFC').trim().replace(/\s+/g, ' ').replace(/’/g, "'"));
  for (const x of [n, c]) if (!/^\p{L}[\p{L}\p{M}' .-]{0,39}$/u.test(x)) throw new Error('Scrivi nome e cognome, solo con lettere');
  return n + ' ' + c;
}
// L'app non manda la password ma la sua impronta PBKDF2 (600.000 passaggi): qui basta un altro passaggio con un sale casuale.
function passHash(p, salt) {
  if (typeof p !== 'string' || !/^[0-9a-f]{64}$/.test(p)) throw new Error('Password non valida: aggiorna l\'app');
  return sha(salt + p);
}
const goodPass = (u, p) => sameKey(passHash(p, u.sale), u.hash);
function enter(u) { // salva l'utente con un nuovo dispositivo; oltre 20 esce quello non usato da più tempo
  if (u.sospeso) throw new Error('Account sospeso dall\'amministratore');
  const t = code(), now = Date.now();
  u.accessi = Object.fromEntries(Object.entries(u.accessi).filter(([, d]) => now - d < SESSION).sort((a, b) => b[1] - a[1]).slice(0, MAX_DISPOSITIVI - 1).concat([[sha(t), now]]));
  saveUser(u);
  return { token: u.username + '.' + t, username: u.username, nome: u.nome, admin: !!u.admin, ai: !!props.getProperty('AI_KEY') };
}
function setPass(u, p) { // chiude tutti gli altri accessi
  u.sale = code(); u.hash = passHash(p, u.sale); u.errori = 0; u.accessi = {};
  return enter(u);
}
function session(token) {
  const m = /^([a-z0-9._-]{3,30})\.(\w{64})$/.exec(typeof token === 'string' ? token : ''), u = m && readUser(m[1]), h = u && sha(m[2]), used = u && u.accessi[h];
  if (!used || Date.now() - used > SESSION) return null;
  if (Date.now() - used > DAY) locked(() => { const v = readUser(m[1]); if (v && v.accessi[h]) { v.accessi[h] = Date.now(); saveUser(v); } });
  return { k: m[1], h, admin: !!u.admin };
}
// Controlla un codice: KEY (iscrizione normale) o KEY_AMM (amministratore). Dopo 5 errori quel codice è bloccato per un'ora, anche se giusto.
// Per sbloccarlo subito: elimina la proprietà ERRORI_KEY o ERRORI_KEY_AMM.
function goodCode(name, c) {
  const now = Date.now(), key = props.getProperty(name), t = JSON.parse(props.getProperty('ERRORI_' + name) || '{}'), n = t.fine > now ? t.n : 0;
  if (n >= MAX_ERRORI) throw new Error('Troppi codici sbagliati: riprova tra ' + Math.ceil((t.fine - now) / 60e3) + ' minuti');
  const ok = !!key && sameKey(c, key);
  if (!ok || n) props.setProperty('ERRORI_' + name, JSON.stringify(ok ? {} : { n: n + 1, fine: now + 36e5 }));
  return ok;
}
function onlyAdmin(s) { if (!s.admin) throw new Error('Funzione riservata all\'amministratore'); }
// L'utente scelto dall'amministratore, mai sé stesso: così un amministratore resta sempre.
function other(r, s) {
  onlyAdmin(s);
  const k = String(r.username || ''), u = readUser(k);
  if (!u) throw new Error('Utente non trovato');
  if (k === s.k) throw new Error('Non puoi sospendere o eliminare il tuo utente');
  return u;
}
// Le uniche azioni possibili senza essere entrati.
const PUBLIC = {
  // Disabilitato = nessun nuovo accesso; i dispositivi già dentro continuano. Un username inesistente risponde allo stesso modo.
  accedi: r => {
    const k = okUsername(r.username), off = 'Utente disabilitato per troppe password sbagliate. Può riabilitarlo l\'amministratore da ⚙ → Utenti iscritti';
    passHash(r.password, '');
    return locked(() => {
      const u = readUser(k), cache = CacheService.getScriptCache(), c = 'n' + sha(k), n = u ? u.errori : +(cache.get(c) || 0);
      if (n >= MAX_ERRORI) throw new Error(off);
      if (u && goodPass(u, r.password)) { u.errori = 0; return enter(u); }
      if (u) { u.errori = n + 1; saveUser(u); } else cache.put(c, String(n + 1), 900);
      throw new Error(n + 1 >= MAX_ERRORI ? off : 'Username o password non corretti');
    });
  },
  // C'è una password amministratore ancora da usare?
  admin: () => !!props.getProperty('KEY_AMM'),
  // Come utente: con KEY oppure con un invito (vale una volta). Come amministratore: con KEY_AMM, che subito dopo viene cancellata.
  iscriviti: r => locked(() => {
    const nome = fullName(r), username = okUsername(r.username), cod = String(r.codice || '').trim(), old = readUser(username);
    if (r.admin === true) {
      if (!goodCode('KEY_AMM', cod)) throw new Error('Password amministratore non corretta o già usata');
      const res = setPass(Object.assign(old || { username, creato: Date.now() }, { nome, admin: true, sospeso: false }), r.password); // chi era già iscritto diventa amministratore
      props.deleteProperty('KEY_AMM');
      return res;
    }
    const inv = JSON.parse(props.getProperty('INVITI') || '{}');
    if (!(inv[sha(cod)] > Date.now()) && !goodCode('KEY', cod)) throw new Error('Codice d\'invito non valido o scaduto');
    if (old) throw new Error('Username già usato: scegline un altro');
    const res = setPass({ username, nome, creato: Date.now() }, r.password);
    delete inv[sha(cod)]; props.setProperty('INVITI', JSON.stringify(inv));
    return res;
  }),
  // Password dimenticata: serve il codice creato dall'amministratore per quell'utente (una volta, 7 giorni).
  recupera: r => locked(() => {
    const u = readUser(okUsername(r.username)), rec = u && u.recupero;
    if (!rec || rec.fine < Date.now() || !sameKey(sha(String(r.codice || '').trim()), rec.h)) throw new Error('Codice non valido o scaduto: chiedine uno nuovo all\'amministratore');
    delete u.recupero;
    return setPass(u, r.password);
  }),
};

// Nome valido per file e cartelle: diario.json è riservato, altrimenti un file caricato con quel nome potrebbe prenderne il posto.
function okName(n) {
  n = String(n || '').slice(0, 250).trim();
  if (!n || n.toLowerCase() === DIARY_FILE) throw new Error('Nome non valido');
  return n;
}
// Elemento modificabile: non la cartella principale né il diario.
function editable(id, folder) {
  const x = getItem(id, folder);
  if (x.getId() === rootFolder().getId() || (!folder && x.getName() === DIARY_FILE)) throw new Error('Elemento protetto');
  return x;
}

// Assistente IA: qualsiasi servizio con API in stile OpenAI (/chat/completions).
// Le impostazioni stanno nelle Proprietà dello script, mai nell'app: AI_KEY (obbligatoria), AI_URL e AI_MODEL (facoltative).
// Per cambiare servizio o modello basta cambiare AI_URL e AI_MODEL, senza toccare il codice.
const AI_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const AI_MODEL = 'qwen/qwen4-35b-a3b'; // modello rapido; per più qualità ma più lentezza: moonshotai/kimi-k3.1-pro
// Modello che legge le foto e le scansioni dei ricambi (AI_VISION nelle Proprietà per cambiarlo).
const AI_VISION = 'qwen/qwen3.8-27b';
const READ_PROMPT = "Trascrivi il testo utile a riconoscere il ricambio in questa immagine: codici, sigle, marca, modello, quantità, dati di targa. Poi aggiungi una riga che dice in italiano che pezzo è, con i nomi comuni. Copia i codici esattamente; se un carattere non si legge scrivi ?. Non inventare nulla. Se non c'è né testo né un pezzo riconoscibile scrivi solo: niente.";

function askAi(url, req) {
  const key = props.getProperty('AI_KEY');
  if (!key) throw new Error('Assistente non configurato: manca AI_KEY nelle Proprietà dello script');
  const res = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + key },
    payload: JSON.stringify(req),
  });
  let body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) { /* risposta non JSON */ }
  if (res.getResponseCode() >= 300) {
    const err = body.error, msg = (err && (err.message || err)) || body.detail || body.title || '';
    throw new Error('Assistente (' + res.getResponseCode() + '): ' + (String(msg).slice(0, 300) || 'servizio non raggiungibile'));
  }
  const text = body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
  if (!text) throw new Error('L\'assistente non ha dato risposta');
  return { text: String(text).replace(/<think>[\s\S]*?<\/think>/g, '').trim(), model: req.model };
}

const ACTIONS = {
  // I nomi li vedono tutti (firmano le attività), il resto solo l'amministratore.
  utenti: (r, s) => userKeys().map(readUser).map(u => s.admin ? { username: u.username, nome: u.nome, admin: !!u.admin, sospeso: !!u.sospeso, disabilitato: u.errori >= MAX_ERRORI } : { nome: u.nome }).sort((a, b) => a.nome.localeCompare(b.nome)),
  riabilita: (r, s) => locked(() => { onlyAdmin(s); const u = readUser(String(r.username || '')); if (u) { u.errori = 0; saveUser(u); } return true; }),
  // Sospeso: esce subito da tutti i dispositivi e non entra finché non viene riattivato. Eliminato: l'utente non esiste più, ciò che ha scritto resta.
  sospendi: (r, s) => locked(() => { const u = other(r, s); u.sospeso = r.si === true; if (u.sospeso) u.accessi = {}; saveUser(u); return true; }),
  'elimina-utente': (r, s) => locked(() => { props.deleteProperty('U:' + other(r, s).username); return true; }),
  'codice-recupero': (r, s) => locked(() => {
    onlyAdmin(s);
    const u = readUser(String(r.username || '')), c = code();
    if (!u) throw new Error('Utente non trovato');
    u.recupero = { h: sha(c), fine: Date.now() + INVITE }; saveUser(u);
    return c;
  }),
  invita: (r, s) => locked(() => {
    onlyAdmin(s);
    const c = code(), now = Date.now(), inv = Object.entries(JSON.parse(props.getProperty('INVITI') || '{}')).filter(([, end]) => end > now).slice(-49);
    props.setProperty('INVITI', JSON.stringify(Object.fromEntries(inv.concat([[sha(c), now + INVITE]]))));
    return c;
  }),
  'cambia-password': (r, s) => {
    const u = locked(() => {
      const u = readUser(s.k);
      if (!u) throw new Error('Accesso scaduto: entra di nuovo');
      if ((u.prove || 0) >= 10 && Date.now() - u.provato < 15 * 60e3) throw new Error('Troppi tentativi: riprova tra 15 minuti');
      if (goodPass(u, r.attuale)) { delete u.prove; return setPass(u, r.password); }
      u.prove = (Date.now() - (u.provato || 0) < 15 * 60e3 ? u.prove || 0 : 0) + 1; u.provato = Date.now(); saveUser(u);
    });
    if (!u) throw new Error('La password attuale non è corretta');
    return u;
  },
  esci: (r, s) => locked(() => { const u = readUser(s.k); delete u.accessi[s.h]; saveUser(u); return true; }),
  hello: (r, s) => ({ root: rootFolder().getId(), user: userName(), admin: s.admin, ai: !!props.getProperty('AI_KEY') }),
  ai: r => {
    const messages = (r.messages || []).filter(m => ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string');
    if (!messages.length || JSON.stringify(messages).length > 400000) throw new Error('Richiesta all\'assistente non valida o troppo lunga');
    // r.model: l'app può provare un altro modello per una singola richiesta.
    const model = (/^[\w.-]+\/[\w.:-]+$/.test(r.model || '') && r.model) || props.getProperty('AI_MODEL') || AI_MODEL, url = props.getProperty('AI_URL') || AI_URL;
    const req = { model, messages, max_tokens: 4000, temperature: 0.3 };
    // Su NVIDIA il modello risponde subito, senza la fase di ragionamento (è quella che rallenta).
    if (url.indexOf('nvidia.com') > -1) req.chat_template_kwargs = { thinking: false, enable_thinking: false };
    return askAi(url, req);
  },
  // Legge una foto (JPEG in base64) di un ricambio e restituisce il testo.
  readImage: r => {
    if (typeof r.data !== 'string' || r.data.length > 8e6 || !/^[A-Za-z0-9+/]+=*$/.test(r.data)) throw new Error('Immagine non valida');
    const url = props.getProperty('AI_URL') || AI_URL, vision = props.getProperty('AI_VISION');
    if (!vision && url.indexOf('groq.com') < 0) throw new Error('Lettura delle foto non configurata: serve Groq oppure AI_VISION nelle Proprietà dello script');
    const req = { model: vision || AI_VISION, max_tokens: 1200, temperature: 0, messages: [{ role: 'user', content: [{ type: 'text', text: READ_PROMPT }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + r.data } }] }] };
    if (!vision) req.reasoning_effort = 'none';
    return askAi(url, req);
  },
  // Tutto in una richiesta sola: applica le modifiche in coda (rinomina, sposta, elimina), unisce il diario e restituisce diario ed elenco dei file.
  sync: (r, s) => ({
    root: rootFolder().getId(), admin: s.admin, ai: !!props.getProperty('AI_KEY'),
    ops: (Array.isArray(r.ops) ? r.ops : []).map(o => { try { if (!['rename', 'trash', 'move'].includes(o.type)) throw new Error('Modifica non valida'); ACTIONS[o.type](o); return ''; } catch (e) { return String(e.message || e); } }),
    entries: ACTIONS.diary(r), items: ACTIONS.list(),
  }),
  // L'elenco veloce legge molte cartelle insieme. Se Google lo rifiuta si torna a quello lento, una cartella alla volta: mai un elenco a metà.
  list: () => {
    try { return listFast(rootFolder().getId()); } catch (e) { console.warn('Elenco veloce non riuscito: ' + e); }
    const out = []; walk(rootFolder(), out, true); return out;
  },
  createFolder: r => { const p = getItem(r.parent, true); return meta(p.createFolder(okName(r.name)), p.getId(), true); },
  // Caricamento a pezzi (upload "resumable" di Drive): uploadStart apre la sessione, uploadChunk invia ogni pezzo.
  uploadStart: r => {
    const p = getItem(r.parent, true), name = okName(r.name), mime = /^[\w.+-]+\/[\w.+-]+$/.test(r.mimeType || '') ? r.mimeType : 'application/octet-stream';
    const res = UrlFetchApp.fetch(SESSION_PREFIX, {
      method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
      headers: Object.assign(auth(), { 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(r.size) }),
      payload: JSON.stringify({ name: name, parents: [p.getId()], description: /^\d{4}-\d{2}-\d{2}$/.test(r.day || '') ? 'giorno:' + r.day : '' }),
    });
    if (res.getResponseCode() !== 200) throw new Error('Drive ha rifiutato il caricamento (' + res.getResponseCode() + ')');
    const h = res.getHeaders();
    return h.Location || h.location;
  },
  // File fino a 8 MB: una richiesta sola.
  upload: r => {
    const m = ACTIONS.uploadChunk({ session: ACTIONS.uploadStart(r), start: 0, total: r.size, data: r.data });
    if (!m) throw new Error('Caricamento non completato');
    return m;
  },
  uploadChunk: r => {
    if (String(r.session).indexOf(SESSION_PREFIX) !== 0) throw new Error('Sessione di caricamento non valida');
    const bytes = Utilities.base64Decode(r.data || '');
    const range = bytes.length ? 'bytes ' + r.start + '-' + (r.start + bytes.length - 1) + '/' + r.total : 'bytes */' + r.total;
    const res = UrlFetchApp.fetch(r.session, {
      method: 'put', contentType: 'application/octet-stream', payload: bytes, muteHttpExceptions: true,
      headers: Object.assign(auth(), { 'Content-Range': range }),
    });
    const code = res.getResponseCode();
    if (code === 308) return null; // pezzo ricevuto, ne servono altri
    if (code !== 200 && code !== 201) throw new Error('Caricamento interrotto (' + code + ')');
    const file = DriveApp.getFileById(JSON.parse(res.getContentText()).id);
    return meta(file, file.getParents().next().getId(), false);
  },
  download: r => {
    const f = getItem(r.id, false), size = f.getSize(), start = r.start || 0;
    if (!size) return { data: '', size: 0 };
    const res = UrlFetchApp.fetch(API + '/drive/v3/files/' + f.getId() + '?alt=media', {
      muteHttpExceptions: true, headers: Object.assign(auth(), { Range: 'bytes=' + start + '-' + (Math.min(size, start + CHUNK) - 1) }),
    });
    if (res.getResponseCode() >= 300) throw new Error('Download non riuscito (' + res.getResponseCode() + ')');
    return { data: Utilities.base64Encode(res.getContent()), size: size };
  },
  rename: r => { const n = okName(r.name); editable(r.id, r.folder).setName(n); return true; },
  trash: r => { editable(r.id, r.folder).setTrashed(true); return true; },
  // Sposta un file in un'altra cartella (sempre dentro Digama Diary).
  move: r => { editable(r.id, false).moveTo(getItem(r.to, true)); return true; },
  // Unisce il diario ricevuto con quello su Drive (vince la modifica più recente di ogni voce) e lo salva.
  diary: r => {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const root = rootFolder(), it = root.getFilesByName(DIARY_FILE);
      let file = null;
      while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) { file = f; break; } }
      const remote = file ? JSON.parse(file.getBlob().getDataAsString() || '[]') : [];
      const merged = merge(remote, clean(r.entries));
      const text = JSON.stringify(merged);
      if (!file) root.createFile(DIARY_FILE, text, 'application/json');
      else if (text !== JSON.stringify(remote)) { backup(JSON.stringify(remote)); file.setContent(text); }
      return merged;
    } finally {
      lock.releaseLock();
    }
  },
};

// Accetta solo voci ben formate. Una data nel futuro vincerebbe per sempre sulle modifiche vere: si riporta ad adesso.
function clean(list) {
  if (!Array.isArray(list) || list.length > 50000) throw new Error('Diario non valido');
  const now = Date.now();
  return list.filter(e => e && typeof e === 'object' && !Array.isArray(e) && typeof e.id === 'string' && /^[\w.:-]{1,100}$/.test(e.id) && isFinite(e.updated) && typeof e.updated === 'number' && JSON.stringify(e).length < 300000)
    .map(e => e.updated > now + 864e5 ? Object.assign({}, e, { updated: now }) : e);
}

// Una copia del diario al giorno, prima della prima modifica, in una cartella che l'app non può toccare: restano le ultime 30.
function backup(text) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    if (props.getProperty('BACKUP_DAY') === day) return;
    let dir = null;
    const id = props.getProperty('BACKUP_ROOT');
    if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) dir = f; } catch (e) {} }
    if (!dir) { dir = DriveApp.createFolder(ROOT_NAME + ' Backup'); props.setProperty('BACKUP_ROOT', dir.getId()); }
    dir.createFile('diario-' + day + '.json', text, 'application/json');
    props.setProperty('BACKUP_DAY', day);
    const old = [], it = dir.getFiles();
    while (it.hasNext()) { const f = it.next(); if (!f.isTrashed() && /^diario-\d{4}-\d{2}-\d{2}\.json$/.test(f.getName())) old.push(f); }
    old.sort((a, b) => (a.getName() < b.getName() ? 1 : -1)).slice(30).forEach(f => f.setTrashed(true));
  } catch (e) { console.warn('Backup non riuscito: ' + e); } // un backup mancato non deve fermare la sincronizzazione
}

function merge(a, b) {
  const m = new Map();
  for (const e of a.concat(b)) if (!m.has(e.id) || e.updated > m.get(e.id).updated) m.set(e.id, e);
  return Array.from(m.values());
}

function userName() {
  try { return DriveApp.getRootFolder().getOwner().getName(); } catch (e) { return Session.getEffectiveUser().getEmail(); }
}

let rootMemo = null; // cercata una volta sola per ogni richiesta
const rootFolder = () => rootMemo = rootMemo || findRoot();
function findRoot() {
  const id = props.getProperty('ROOT');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const it = DriveApp.getFoldersByName(ROOT_NAME);
  let f = null;
  while (it.hasNext()) { const c = it.next(); if (!c.isTrashed()) { f = c; break; } }
  f = f || DriveApp.createFolder(ROOT_NAME);
  props.setProperty('ROOT', f.getId());
  return f;
}

// "day": il giorno a cui il file appartiene, se scelto nell'app (salvato nella descrizione del file su Drive).
const meta = (x, parent, folder) => {
  const day = folder ? null : /^giorno:(\d{4}-\d{2}-\d{2})$/.exec(x.getDescription() || '');
  return {
    id: x.getId(), name: x.getName(), mimeType: folder ? FOLDER : x.getMimeType(), parents: [parent],
    modifiedTime: x.getDateCreated().toISOString(), size: folder ? 0 : x.getSize(), day: day ? day[1] : '',
  };
};

// Un livello di cartelle alla volta, 15 cartelle per richiesta (gli indirizzi non possono superare 2 KB), richieste in parallelo.
function listFast(root) {
  const out = [], seen = new Set();
  for (let level = [root]; level.length;) {
    const next = [];
    let reqs = [];
    for (let i = 0; i < level.length; i += 15) reqs.push({ q: '(' + level.slice(i, i + 15).map(id => "'" + id + "' in parents").join(' or ') + ') and trashed = false', page: '' });
    while (reqs.length) {
      const more = [];
      UrlFetchApp.fetchAll(reqs.map(x => ({
        url: API + '/drive/v3/files?pageSize=1000&orderBy=name&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType,parents,createdTime,size,description)') + '&q=' + encodeURIComponent(x.q) + (x.page ? '&pageToken=' + encodeURIComponent(x.page) : ''),
        headers: auth(), muteHttpExceptions: true,
      }))).forEach((res, i) => {
        if (res.getResponseCode() !== 200) throw new Error('Drive ' + res.getResponseCode());
        const b = JSON.parse(res.getContentText());
        for (const f of b.files) {
          const parent = (f.parents || []).find(p => level.includes(p)), folder = f.mimeType === FOLDER, day = /^giorno:(\d{4}-\d{2}-\d{2})$/.exec(f.description || '');
          if (!parent || seen.has(f.id) || (parent === root && !folder && f.name === DIARY_FILE)) continue;
          seen.add(f.id);
          out.push({ id: f.id, name: f.name, mimeType: f.mimeType, parents: [parent], modifiedTime: f.createdTime, size: folder ? 0 : Number(f.size) || 0, day: !folder && day ? day[1] : '' });
          if (folder) next.push(f.id);
        }
        if (b.nextPageToken) more.push({ q: reqs[i].q, page: b.nextPageToken });
      });
      reqs = more;
    }
    level = next;
  }
  return out;
}

function walk(folder, out, isRoot) {
  const fid = folder.getId();
  const folders = folder.getFolders();
  while (folders.hasNext()) { const f = folders.next(); if (f.isTrashed()) continue; out.push(meta(f, fid, true)); walk(f, out, false); }
  const files = folder.getFiles();
  while (files.hasNext()) { const f = files.next(); if (f.isTrashed() || (isRoot && f.getName() === DIARY_FILE)) continue; out.push(meta(f, fid, false)); }
}

// Sicurezza: l'app può toccare solo elementi che stanno dentro la cartella "Digama Diary".
function getItem(id, folder) {
  let item;
  try { item = folder ? DriveApp.getFolderById(id) : DriveApp.getFileById(id); } catch (e) { throw new Error('Elemento non trovato'); }
  const root = rootFolder().getId();
  let level = [item];
  for (let depth = 0; depth < 6 && level.length; depth++) {
    const next = [];
    for (const x of level) {
      if (x.getId() === root) return item;
      const p = x.getParents();
      while (p.hasNext()) next.push(p.next());
    }
    level = next;
  }
  throw new Error('Elemento non trovato');
}
