# Digama Diary

App per il diario di lavoro, con clienti, macchine e documenti. I dati stanno su Google Drive e restano disponibili anche offline.

App online: https://carlopiocanzanelli.github.io/Digama-Diary/

## Cosa fa
- **Home**: interventi della settimana, attività, clienti, documenti e ultime attività.
- **Diario**: attività con data, luogo, descrizione, cliente e macchina. Puoi filtrarle per cliente e per persona.
- **Firma**: attività, note, foto e documenti mostrano chi li ha aggiunti, con il nome dell'utente che è entrato. Se prima usavi un altro nome: ⚙ → tocca il tuo nome per unire le attività.
- **Calendario**: gli interventi di ogni giorno e su quale macchina, con il colore del cliente. Tocca un giorno per vederli.
- **Clienti → Macchine**: ogni cliente ha le sue macchine. Clienti e macchine hanno file (foto, video e PDF) e un **Log attività**:
  una pagina a parte con la cronologia giorno per giorno. Tocca un giorno per aprire la sua pagina con attività, foto, video e
  documenti di quel giorno; foto e video si aprono a schermo intero (scorri o usa le frecce per passare al successivo).
  Ogni pagina del Log ha un suo indirizzo: il tasto Indietro funziona e il pulsante ↗ la apre in una nuova finestra.
  I file caricati dalla pagina di un giorno restano assegnati a quel giorno. Nel log di un cliente puoi filtrare per macchina.
- **File grandi**: i file viaggiano a pezzi da 8 MB, quindi passano anche i video. Le foto vengono ridotte prima dell'invio (lato lungo 2048 pixel); aprendo una foto si ingrandisce con la rotella, il doppio clic o due dita, e il tasto «Ridotta / Originale» mostra la qualità e la cambia. L'originale resta sul dispositivo che l'ha caricata (ultime 60 foto). Foto e PDF vengono salvati sul dispositivo
  per l'uso offline; i video si scaricano solo quando li apri, poi restano sul dispositivo.
- **Componenti della macchina**: robot, PLC, HMI, inverter, sicurezze, switch, ciabatte di derivazione… con IP (si copia con un tocco), subnet, nome PROFINET, firmware, matricola, note e foto (scattate o dalla galleria, salvate nella cartella della macchina su Drive), in riquadri colorati per tipo nella pagina della macchina (nome, modello e IP in vista, il resto con un tocco) e sincronizzati su tutti i dispositivi.
- **Schema elettrico e Layout cella**: in cima a ogni macchina, ognuno con le sue foto e i suoi PDF, separati dai Documenti.
- **Note della macchina**: si aprono dal pulsante **Note** accanto al nome, con il numero di quelle da fare; si spuntano quando sono fatte.
- **Lista ricambi**: in ogni macchina, divisa in Meccanici ed Elettrici. Ognuna ha una tabella da compilare (descrizione, codice, marca, quantità, note, esportabile in Excel) e i suoi foto e PDF.
- **Scatta foto / Galleria**: da telefono, nei documenti di una macchina scatti una foto (salvata con data e ora) o ne scegli una o più dalla galleria.
- **Manuali**: sezione con categorie (sottocartelle di `Manuali` su Drive), ricerca e uso offline. Dal menu ⋯ di un manuale
  puoi spostarlo in una sottocartella (anche nuova) o collegarlo a una o più macchine; dalla pagina di una macchina, «Collega» sceglie
  i manuali. I collegamenti viaggiano con il diario.
