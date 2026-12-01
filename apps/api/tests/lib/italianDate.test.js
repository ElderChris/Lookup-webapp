// Date in italiano: articolo eliso davanti a 8 e 11, 1° per il primo del mese
import { describe, it, expect } from 'vitest';
import { withPrep, itDate, formatItDate } from '../../src/lib/italianDate.js';

describe('withPrep', () => {
  it("elide l'articolo davanti a 8 e 11", () => {
    expect(withPrep('il', '8 dicembre 2026')).toBe("l'8 dicembre 2026");
    expect(withPrep('al', '11 marzo 2027')).toBe("all'11 marzo 2027");
    expect(withPrep('dal', '8 maggio')).toBe("dall'8 maggio");
    expect(withPrep('del', '11 giugno')).toBe("dell'11 giugno");
  });

  it('scrive 1° per il primo del mese', () => {
    expect(withPrep('al', '1 dicembre 2027')).toBe('al 1° dicembre 2027');
    expect(withPrep('il', '1 giugno, 12:01')).toBe('il 1° giugno, 12:01');
  });

  it('lascia invariati gli altri giorni (18 e 10 compresi)', () => {
    expect(withPrep('il', '18 dicembre')).toBe('il 18 dicembre');
    expect(withPrep('il', '10 dicembre')).toBe('il 10 dicembre');
    expect(withPrep('al', '15 gennaio 2027')).toBe('al 15 gennaio 2027');
  });
});

describe('itDate', () => {
  it('usa il fuso italiano', () => {
    // 23:30 UTC del 7 dicembre = 00:30 dell'8 dicembre in Italia
    expect(formatItDate('2026-12-07T23:30:00Z')).toBe('8 dicembre 2026');
    expect(itDate('il', '2026-12-07T23:30:00Z')).toBe("l'8 dicembre 2026");
  });
});
