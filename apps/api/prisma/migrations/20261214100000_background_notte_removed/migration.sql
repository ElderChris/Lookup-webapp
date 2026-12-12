-- Lo sfondo «Notte» non si sceglie piu': chi lo aveva riceve a caso uno degli
-- sfondi per tutti (carta, quaderno, legno, damasco, mappa, lino) e il colore
-- della copertina che ne deriva.
UPDATE "user_preferences"
SET "background" = (ARRAY['carta', 'quaderno', 'legno', 'damasco', 'mappa', 'lino'])[1 + floor(random() * 6)::int]
WHERE "background" = 'notte';

UPDATE "user_preferences"
SET "theme" = CASE "background"
    WHEN 'legno' THEN 'bordeaux'
    WHEN 'damasco' THEN 'bordeaux'
    WHEN 'mattoni' THEN 'bordeaux'
    WHEN 'mappa' THEN 'sage'
    WHEN 'lino' THEN 'sage'
    WHEN 'intonaco' THEN 'sage'
    ELSE 'classic'
  END
WHERE "theme" = 'midnight';
