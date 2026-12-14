// =============================================================================
// apps/api/src/lib/loanSimReplies.js — Messaggi della simulazione dei prestiti
// =============================================================================
// Con il pulsante «Avanza al passo successivo» (fase di prova, LOAN_DEBUG)
// l'altra persona del prestito scrive in chat un messaggio adatto al nuovo
// stato, come farebbe davvero: chi prova la piattaforma vede la
// conversazione crescere insieme al prestito.
//
// Le frasi dipendono da chi scrive (prestatore o chi ha chiesto il volume) e
// dal nuovo stato; fra le varianti si sceglie in base al prestito, cosi' lo
// stesso prestito ha sempre la stessa conversazione.
// =============================================================================

const FROM_LENDER = {
  confirmed: [
    (n) => `Ciao ${n}! Ho accettato la richiesta: passa a prenderlo quando ti è comodo.`,
    () => 'Richiesta accettata. Di pomeriggio ci sono quasi sempre, dimmi tu quando passare.',
    (n) => `Accettata volentieri, ${n}: è un libro a cui tengo. Ti aspetto!`,
  ],
  borrowed: [
    () => 'Eccolo, buona lettura! Poi dimmi se ti è piaciuto.',
    () => 'Ecco fatto, è in buone mani. Quando lo hai finito avvia la restituzione da qui.',
    (n) => `Felice di avertelo prestato. Buona lettura, ${n}!`,
  ],
  returning: [
    () =>
      'Ho visto che hai avviato la restituzione. Quando ti va di riportarlo? Stessi orari di prima.',
    () => 'Va bene, ti aspetto per la riconsegna. Ti è piaciuto?',
    (n) => `Perfetto ${n}, sentiamoci per l'orario della riconsegna.`,
  ],
  returned: [
    () => 'Tutto a posto, il libro è tornato. Grazie, è stato un piacere prestartelo!',
    () => 'Restituzione confermata. Se ti è piaciuto, una recensione fa sempre piacere.',
    () => 'Ricevuto, grazie! A presto per un altro prestito.',
  ],
};

const FROM_REQUESTER = {
  confirmed: [
    () =>
      'Grazie mille per aver accettato! Passo a prenderlo nei prossimi giorni, ti avviso prima.',
    () => 'Grazie! Quando posso passare a ritirarlo?',
    () => 'Perfetto, non vedo l’ora di leggerlo. Grazie!',
  ],
  borrowed: [
    () => 'Ho appena ritirato il volume, grazie ancora! Lo tratterò con cura.',
    () => 'Ritirato, tutto bene. Comincio stasera, sembra bellissimo.',
    (n) => `Grazie ${n}, ricevuto. Ti racconto com’è andata la lettura.`,
  ],
  returning: [
    () => 'Ho avviato la restituzione. Per te va bene oggi nel tardo pomeriggio?',
    () => 'Restituzione avviata: te lo riporto domani, dimmi solo l’orario.',
    () => 'Ho finito, avvio la restituzione. Grazie, mi è stato prezioso.',
  ],
  returned: [
    () => 'Grazie infinite! Mi è piaciuto moltissimo, ti lascio anche una recensione.',
    (n) => `Grazie ancora ${n}, a presto per altri prestiti!`,
    () => 'Tutto chiuso, è stato un piacere. Sicuramente ti chiederò ancora qualcosa.',
  ],
};

/**
 * Messaggio dell'altra persona dopo un passo simulato.
 * @param {object} p
 * @param {'confirmed'|'borrowed'|'returning'|'returned'} p.status nuovo stato
 * @param {'lender'|'requester'} p.writer chi scrive
 * @param {string} p.readerName nome di chi legge (il primo, per il saluto)
 * @param {number} p.loanId per scegliere la variante
 * @returns {string|null}
 */
export function simulatedReply({ status, writer, readerName, loanId }) {
  const bank = (writer === 'lender' ? FROM_LENDER : FROM_REQUESTER)[status];
  if (!bank) return null;
  const name =
    String(readerName || '')
      .trim()
      .split(/\s+/)[0] || '';
  const pick = bank[Math.abs(Number(loanId) || 0) % bank.length];
  return pick(name).replace(/\s+([!,.])/g, '$1');
}
