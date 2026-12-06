# 💌 Unser Date-Lostopf

Eine kleine Webseite: Wir werfen unsere Date-Ideen in einen gläsernen Lostopf
und ziehen eine davon, wenn wir nicht wissen, was wir machen sollen.

## Neue Ideen eintragen

**Am einfachsten in der App:** unten auf **„✍️ Einwerfen“** tippen, Titel und
ein paar Angaben ausfüllen, „In den Topf werfen“ – fertig. Das Los landet im
gemeinsamen Online-Speicher und ist sofort auf beiden Handys im Topf.
Mit **„✨ Schatzkästchen“** wird daraus ein Premium-Date, das es nur mit dem
Goldenen Ticket gibt. Unter „Alle Lose ansehen (Spoiler!)“ könnt ihr Lose
auch wieder herausnehmen (🗑).

**Alternativ in der Datei:** Die Beispiel-Ideen stehen in **`ideen.js`**.
So geht's direkt auf GitHub, ohne Programme:

1. Auf GitHub das Projekt öffnen und auf **`ideen.js`** klicken.
2. Oben rechts auf den **Stift ✏️** („Edit this file“) klicken.
3. Einen vorhandenen Ideen-Block von `{` bis `},` kopieren, darunter einfügen
   und Titel, Beschreibung usw. ändern.
4. Rechts oben auf **„Commit changes…“** und dann noch einmal auf **„Commit changes“** klicken.
5. Nach 1–2 Minuten ist die neue Idee auf der Seite (eventuell neu laden).

Regeln: Text in `"Anführungszeichen"`, nach jeder Zeile ein Komma.
Wenn die Seite danach eine Fehlermeldung zeigt, fehlt meistens ein Komma oder ein Anführungszeichen.

## Was steckt wo?

| Datei | Inhalt |
| --- | --- |
| `ideen.js` | Beispiel-Ideen, Premium-Dates, Goldenes-Ticket-Boni, Namen, Wahrscheinlichkeiten |
| `online-speicher.js` | Adresse und Schlüssel für den gemeinsamen Online-Speicher (Supabase) |
| `supabase-einrichtung.sql` | Einmalige Einrichtung des Online-Speichers |
| `index.html`, `style.css`, `app.js` | Die Seite selbst (muss man nicht anfassen) |
| `.github/workflows/wachhalten.yml` | „Wecker“: hält den kostenlosen Online-Speicher automatisch wach |

## Vorschau der Überraschungen

Wer eine bestimmte Animation sehen will, hängt an die Adresse z. B. `?test=gold` an.
Möglich sind: `gold`, `doppel`, `premium`, `mystery`, `joker`, `normal`.
(Achtung: „Machen wir!“ trägt das Date dann wirklich als erlebt ein.
Ein falsch eingetragenes Date lässt sich in der Erlebt-Liste mit ↩ zurück in den Topf legen.)

## Code vergessen?

In Supabase → SQL Editor diese Zeile ausführen, danach auf der Seite einen neuen Code festlegen:

```sql
update public.lostopf_schloss set code_hash = null where id = 1;
```

Alle Grafiken, Animationen und Töne sind selbst erzeugt (keine fremden Bilder oder Audiodateien).
