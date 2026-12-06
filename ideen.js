/* ==========================================================================
   💌  UNSERE DATE-IDEEN
   --------------------------------------------------------------------------
   Am einfachsten tragt ihr neue Ideen direkt in der App ein (unten auf
   „✍️ Einwerfen“). Hier stehen die Beispiel-Ideen – die könnt ihr auch
   hier ändern oder ergänzen, wenn ihr mögt.

   So sieht eine Idee aus (einfach einen Block kopieren und anpassen):

     {
       titel: "Name der Idee",
       beschreibung: "Ein oder zwei Sätze, worum es geht.",
       kosten: "€",          // "kostenlos", "€", "€€" oder "€€€"
       dauer: "2 Stunden",   // freier Text
       ort: "draußen",       // "drinnen", "draußen" oder "egal"
       spontan: true,        // true = geht heute Abend ohne Planung, sonst false
       von: "er",            // "er", "sie" oder "" (wer hat die Idee eingeworfen?)
     },

   Wichtig:
   • Text immer in "Anführungszeichen".
   • Nach jeder Zeile und nach jedem Block ein Komma.
   • Den Titel einer Idee, die ihr schon erlebt habt, nicht mehr ändern
     (die Seite erkennt die Idee an ihrem Titel).
   ========================================================================== */


// Eure Namen (z. B. "Paul" und "Lena"). Sie erscheinen als "Idee von …".
const NAMEN = {
  er: "ihm",
  sie: "ihr",
};


// ---------------------------- DIE LOSE IM TOPF ----------------------------
const IDEEN = [
  {
    titel: "Picknick zum Sonnenuntergang",
    beschreibung: "Decke, Lieblingssnacks und etwas Prickelndes einpacken und einen Platz mit Blick suchen, an dem die Sonne untergeht.",
    kosten: "€",
    dauer: "2–3 Stunden",
    ort: "draußen",
    spontan: true,
    von: "er",
  },
  {
    titel: "Kochduell mit Geheimzutat",
    beschreibung: "Jeder kauft heimlich eine Überraschungszutat für den anderen. Daraus wird ein Gericht gezaubert – der Verlierer spült ab.",
    kosten: "€€",
    dauer: "3 Stunden",
    ort: "drinnen",
    spontan: true,
    von: "sie",
  },
  {
    titel: "Sternegucken mit Decke und Tee",
    beschreibung: "Raus aus der Stadt, Thermoskanne mit heißem Tee, Decke auf die Wiese und Sternbilder suchen (oder erfinden).",
    kosten: "kostenlos",
    dauer: "2 Stunden",
    ort: "draußen",
    spontan: true,
    von: "sie",
  },
  {
    titel: "Deckenburg-Kinoabend",
    beschreibung: "Aus Kissen, Decken und Lichterketten eine Burg bauen, Popcorn machen und abwechselnd einen Lieblingsfilm aussuchen.",
    kosten: "€",
    dauer: "ein Abend",
    ort: "drinnen",
    spontan: true,
    von: "er",
  },
  {
    titel: "Schickes Dinner im neuen Restaurant",
    beschreibung: "Ein Restaurant, das ihr beide noch nicht kennt. Schick anziehen, Handys weg, drei Gänge genießen.",
    kosten: "€€€",
    dauer: "3 Stunden",
    ort: "drinnen",
    spontan: false,
    von: "sie",
  },
  {
    titel: "Töpferkurs zu zweit",
    beschreibung: "Gemeinsam an der Drehscheibe sitzen und Tassen formen – schief ist ausdrücklich erlaubt und später die schönste Erinnerung.",
    kosten: "€€€",
    dauer: "3 Stunden",
    ort: "drinnen",
    spontan: false,
    von: "sie",
  },
  {
    titel: "Wellness-Tag in der Therme",
    beschreibung: "Saunen, Schwimmen, Ruheliege, Massage. Einen ganzen Tag lang nichts müssen.",
    kosten: "€€€",
    dauer: "ganzer Tag",
    ort: "drinnen",
    spontan: false,
    von: "er",
  },
  {
    titel: "Fahrradtour mit Eis-Stopp",
    beschreibung: "Eine Strecke radeln, die ihr noch nie gefahren seid. Pflicht-Pause an der besten Eisdiele unterwegs.",
    kosten: "€",
    dauer: "halber Tag",
    ort: "draußen",
    spontan: true,
    von: "er",
  },
  {
    titel: "Flohmarkt-Challenge",
    beschreibung: "Jeder bekommt 10 € und 45 Minuten, um auf dem Flohmarkt das perfekte Geschenk für den anderen zu finden.",
    kosten: "€",
    dauer: "2–3 Stunden",
    ort: "draußen",
    spontan: false,
    von: "sie",
  },
  {
    titel: "Spieleabend mit Wetteinsatz",
    beschreibung: "Brettspiele oder Karten – aber um etwas! Der Gewinner darf sich eine Massage, ein Frühstück im Bett oder einen Gefallen wünschen.",
    kosten: "kostenlos",
    dauer: "ein Abend",
    ort: "drinnen",
    spontan: true,
    von: "er",
  },
  {
    titel: "Sonnenaufgangs-Frühstück",
    beschreibung: "Wecker auf ganz früh, Croissants und Kaffee einpacken und auf einem Hügel zusehen, wie der Tag beginnt.",
    kosten: "€",
    dauer: "2 Stunden",
    ort: "draußen",
    spontan: false,
    von: "sie",
  },
  {
    titel: "Tagesausflug ins Unbekannte",
    beschreibung: "Eine Stadt in der Nähe, in der ihr beide noch nie wart. Kein Plan – nur treiben lassen, Café suchen, entdecken.",
    kosten: "€€",
    dauer: "ganzer Tag",
    ort: "draußen",
    spontan: false,
    von: "er",
  },
  {
    titel: "Karaoke-Nacht",
    beschreibung: "Eine Karaoke-Bar (oder das Wohnzimmer). Jeder sucht dem anderen ein Lied aus – Duett zum Abschluss ist Pflicht.",
    kosten: "€€",
    dauer: "ein Abend",
    ort: "drinnen",
    spontan: true,
    von: "sie",
  },
  {
    titel: "Foto-Safari durch die Stadt",
    beschreibung: "Eine Liste mit 10 Motiven (etwas Rotes, ein Herz, ein lustiges Schild …). Wer findet die schönsten Fotos?",
    kosten: "kostenlos",
    dauer: "2 Stunden",
    ort: "draußen",
    spontan: true,
    von: "er",
  },
  {
    titel: "Escape Room",
    beschreibung: "60 Minuten, ein verschlossener Raum und nur ihr zwei als Team. Danach bei einem Drink über die Rätsel lachen.",
    kosten: "€€",
    dauer: "2 Stunden",
    ort: "drinnen",
    spontan: false,
    von: "sie",
  },
];


