# kielstack

Website von kielstack, gebaut mit Angular 19 und Tailwind CSS.

## Start

Voraussetzung ist Node 22 (wie im `Dockerfile`).

```sh
npm ci
npm start   # Entwicklungsserver auf http://localhost:4200
```

## Skripte

| Befehl                 | Zweck                                                    |
| ---------------------- | -------------------------------------------------------- |
| `npm start`            | Entwicklungsserver                                       |
| `npm test`             | Unit-Tests (Karma/Jasmine), einmaliger Lauf              |
| `npm run test:scripts` | Tests der Hilfsskripte in `scripts/` (`node --test`)     |
| `npm run build`        | Produktions-Build nach `dist/kielstack/browser`          |
| `npm run format`       | Code mit Prettier formatieren (`format:check` prüft nur) |

## Deployment

Das `Dockerfile` baut die Seite (Node 22) und liefert sie mit nginx aus. Das
Deployment läuft außerhalb von GitHub; die CI baut und testet nur.

## CI und Branchnamen

Die CI (`.github/workflows/ci.yml`) läuft bei Pull Requests, Pushes auf `main`,
Tags und beim manuellen Start. Der erste Job `branch-name` prüft bei Pull
Requests den Branchnamen. Ist er falsch, ist der Job rot und die Jobs `test`
und `build` starten nicht.

**Schema:** `<präfix>-<nummer>`, bei Teil-Tickets mit einem oder zwei
Buchstaben dahinter (`a` … `z`, `aa` … `zz`). Die Präfixe sind `feat`, `bug`,
`design` und `plan`. Den richtigen Namen zeigt das Ticket im CRM.

- Richtig: `feat-124`, `bug-125`, `design-7`, `plan-126`, `feat-123-a`, `feat-123-ab`
- Falsch: `feat/…`, `feat_124`, `Feat-124`, `124`, `feat-124-text` (Zusatztext),
  `feat-123-abc` (mehr als zwei Buchstaben), `review-125`, `crm/…`, `fix/…`

**Ausnahmen:**

- Dependabot-Branches (`dependabot/…`).
- Pull Requests, die vor dem Stichtag erstellt wurden (Übergangsregel, Konstante
  `LEGACY_CUTOFF` in `scripts/check-branch-name.mjs`).

Geprüft wird nur beim Ereignis `pull_request`. Bei Push auf `main`, Tags (auch
mit Schrägstrich wie `release/v1.0`) und manuellem Start endet `branch-name`
immer grün.
Die Regel ist aus dem CRM übernommen; ändert sie sich dort, bitte
`scripts/check-branch-name.mjs` anpassen. Bewusste Abweichung: Im CRM sind beim
Teil-Ticket derzeit beliebig viele Buchstaben erlaubt, in kielstack höchstens
zwei. Das CRM wird in einem eigenen Ticket angeglichen.
