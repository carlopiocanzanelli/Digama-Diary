# Digama Diary

App per il diario di lavoro, con clienti, macchine e documenti. I dati stanno su Google Drive e restano disponibili anche offline.

## Cosa fa
- **Home**: ore lavorate nella settimana, numero di attività, clienti e documenti. Mostra anche le ultime attività e i documenti recenti.
- **Diario**: attività con data, ore, luogo, descrizione, cliente e macchina. Puoi filtrarle per cliente e vedere le ore della settimana e quelle totali.
- **Calendario**: vista del mese con le ore di ogni giorno e i clienti, ciascuno con il suo colore. Sul telefono sono pallini, sul PC i nomi.
  Tocca un giorno per vederne il dettaglio: attività, luoghi, ore e documenti caricati quel giorno. Da lì puoi anche aggiungere un'attività.
  Cambi mese con le frecce o scorrendo col dito. Sotto il calendario vedi le ore del mese, i giorni lavorati e i clienti seguiti.
- **Clienti**: ogni cliente ha le sue macchine. Clienti e macchine possono avere documenti (immagini e PDF) e mostrano le attività collegate con le ore.
  Puoi creare, rinominare ed eliminare clienti e macchine. Le cose eliminate finiscono nel Cestino di Drive e si recuperano per 30 giorni.
- **Ricerca**: nella pagina Clienti cerchi tra documenti, clienti e macchine.
- **Dal PC**: trascina i file nella finestra per caricarli nella cartella che stai guardando.
- **Offline**: puoi fare tutto anche senza connessione: creare clienti e macchine, caricare documenti, scrivere attività, rinominare ed eliminare.
  Le modifiche restano sul dispositivo e il numero arancione sul pulsante ↻ indica quante aspettano di essere inviate.
- **Sincronizzazione automatica**: parte da sola al ritorno di internet, dopo ogni modifica, quando riapri l'app e ogni 5 minuti.
  L'accesso a Google dura circa un'ora. Quando scade, il pulsante ↻ lampeggia: un tocco e la sincronizzazione riparte.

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

## 1. Mettere l'app online (una volta, gratis)
1. Vai su https://app.netlify.com/drop e crea un account gratuito.
2. Trascina nella pagina la cartella `DocsApp`.
3. Ricevi un indirizzo come `https://nome-a-caso.netlify.app`: è l'indirizzo della tua app.

## 2. Collegarla a Google Drive (una volta)
1. Vai su https://console.cloud.google.com e crea un progetto.
2. In **API e servizi → Libreria**, attiva **Google Drive API**.
3. In **Schermata consenso OAuth**, scegli il tipo "Esterno". Tra gli **utenti di test** aggiungi la tua email Google.
4. In **Credenziali → Crea credenziali → ID client OAuth**:
   - Tipo: **Applicazione web**
   - Origini JavaScript autorizzate: l'indirizzo Netlify (es. `https://nome-a-caso.netlify.app`)
5. Copia l'ID client e incollalo in `index.html` al posto di `INSERISCI_CLIENT_ID.apps.googleusercontent.com`.
6. Trascina di nuovo la cartella su Netlify per aggiornare l'app (scheda **Deploys** del sito).

## 3. Usarla
- Tocca **↻** in alto a destra per accedere a Google. Dopo il primo consenso, i nuovi accessi richiedono un solo tocco.
- **Telefono**: apri l'indirizzo in Chrome (Android) o Safari (iPhone), poi menu → **Aggiungi a schermata Home**.

L'app vede solo i file che ha creato lei. Il resto del tuo Google Drive resta privato.