// ------------------ PREMIUM-DATES (nur über das Goldene Ticket) ------------------
// Gleicher Aufbau wie oben. Diese Ideen liegen NICHT im normalen Topf.
const PREMIUM_DATES = [
  {
    titel: "Überraschungs-Wochenendtrip",
    beschreibung: "Einer plant heimlich ein ganzes Wochenende – der andere packt nur die Tasche und lässt sich überraschen.",
    kosten: "€€€",
    dauer: "Wochenende",
    ort: "egal",
    spontan: false,
    von: "",
  },
  {
    titel: "Hotelnacht mit Frühstück im Bett",
    beschreibung: "Eine Nacht in einem richtig schönen Hotel – mit Bademantel, Aussicht und Frühstück, ohne aufzustehen.",
    kosten: "€€€",
    dauer: "1 Nacht",
    ort: "drinnen",
    spontan: false,
    von: "",
  },
  {
    titel: "Heißluftballonfahrt",
    beschreibung: "Ganz leise über die Landschaft schweben und von oben auf die Welt schauen.",
    kosten: "€€€",
    dauer: "halber Tag",
    ort: "draußen",
    spontan: false,
    von: "",
  },
];


// ---------------------- BONI FÜR DAS GOLDENE TICKET ----------------------
// art: "text"    = Bonus-Text zusätzlich zu einer gezogenen Idee
//      "doppel"  = zwei Ideen werden gezogen und kombiniert
//      "premium" = statt einer normalen Idee kommt ein Premium-Date
const GOLD_BONI = [
  { art: "text",    titel: "Einladung!",       text: "Wer das Ticket gezogen hat, wird komplett eingeladen – heute zahlt der andere alles." },
  { art: "text",    titel: "Verwöhn-Upgrade",  text: "Zum Date gehört heute noch ein Extra nach Wunsch: Dessert, Massage oder Cocktail." },
  { art: "doppel",  titel: "Doppel-Los",       text: "Zwei Ideen auf einmal! Kombiniert sie zu einem Mega-Date." },
  { art: "premium", titel: "Premium-Date",     text: "Ein Los aus dem Schatzkästchen – ein ganz besonderes Date." },
];


// ---------------------- WAHRSCHEINLICHKEITEN ----------------------
// 0.10 bedeutet: ungefähr jedes 10. Mal.
const CHANCEN = {
  gold: 0.10,
  mystery: 0.06,
  joker: 0.04,
};
