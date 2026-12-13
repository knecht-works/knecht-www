---
title: "Ein Design-System, das der Agent nicht kaputtmachen kann"
date: 2026-12-14
tag: Architektur
description: Wir hatten hundert verschiedene Grautöne, überall Opacity und Nuxt-UI-Farben, die nicht zu unseren eigenen passten. Ein gemeinsames Token-Set, 26 Lint-Regeln und eine kurze DESIGN.md halten das Dashboard jetzt sauber.
---

Das Dashboard ist aus einem Prototyp gewachsen, und ein strenges Design-System war uns am Anfang schlicht nicht so wichtig. Das hat sich ziemlich schnell gerächt. Jeder neue Screen sah ein bisschen anders aus, und das wieder geradezuziehen hat oft mehr Zeit für AI-Babysitting gefressen als das Feature selbst.

Im Dezember hatten wir genug vom Nachbessern einzelner Screens und haben das Problem einmal richtig an der Wurzel gepackt: ein gemeinsames Token-Set, 26 Lint-Regeln und eine kurze `DESIGN.md`.

![Dieselbe Workflow-Seite im Knecht-Dashboard vor (links) und nach (rechts) dem Aufräumen des Design-Systems](/assets/design-system-comparison.png)

## Wo es geklemmt hat

Das Dashboard läuft auf [Nuxt UI](https://ui.nuxt.com), das eigene [semantische Farben](https://ui.nuxt.com/docs/getting-started/theme/css-variables) wie `bg-elevated` oder `text-muted` mitbringt. Wir hatten daneben noch unsere eigenen Variablen, nur passten die beiden Sets nicht zusammen. Heraus kamen hundert verschiedene Grautöne, wild gewürfelte Schriftgrößen und Farben mit 17 verschiedenen Opacity-Modifiern. Unsere alten Variablen sahen so aus:

```css [main.css]
:root {
  --surface-muted: oklch(0.142 0 0);
  --surface-elevated: #18181b;
  --surface-inset: #09090b;
  --surface-glass: rgba(255, 255, 255, 0.04);
  --primary-muted: color-mix(in oklab, #b7f8a2 12%, transparent);
  --accent-violet: #fcc46e;
}
```

Ein Token hieß sogar `--accent-violet` und war einfach amber.

Mit KI werfen wir lieber schnell ein paar Prototyp-Designs zusammen, statt ewig von Hand an einem einzelnen Entwurf zu feilen. Dafür müssen sich die Entwürfe aber an unsere Design-Vorgaben halten, und genau das hat überhaupt nicht geklappt. Ein Agent kopiert nun mal, was er vorfindet. "Nutze die semantischen Tokens" in den Prompt zu schreiben bringt nichts, wenn jede zweite Datei im Repo sich selbst nicht daran hält. Also mussten wir erst mal die Codebase aufräumen.

## Wie wir aufgeräumt haben

Als Erstes brauchten wir einen Design-Guide direkt als Code. Dafür haben wir eine einfache `/kitchen-sink`-Seite angelegt. Dort liegen alle Surfaces, Borders, Hover-States, Textstufen, Badges, Alerts, Buttons und Formularelemente einmal gebündelt auf den jeweiligen Hintergründen. Man sieht das ganze Dashboard auf einen Blick. Das hat uns bei den nächsten Schritten echt die Nerven gerettet.

![Die Kitchen-Sink-Seite mit einem Live-Tuner für die Surface-Tokens, den verschachtelten Surfaces und Borders und den Hover- und Active-States auf jeder Surface](/assets/kitchen-sink.png)

Als die Kitchen Sink stand, haben wir den Slop Schritt für Schritt aus dem Dashboard geworfen.

::steps{level="3"}

### Ein Token-Set für alles

Der erste Schritt war simpel: Nuxt UI nutzt ab jetzt komplett unsere Variablen, und daneben ist nichts mehr erlaubt. Fehlt uns ein Wert, legen wir eine neue globale Variable an, statt irgendwo schnell einen Sonderfall reinzuschreiben.

```css [main.css]
:root, .dark {
  --ui-bg-base: #000000;
  --ui-bg: oklch(0.142 0 0);
  --ui-bg-muted: var(--ui-bg);
  --ui-bg-elevated: #111113;
  --ui-bg-hover: #1a1a1d;
  --ui-bg-accented: #232327;

  --text-highlighted: #ffffff;
  --text-default: #e4e4e7;
  --text-muted: #a1a1aa;
  --text-dimmed: #71717a;
  --ui-text: var(--text-default);
  --ui-text-muted: var(--text-muted);

  --status-error: #ff6166;
  --status-error-bg: #3c1618;
}
```

Surfaces gibt es jetzt in vier Stufen, jede für genau einen Zweck: `base` ist der Hintergrund, `default` ein Container, `elevated` eine Box im Container und `accented` eine kleine Hervorhebung wie ein Tag oder eine aktive Auswahl. `--ui-bg-muted` zeigt einfach auf `--ui-bg`, damit Nuxt UI keine fünfte Stufe reinmogelt. Beim Text gibt es ebenfalls vier Stufen, und die Schriftgrößen reichen von `text-xs` bis `text-2xl` mit klaren Rollen.

Alle Farben mit Opacity sind rausgeflogen, außer bei Borders. Charts und Drittanbieter-Logos haben eigene Tokens bekommen (`--chart-*` und `--brand-*`, benannt nach der jeweiligen Firma), damit ein roter Balken im Chart nicht die Error-Farbe nutzt.

### Regeln, die den Build stoppen

Was im Linter steht, kann niemand aus Versehen ignorieren. Deshalb ist jede unserer Design-Entscheidungen als [ESLint](https://eslint.org)-Regel gelandet: 26 Stück in drei lokalen Plugins unter `eslint/`, aufgeteilt in Farben, Formulare und Buttons sowie den Rest des Designs.

Hier ist die Farbregel, gekürzt auf den Teil, der direkte [Tailwind-Grautöne](https://tailwindcss.com/docs/colors) wie `bg-zinc-800` verbietet. Sie schaut sich jedes `class`-Attribut im Vue-Template an, zerlegt es in einzelne Klassen, streicht Varianten wie `hover:` oder `md:` weg und prüft den Rest per Regex:

```js [eslint/color-rules.mjs]
const RAW_NEUTRAL_PALETTE = /^(?:bg|text|border|ring|divide|outline|fill|stroke)-(?:zinc|neutral|gray|slate|stone)-(?:\d+|\[)/

function findIssues(value) {
  const issues = []
  for (const raw of value.split(/\s+/)) {
    const token = stripVariants(raw)
    if (RAW_NEUTRAL_PALETTE.test(token)) {
      issues.push(`Use a semantic neutral token instead of ${raw}.`)
    }
  }
  return issues
}

export const neutralTokens = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      'VAttribute[directive=false]'(node) {
        if (node.key.name !== 'class') return
        for (const message of findIssues(node.value?.value ?? '')) {
          context.report({ node, message })
        }
      },
    })
  },
}
```

Die komplette Regel prüft genauso auch Strings im Script, Hex-Werte, [`color-mix()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix) und Opacity-Modifier wie `/80`, jeweils mit eigener Meldung. Eingebunden wird sie einfach in der `eslint.config.mjs` als [lokales Plugin](https://eslint.org/docs/latest/extend/plugins) für den App-Code:

```js [eslint.config.mjs]
import { neutralTokens } from './eslint/color-rules.mjs'

export default withNuxt({
  files: ['app/**/*.{ts,vue}'],
  plugins: { 'knecht-colors': { rules: { 'neutral-tokens': neutralTokens } } },
  rules: { 'knecht-colors/neutral-tokens': 'error' },
})
```

Weil ein KI-Agent sich den fertigen Screen nicht einfach anschaut, kommt es auf die Fehlermeldungen an, die wir über [`context.report()`](https://eslint.org/docs/latest/extend/custom-rules) ausgeben. Jede Meldung sagt direkt, was falsch ist und was stattdessen rein soll. Schreibt der Agent zum Beispiel das hier:

```vue [app/components/ProjectCard.vue]
<template>
  <div class="bg-zinc-800 hover:bg-zinc-700">
    <p class="text-error/80">
      Build failed
    </p>
  </div>
</template>
```

Dann bricht `npx eslint .` so ab:

```text [npx eslint .]
app/components/ProjectCard.vue
  2:8  error  Use a semantic neutral token instead of bg-zinc-800               knecht-colors/neutral-tokens
  2:8  error  Use a semantic neutral token instead of hover:bg-zinc-700         knecht-colors/neutral-tokens
  3:8  error  Use a solid color token instead of opacity utility text-error/80  knecht-colors/neutral-tokens
```

So bekommt der Agent direkt brauchbares Feedback, auch wenn er unser Design-System gar nicht im Kopf hat.

Komponenten haben wir schon vorher viel wiederverwendet (Gott sei Dank!). Ein paar wiederkehrende Baustellen wollten wir aber noch sauber bündeln: Alles, was zweimal auftauchte, bekam eine eigene Komponente wie `KAlertBanner` oder `KModal`, und die passenden Lint-Regeln sorgen dafür, dass niemand mehr die Basis-Komponenten direkt nutzt:

```js [eslint/design-rules.mjs]
export const noUAlert = forbidComponent('UAlert', 'Use KAlertBanner instead of UAlert.')

export const noUModal = forbidComponent('UModal', 'Use KModal instead of UModal, it sets the width and the footer.')
```

### DESIGN.md

Dazu kommt eine [DESIGN.md](https://github.com/knecht-works/knecht-cloud/blob/main/DESIGN.md) mit rund 80 Zeilen. In unserer [`CLAUDE.md`](https://code.claude.com/docs/en/memory) steht nur noch: Lies sie, bevor du UI anfasst, lass danach `npx eslint .` laufen und fix die Fehler, statt Regeln abzuschalten.

In der `DESIGN.md` stehen die Gründe und alles, wofür man Gefühl statt einer Lint-Regel braucht:

```md [DESIGN.md]
# Design

How the Knecht dashboard looks and behaves.

## Principles

- **Calm and dense.** The UI is neutral by default. Color is reserved for status, the primary action, charts and third-party brands.
- **UI that cannot drift.** A pattern that shows up twice is a component. Look for the component before writing markup.
- **Simple components by default.** Components take few props and use fixed values. A new prop needs a real second use, not a guess.

## Hover and active

- Large cards hover with a brighter border only, and their icon box stays as it is.
- Bare icons get no fill, only brighter text.
- Active is the hover state that stays.
- Text brightens one step on hover and one more when active.

```

Um zu prüfen, ob die `DESIGN.md` wirklich hilft, haben wir ein kleines Eval gefahren: drei unterschiedlich lange Versionen geschrieben, den Agent mit jeder dieselbe UI-Seite bauen lassen und am Ende die beste behalten. Die längeren Fassungen haben keinen messbaren Vorteil gebracht, also blieb die kürzeste. Ähnlich wie bei Anthropic, als sie [über 80 % des System-Prompts von Claude Code gestrichen haben](https://claude.dev/blog/unhobbling-agent-harnesses/).

::

## Was wir davon haben

Wenn ein Agent heute einen neuen Screen baut, bekommt er dasselbe Feedback wie im Review, nur in ein paar Sekunden und ohne dass jemand daneben sitzen muss. Er liest die `DESIGN.md`, schreibt den Code, lässt den Linter laufen und bügelt die Fehler direkt selbst aus. Das spart uns im Alltag ordentlich Zeit bei der UI-Entwicklung.

Ein schöner Nebeneffekt: Weil wirklich jede Farbe im Dashboard jetzt aus einem Variablen-Set kommt, inklusive allem von Nuxt UI, braucht ein neues Theme nur noch ein paar Zeilen in der `main.css`. Aktuell gibt es Knecht nur im Dark Mode, aber ein Light Mode oder eigene Team-Themes sind damit nur noch eine Frage neuer Variablen.

Wir sind hyped!