- **Strumenti**: sezione a parte con la *Libreria codice* (blocchi SCL, AWL, KRL, RAPID con ricerca e copia, sincronizzati), le *Calcolatrici*
  (analogiche, bit/hex, encoder, subnet) e *Copia macchina* (anche dal menu ⋯ della macchina: duplica componenti, schema elettrico, layout, ricambi, manuali e, se vuoi, documenti e note, cambiando IP e matricole; scegli tu dove va: cliente esistente, dentro un'altra macchina o nuovo cliente).
- **Ricerca unica** (Home e Clienti): IP, matricole, clienti, macchine, schemi e layout, note, attività, codice e documenti. Il testo delle note dei componenti non viene mostrato nei risultati.
- **IP**: un avviso segnala gli IP doppi nella stessa macchina (sottomacchine comprese); dal menu ⋯ di un cliente o di una macchina si crea la lista per Excel, senza le note.
- **Etichetta QR**: dal menu ⋯ della macchina; inquadrandola si apre la scheda, solo per chi ha un utente, con tutto ciò che contiene modificabile (tranne eliminare la macchina stessa) ma senza poter entrare nel resto dell'app. Contiene l'indirizzo dell'app: se l'indirizzo cambia, controlla che le etichette già stampate funzionino ancora.
- **Utenti**: ognuno si iscrive con nome, cognome, username e password, usando come codice il valore della proprietà `KEY` dello script oppure un invito creato dall'amministratore (⚙ → **Invita un collega**, vale una volta e 7 giorni). L'**amministratore** spunta **Registrati come amministratore** e scrive la password amministratore, cioè il valore della proprietà `KEY_AMM`: dopo il primo uso lo script la cancella e la casellina sparisce. Solo lui vede **Invita un collega** e **Utenti iscritti**. Si entra con username e password: l'username è unico, da 3 a 30 caratteri (lettere senza accenti, numeri, punto, trattino e _), maiuscole e minuscole non contano. Nome e cognome servono solo come firma. La password si chiede all'apertura, dopo 15 minuti in secondo piano e a ogni QR, tranne dove si spunta **Resta collegato**. Dopo 5 password sbagliate l'utente si disabilita: lo riabilita l'amministratore (⚙ → **Utenti iscritti**), che crea anche il link per una nuova password. Se la dimentica l'amministratore: imposta una nuova `KEY_AMM` e si iscrive di nuovo come amministratore con lo stesso username. `KEY` e `KEY_AMM` si possono scegliere (almeno 16 caratteri). Dopo 5 errori il codice non viene accettato per un'ora; per sbloccarlo subito elimina la proprietà `ERRORI_KEY` o `ERRORI_KEY_AMM`. Da **Utenti iscritti** l'amministratore può anche **sospendere**, **riattivare** ed **eliminare** gli altri utenti: escono da tutti i dispositivi appena si collegano, ciò che hanno scritto resta. Chi viene eliminato ma conosce `KEY` può iscriversi di nuovo: in quel caso cambiala. Per far uscire tutti da tutti i dispositivi esegui la funzione **esciTutti** dall'editor dello script, per eliminare tutti gli utenti la funzione **eliminaUtenti** (prima aggiungi `KEY_AMM`).
- **Aspetto**: tema automatico, chiaro o scuro (Impostazioni), foto di copertina per ogni cliente e macchina (scattata, dalla galleria o tra quelle già caricate; quelle nuove non compaiono tra i documenti), frecce e disegni sulle foto (si salva sempre una copia).
- **Dal PC** puoi trascinare i file nella finestra per caricarli.
- **Aggiornamento automatico**: l'app controlla da sola se c'è una versione nuova e si ricarica restando sulla stessa pagina, mai mentre scrivi o carichi file.
- **Offline** puoi fare tutto: le modifiche restano sul dispositivo e il numero arancione sul pulsante ↻ indica quante aspettano di essere inviate.
- **Sincronizzazione automatica**: parte da sola dopo ogni modifica, al ritorno di internet, quando riapri l'app e ogni 2 minuti mentre è aperta sullo schermo. Il pulsante ↻ serve solo se vuoi sincronizzare subito.

Su Google Drive i dati sono organizzati così:
```
Digama Diary/
├── diario.json            (il diario)
├── documenti generali…
└── Cliente/
    ├── documenti del cliente…
    └── Macchina/
        └── documenti della macchina…
```

## Collegare Google Drive (una volta sola)
L'app comunica con Drive tramite un piccolo script che gira nel tuo account Google (file `apps-script/Code.gs`).
Lo script lavora solo dentro la cartella "Digama Diary" e non scade mai, quindi la sincronizzazione è sempre automatica.

1. Apri https://script.google.com e clicca **Nuovo progetto**. In alto rinominalo `Digama Diary Server`.
2. Cancella il contenuto di `Codice.gs`, incolla tutto il contenuto di `apps-script/Code.gs` e salva (icona del dischetto).
3. In alto, nel menu delle funzioni, scegli **setup** e clicca **Esegui**.
   - Google chiede l'autorizzazione: **Rivedi autorizzazioni** → scegli il tuo account.
   - Se compare "Google non ha verificato questa app": **Avanzate** → **Vai a Digama Diary Server (non sicuro)** → **Consenti**. È il tuo script, nel tuo account.
   - In basso, nel **Log di esecuzione**, compaiono `KEY` (codice per iscriversi) e `KEY_AMM` (**password amministratore**). Copiale.
4. In alto a destra: **Esegui il deployment** → **Nuovo deployment**.
   - Clicca l'ingranaggio accanto a "Seleziona tipo" → **App web**.
   - **Esegui come**: **Me**
   - **Chi ha accesso**: **Chiunque**. Serve perché l'app non usa il login Google; senza un utente lo script non risponde.
   - Clicca **Esegui il deployment** e copia l'**URL dell'app web** (finisce con `/exec`).
5. Apri l'app, tocca **Iscriviti**, scrivi nome, cognome, username e password, spunta **Registrati come amministratore**, incolla la password amministratore e indica l'URL dello script.
   Sugli altri tuoi dispositivi usa ⚙ → **Collega un altro dispositivo**; per il collega ⚙ → **Invita un collega**.

**Protezioni:** lo script accetta solo richieste di chi è entrato con il suo utente, solo dentro la cartella «Digama Diary», e scarta le voci malformate. Prima della prima modifica
di ogni giorno salva una copia del diario nella cartella **«Digama Diary Backup»** del tuo Drive (ultime 30), che l'app non può toccare: per tornare indietro
sostituisci il contenuto di `diario.json` con quello della copia. L'app esegue solo il proprio codice e parla solo con Google e con jsDelivr (lettore PDF, verificato).
Non è protetto ciò che sta sul dispositivo se qualcuno lo sblocca, né il Drive se qualcuno entra nel tuo account Google: usa la verifica in due passaggi.

La password amministratore vale una volta sola: dopo l'iscrizione la proprietà `KEY_AMM` non c'è più. Per nominare un altro amministratore aggiungi di nuovo `KEY_AMM` in
**Impostazioni progetto → Proprietà script**.

**Se modifichi lo script** (per esempio per un aggiornamento): **Esegui il deployment** → **Gestisci deployment** → matita →
**Versione: Nuova versione** → **Esegui il deployment**. Così l'URL resta lo stesso. Se Google chiede di nuovo
l'autorizzazione (per esempio "connettersi a un servizio esterno", che serve per i file a pezzi), concedila: lo script
parla solo con Google Drive.

## Assistente IA (✨ in alto)

Risponde a domande su qualsiasi argomento e conosce il tuo diario: clienti, macchine, componenti, note, attività e nomi dei documenti. Nel modulo attività c'è anche **Detta** (riconoscimento vocale del browser) e **Compila con l'assistente**, che ricava data, cliente, macchina e luogo dal testo dettato.

- Servizio consigliato: **Groq** con **gpt-oss-120b** (open source, risposte in pochi secondi). Proprietà dello script: `AI_URL` = `https://api.groq.com/openai/v1/chat/completions`, `AI_MODEL` = `openai/gpt-oss-120b`, `AI_KEY` = chiave `gsk_…` da [console.groq.com](https://console.groq.com/keys). Limite gratuito: 10 domande al minuto e 100 al giorno; per stare nel limite l'assistente riceve solo le attività più recenti.
- Senza `AI_URL` lo script usa NVIDIA con Qwen4 35B: funziona ma è lento (20–30 secondi).
- La chiave del servizio sta **solo nello script Google** (Proprietà dello script), mai nell'app né su GitHub.
- All'assistente vengono inviati anche gli indirizzi IP dei componenti, ma **non** le loro note (dove possono esserci password).
- Le domande e i dati del diario passano dal servizio scelto: leggi i suoi termini d'uso.

**Ricambi**: chiedendo per esempio «in quante e quali macchine ho il cuscinetto 6205?», l'app cerca nelle tabelle, nei PDF e nelle foto delle liste ricambi di tutte le macchine, conta le macchine e passa all'assistente i risultati. Il testo dei PDF si estrae sul dispositivo; foto e PDF scansionati (prime 5 pagine) vengono inviati una volta sola a Groq, al modello `qwen/qwen3.8-27b` (100 letture al giorno nel piano gratuito; per cambiarlo: proprietà `AI_VISION`). Serve la versione aggiornata di `apps-script/Code.gs`.

**Chiedi al manuale** (✨ accanto a ogni PDF): l'app estrae il testo del PDF sul dispositivo (una volta sola, con pdf.js) e manda all'assistente solo le pagine che servono; la risposta cita le pagine. Funziona con PDF di testo, non con quelli scansionati.

Attivazione:
1. Crea un account su [build.nvidia.com](https://build.nvidia.com) e genera una chiave API (inizia con `nvapi-`): vale per tutti i modelli del catalogo.
2. Nello script Google incolla il nuovo `apps-script/Code.gs` e salva.
3. ⚙ **Impostazioni progetto** → **Proprietà dello script** → **Aggiungi proprietà**: nome `AI_KEY`, valore la chiave.
4. **Esegui il deployment** → **Gestisci deployment** → matita → **Nuova versione** → **Esegui il deployment** (indirizzo e chiave dell'app restano uguali).
5. Nell'app: ⚙ → **Sincronizza ora**.

Per cambiare servizio o modello (per esempio se finisce la prova gratuita) basta aggiungere nelle Proprietà dello script `AI_URL` (indirizzo `/chat/completions` di un servizio in stile OpenAI) e `AI_MODEL`, con la relativa `AI_KEY`. Il codice non cambia.

## Video

I video di robot in `media/` sono gratuiti per uso commerciale, senza obbligo di citazione:
- `robot-bianco.mp4`: Mixkit, «Robot working in a production line» (licenza Mixkit Free)
- `braccio-primo-piano.mp4`: Pexels 32386523, Usman AbdulrasheedGambo (licenza Pexels)
- `braccio-intero.mp4`: Pexels 32386518, Usman AbdulrasheedGambo (licenza Pexels)

Per usare video vostri basta sostituire i file mantenendo gli stessi nomi (MP4, meglio sotto i 5 MB).
Non vengono salvati per l'uso offline: senza connessione si vede lo sfondo colorato.

## Installare l'app sul telefono
- **Android (Chrome)**: apri l'indirizzo dell'app, poi menu ⋮ → **Aggiungi a schermata Home**.
- **iPhone (Safari)**: apri l'indirizzo, poi **Condividi** → **Aggiungi alla schermata Home**.

## Usare un indirizzo proprio

1. Nel pannello DNS del dominio aggiungi un record **CNAME** (es. nome `app`) che punta a `carlopiocanzanelli.github.io`.
2. Solo quando il record è attivo, aggiungi alla repository il file `CNAME` con l'indirizzo completo, poi attiva **Enforce HTTPS** in Settings → Pages.
3. Prima del cambio sincronizza tutti i dispositivi; dopo, collegali di nuovo con «Collega un altro dispositivo»: con un indirizzo nuovo il browser riparte da zero.

## Per chi sviluppa
- L'app è un unico file `index.html` più `sw.js` (funzionamento offline) e `manifest.json`.
- Prova dello script senza Google: `node apps-script/test.js`
- Prova della sicurezza: `node test-sicurezza.js`. **Dopo ogni modifica a `index.html`** esegui `node test-sicurezza.js scrivi`: aggiorna le impronte del codice, senza le quali il browser blocca la pagina.
- Pubblicazione: ogni push sul ramo `main` aggiorna GitHub Pages.
