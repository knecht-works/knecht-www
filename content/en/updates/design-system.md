---
title: "A Design System the Agent Cannot Break"
date: 2026-12-14
tag: Architecture
description: We had a hundred different grays, opacity everywhere and Nuxt UI colors that did not match our own. One token set, 26 lint rules and a short DESIGN.md keep the dashboard in line now.
---

The dashboard grew out of a prototype, and a strict design system just wasn't a priority at the start. That came back to bite us pretty fast. Every new screen came out a little different, and fixing the drift often took more AI babysitting than building the feature itself.

In December we got tired of patching single screens and fixed the root cause instead: one shared token set, 26 lint rules and a short `DESIGN.md`.

![The same workflow page in the Knecht dashboard before (left) and after (right) the design system cleanup](/assets/design-system-comparison.png)

## Where It Went Wrong

The dashboard runs on [Nuxt UI](https://ui.nuxt.com), which comes with its own [semantic colors](https://ui.nuxt.com/docs/getting-started/theme/css-variables) like `bg-elevated` and `text-muted`. We had our own variables alongside them, except the two sets didn't agree at all. The result was a hundred different grays, random font sizes and colors with 17 different opacity modifiers. Our old variables looked like this:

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

One token was even named `--accent-violet`, and it was amber.

With AI, we'd rather spin up a few prototype designs quickly than spend ages polishing one design by hand. That only works if those iterations actually stick to the design guidelines, and ours didn't at all. An agent copies what it sees. Putting "use the semantic tokens" in a prompt does nothing when every second file in the repo ignores it. So we had to clean up the codebase first.

## How We Cleaned It Up

First, we wanted our design guide in code. So we built a simple `/kitchen-sink` page that puts all surfaces, borders, hover states, text levels, badges, alerts, buttons and form controls together on the backgrounds they actually appear on. You get the whole dashboard on one page. That saved our sanity in the next steps.

![The kitchen sink page with a live tuner for the surface tokens, the nested surfaces and borders, and hover and active states on each surface](/assets/kitchen-sink.png)

Once the kitchen sink was up, we cleaned the slop out of the dashboard step by step.

::steps{level="3"}

### One Token Set for Everything

The first step was straightforward: Nuxt UI uses our variables across the board, and nothing else is allowed. If a value doesn't exist yet, we add a global variable instead of sneaking in a one-off.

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

Surfaces now come in four levels: `base` for the canvas, `default` for containers, `elevated` for a box inside a container, and `accented` for small highlights like a tag or a selected option. `--ui-bg-muted` just points to `--ui-bg` so Nuxt UI can't sneak in a fifth level. Text has four levels too, and the type scale runs from `text-xs` to `text-2xl` with clear roles for each size.

Every color with opacity is gone, except on borders. Charts and third-party logos got their own tokens (`--chart-*` and `--brand-*`, named after the company), so a red bar in a chart isn't tied to the error color.

### Rules That Fail the Build

Nobody accidentally ignores a failing linter. So every decision above turned into an [ESLint](https://eslint.org) rule: 26 of them across three local plugins in `eslint/`, split into colors, forms and buttons, and the rest of the design.

Here is the color rule, trimmed down to the part that blocks direct [Tailwind grays](https://tailwindcss.com/docs/colors) like `bg-zinc-800`. It reads every `class` attribute in a Vue template, splits it into single classes, strips variants like `hover:` or `md:`, and checks what's left with a regex:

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

The full rule in the repo checks script strings, hex values, [`color-mix()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix) and opacity modifiers like `/80` the same way, each with its own message. We wire it up in `eslint.config.mjs` as a [local plugin](https://eslint.org/docs/latest/extend/plugins) for the app code:

```js [eslint.config.mjs]
import { neutralTokens } from './eslint/color-rules.mjs'

export default withNuxt({
  files: ['app/**/*.{ts,vue}'],
  plugins: { 'knecht-colors': { rules: { 'neutral-tokens': neutralTokens } } },
  rules: { 'knecht-colors/neutral-tokens': 'error' },
})
```

Since an AI agent isn't looking at the rendered screen, the messages passed to [`context.report()`](https://eslint.org/docs/latest/extend/custom-rules) do the heavy lifting. Every message tells the agent what's wrong and what to use instead. If an agent writes this:

```vue [app/components/ProjectCard.vue]
<template>
  <div class="bg-zinc-800 hover:bg-zinc-700">
    <p class="text-error/80">
      Build failed
    </p>
  </div>
</template>
```

Then `npx eslint .` fails with:

```text [npx eslint .]
app/components/ProjectCard.vue
  2:8  error  Use a semantic neutral token instead of bg-zinc-800               knecht-colors/neutral-tokens
  2:8  error  Use a semantic neutral token instead of hover:bg-zinc-700         knecht-colors/neutral-tokens
  3:8  error  Use a solid color token instead of opacity utility text-error/80  knecht-colors/neutral-tokens
```

That way the agent gets clear feedback on the spot, even without knowing our design system upfront.

Luckily we were already reusing a lot of components. We still found a few spots that needed a proper wrapper, though. Anything that showed up twice became its own component, like `KAlertBanner` or `KModal`, and lint rules make sure nobody reaches for the base components directly:

```js [eslint/design-rules.mjs]
export const noUAlert = forbidComponent('UAlert', 'Use KAlertBanner instead of UAlert.')

export const noUModal = forbidComponent('UModal', 'Use KModal instead of UModal, it sets the width and the footer.')
```

### DESIGN.md

On top of that, we keep a [DESIGN.md](https://github.com/knecht-works/knecht-cloud/blob/main/DESIGN.md) of about 80 lines. Our [`CLAUDE.md`](https://code.claude.com/docs/en/memory) only says: read it before touching UI, run `npx eslint .` afterwards, and fix what fails instead of disabling rules.

`DESIGN.md` covers the reasoning and the taste calls that a linter can't really check:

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

To see if `DESIGN.md` actually helped, we ran a small eval: we wrote three versions of different lengths, had the agent build the same UI page with each one, and compared the results. The longer versions didn't bring any measurable improvement, so we kept the shortest one. Pretty similar to what Anthropic saw when they [cut over 80% of the Claude Code system prompt](https://claude.dev/blog/unhobbling-agent-harnesses/).

::

## What We Get Out of It

When an agent builds a new screen now, it gets the same feedback a reviewer would give, just in seconds and without anyone babysitting it. It reads `DESIGN.md`, writes the screen, runs the linter and fixes whatever comes back. That should save us a lot of time on UI work going forward.

Nice side effect: because every color in the dashboard now comes from a single set of variables, including everything Nuxt UI renders, adding a new theme is just a few lines in `main.css`. Knecht ships with a dark theme today, so a light theme or custom team themes are now just another set of variables.

We are hyped!
