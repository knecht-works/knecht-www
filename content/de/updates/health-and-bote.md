---
title: Security-Updates mit Bote und der Health-Seite
date: 2026-12-15
tag: Security
description: Seit Version 0.24 zeigt eine Health-Seite pro Projekt, wie lange der Stack noch Support hat und welche Pakete Sicherheitslücken haben. Die Daten kommen von Bote, unserem eigenen Open-Source-Collector.
---

Security-Updates waren von Anfang an einer der Hauptgründe, warum wir Knecht bauen. Bei vielen Kundenprojekten verliert man schnell den Überblick, welche PHP-Version bald aus dem Support fällt oder wo gerade ein Paket ein Sicherheitsupdate braucht. Seit [Version 0.24](https://github.com/knecht-works/knecht-cloud/releases/tag/v0.24.0) hat jedes Projekt dafür eine eigene Health-Seite. Und wenn etwas offen ist, kann Knecht das Update direkt einspielen und einen PR öffnen.

Die Daten zu den Sicherheitslücken kommen von [Bote](https://github.com/knecht-works/bote), einem kleinen Open-Source-Tool, das wir dafür gebaut haben.

## Warum wir Bote gebaut haben

Eigentlich wollten wir einfach die bestehenden Quellen anzapfen: die [GitHub Advisory Database](https://github.com/advisories), [OSV](https://osv.dev) und [FriendsOfPHP](https://github.com/FriendsOfPHP/security-advisories), die auch hinter `composer audit` steckt. Für unsere typischen Agentur-Stacks haben die aber alle dasselbe Problem. Craft, Statamic oder Kirby veröffentlichen Sicherheitsmeldungen zuerst im eigenen Repo oder im Changelog. Viele davon bekommen nie eine CVE und tauchen in den großen Datenbanken gar nicht erst auf.

<!-- TODO(samuel): verify the numbers from the research in the "Auto-Patching Critical/High Vulns" thread before publishing -->
Als wir alle Advisories für Craft, Statamic, Kirby, Laravel und Filament seit 2025 abgeglichen haben, fehlte ein riesiger Teil komplett bei GitHub, OSV und Packagist. Und bestehende Update-Bots passen sowieso nicht wirklich in unser Setup. [Dependabot](https://docs.github.com/en/code-security/dependabot) kann kein `craft up` ausführen und keine Live-Preview prüfen, und [Renovate](https://github.com/renovatebot/renovate) würde genau die PRs und Sessions doppeln, die Knecht ohnehin übernimmt. Am Ende fehlten uns also nur verlässliche Daten. Genau dafür gibt es jetzt Bote.

## Wie Bote funktioniert

Bote steht unter MIT-Lizenz und bringt Collector-Server, npm-Library und CLI in einem Paket mit. Unsere öffentliche Instanz läuft unter [bote.knecht.works](https://bote.knecht.works), kostenlos und ohne Account oder API-Key.

::note
Wenn du lieber nichts von unserem Server abhängig machst, liegt im Repo direkt ein Docker-Compose-Setup zum Selbst-Hosten. Danach biegst du einfach die CLI per `--url` oder Knecht über `BOTE_URL` auf deine eigene Instanz um.
::

Der Collector fragt die großen Framework-Repos alle 5 Minuten ab, OSV alle 10 Minuten, und Plugin-Ökosysteme und Changelogs einmal pro Stunde. Duplikate führt er in einen Read-only-Feed zusammen, abrufbar als JSON mit ETag, per SSE oder als RSS. Der eigentliche Abgleich läuft immer lokal gegen deine Lockfiles. Unser Server erfährt also nie, welche Pakete in deinen Projekten stecken.

Du kannst Bote auch komplett ohne Knecht nutzen:

```bash [Terminal]
npx @knecht-works/bote check --fail-on high
```

### Was Bote unterstützt

Bote prüft **PHP (Packagist)** und **JavaScript (npm)** über alle gängigen Paketmanager:

| Paketmanager | Lockfile | Hinweise |
| --- | --- | --- |
| Composer | `composer.lock` | Überspringt Dev-Pakete, beachtet `config.platform` und `audit.ignore` |
| npm | `package-lock.json` | Löst verschachtelte Paketbäume auf |
| pnpm | `pnpm-lock.yaml` | Lockfile-Versionen 5 bis 9 |
| Yarn | `yarn.lock` | Classic und Yarn 2+ |
| Bun | `bun.lock` | Nur Text-Lockfile (binäre `bun.lockb` vorher mit `bun install --save-text-lockfile` umstellen) |

Zusätzlich zu OSV und FriendsOfPHP liest Bote direkt die Security-Advisories und Releases der Hersteller:

- **PHP:** Craft CMS & Commerce, Statamic, Kirby (jeweils samt Plugins), Laravel, Livewire, Filament, Drupal, Symfony, Twig und TYPO3
- **JavaScript:** Nuxt (samt Modulen), Next.js, Vite, Vue und React

Fehlt dein Stack oder eine Quelle? [Öffne ein Issue](https://github.com/knecht-works/bote/issues) oder schick direkt einen PR im [Bote-Repo](https://github.com/knecht-works/bote).

Neben den Lücken selbst baut Bote direkt einen Update-Plan. Er prüft deine Version-Constraints gegen Packagist und npm, zeigt, welche Pakete sich direkt updaten lassen und wo etwas blockiert, und gibt gleich den passenden Update-Befehl aus. Pakete aus privaten Registries wie Satis oder Private Packagist landen als "Needs a manual look" in der Liste, während alles andere normal geplant wird.

Liegt das Frontend in einem eigenen Unterordner, gibst du in den Security-Settings des Projekts einfach den Pfad zum "npm lockfile" an (z. B. `frontend/package-lock.json`) oder übergibst den Ordner in der CLI direkt mit `npx @knecht-works/bote check <dir>`.

## Die Health-Seite

In Knecht hat jedes Projekt jetzt eine eigene Health-Seite, die Stack-Support und Sicherheitslücken an einem Ort zusammenbringt.

![Die Health-Seite eines Projekts mit Support-Karten für Craft CMS, PHP und Node.js, einem Donut-Chart nach Schweregrad und einer filterbaren Tabelle kritischer Sicherheitslücken mit "Fix it"](/assets/health.png)

Ganz oben zeigen Karten deine Framework-, PHP- und Node.js-Versionen samt Support-Status von [endoflife.date](https://endoflife.date). Darunter fasst eine Tabelle alle Sicherheitslücken nach dem jeweiligen Update zusammen oder markiert sie als "Not fixable". Sowohl global als auch pro Projekt kannst du außerdem einstellen, ob npm-Pakete mitgeprüft werden und ab welchem Schweregrad ("Alert from") Knecht warnt.

## Sicherheitslücken beheben

Ein Klick auf "Fix it" auf der Health-Seite startet die Seite samt Datenbank und gibt die Updates an den Agenten weiter. Er aktualisiert die Pakete, führt Migrationen aus, baut die Assets neu und [prüft die Preview im Browser](/updates/agent-browser). Danach öffnet Knecht einen "Security updates"-PR mit den Änderungen und Hinweisen aus den Changelogs.

Wenn du das nicht jedes Mal von Hand anstoßen willst, gibt es für [Workflows](/updates/workflow-engine) jetzt einen Security-Trigger. Er löst aus, sobald Bote eine passende Advisory meldet, mit Filtern für Schweregrad, Fix-Art und Paket-Muster wie `craftcms/*`. Jede Instanz bringt dafür schon den fertigen Workflow "Security updates" mit, der dasselbe macht wie "Fix it".

![Der Trigger-Dialog mit Security als Quelle, zwei Projekten und den Filtern für Schweregrad und Fix-Art](/assets/knecht-trigger-security.png)

Kommt eine weitere Advisory rein, solange noch ein "Security updates"-PR offen ist, macht Knecht keinen zweiten PR auf, der sofort `composer.lock`-Konflikte erzeugt. Stattdessen arbeitet er auf demselben Branch und PR weiter, aktualisiert die Paket-Übersicht und hinterlässt einen kurzen Kommentar mit den neuen Änderungen. Alle Details stehen in den [Docs](/docs/usage/projects#health).

![Ein offener "Security updates"-PR, der durch einen Follow-up-Run aktualisiert wurde, mit erneuerter Paket-Tabelle und dem Kommentar zu den neuen Änderungen](/assets/knecht-security-pr-follow-up.png)
