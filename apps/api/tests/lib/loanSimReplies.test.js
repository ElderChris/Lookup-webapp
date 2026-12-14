import { describe, it, expect } from 'vitest';
import { simulatedReply } from '../../src/lib/loanSimReplies.js';

describe('simulatedReply (messaggi della simulazione dei prestiti)', () => {
  const STATUSES = ['confirmed', 'borrowed', 'returning', 'returned'];

  it('una frase per ogni nuovo stato, da entrambe le parti', () => {
    for (const writer of ['lender', 'requester']) {
      for (const status of STATUSES) {
        for (let loanId = 1; loanId <= 3; loanId++) {
          const text = simulatedReply({ status, writer, readerName: 'Marco De Vito', loanId });
          expect(text).toMatch(/\S/);
          expect(text).not.toMatch(/\/a\b|\s[!,.]/);
        }
      }
    }
  });

  it('saluta con il nome di chi legge e resta uguale per lo stesso prestito', () => {
    const a = simulatedReply({
      status: 'confirmed',
      writer: 'lender',
      readerName: 'Marco De Vito',
      loanId: 3,
    });
    expect(a).toContain('Marco');
    expect(a).not.toContain('De Vito');
    expect(
      simulatedReply({
        status: 'confirmed',
        writer: 'lender',
        readerName: 'Marco De Vito',
        loanId: 3,
      })
    ).toBe(a);
  });

  it('senza nome niente spazi di troppo; stati conclusi o sconosciuti: nessun messaggio', () => {
    const text = simulatedReply({
      status: 'confirmed',
      writer: 'lender',
      readerName: '',
      loanId: 3,
    });
    expect(text).not.toMatch(/\s[!,.]|\s{2}/);
    expect(
      simulatedReply({ status: 'rejected', writer: 'lender', readerName: 'Marco', loanId: 1 })
    ).toBeNull();
  });
});
