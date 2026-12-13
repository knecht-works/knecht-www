---
name: update-style
description: Write, revise, or translate Knecht update posts in content/en/updates/ and content/de/updates/. Defines language, voice, tone, anti-AI-slop rules, and update post conventions.
---

# Knecht Update Posts: Language & Tone

Single style guide for "Building in Public" updates in `content/en/updates/` and `content/de/updates/`.

## Audience & Voice

Readers are developers in agencies. Assume they know GitHub, Composer, and DDEV, not Knecht internals. Briefly explain or link Knecht terms (`run`, `sandbox`, `trigger`, `follow-up`, `action`) on first use. Workflow steps are always **actions**, never blocks.

- **Devlog, not pitch or tutorial.** Write like a developer telling a teammate what broke, what we tried, and what stuck.
- **Stay in "we" mode.** Tell our story from start to finish. Do not suddenly flip into preachy tutorial mode ("you have to measure it", "this is called an eval"). Show what we actually did instead of lecturing the reader.
- **Keep it human and plainspoken.** Everyday words (`use`, `start`, `pick` over `utilize`, `initiate`, `opt for`) and natural English contractions (`wasn't`, `didn't`, `we'd`, `can't`) remove stiffness immediately. Casual lines like "that came back to bite us", "saved our sanity", "AI babysitting", or "We are hyped!" fit well when earned.
- **Candid without drama.** State mistakes, limits, and tradeoffs plainly. No fake surprise, no patting ourselves on the back for being honest, and no cheap shots at other tools.
- **Show, don't narrate.** Put a real snippet, broken token, or lint output on the page and explain *why* it matters instead of restating every line of code in prose.
- **Exact UI labels.** Put UI labels in quotes (`"Start session"`, `"Terminal"`). Keep them in English in both EN and DE, because the dashboard UI is English.

## Structure & Headings

Start directly with 2 to 4 sentences on what happened and why it matters (no intro heading). Headings build the TOC, so keep them short (2 to 5 words), grounded, and without colons or full sentences.

- **Case:** Title Case in English (`Where It Went Wrong`, `How We Cleaned It Up`, `What We Get Out of It`), normal capitalization in German (`Wo es geklemmt hat`, `Wie wir aufgeräumt haben`, `Was wir davon haben`).
- **Avoid AI-essay headings:** `Realization`, `The Challenge`, `Building Guardrails`, `What This Makes Possible`, `What This Unlocks`, `Key Takeaways`.

## Anti-Slop Rules

Cut these patterns on sight:

1. **Meta-introductions.** Never announce the post's structure ("This post explains what was wrong and the three pieces that keep it right."). Jump straight into the problem and what we changed.
2. **Thought-leadership openers and buzzwords.** No "In the new world of AI...", "guardrails", "leverage", "gamechanger", "unlock", or "human in the loop". Say the concrete thing instead.
3. **Stacked mic-drop one-liners.** One short standalone sentence can land well; putting one at the start or end of every section ("So we had to fix the codebase.", "A rule in the linter is a fact.", "An AI agent does not see in the usual sense.") screams LLM. Fold conclusions naturally into the paragraph.
4. **"Not X, Y" antithesis crutches.** Avoid leaning on "We stopped doing X and did Y instead" or "It's not about X, it's about Y" to sound punchy.
5. **Robotic lists in prose.** Don't repeat "every X, every Y, every Z..." across a whole sentence. Use a plain unordered list (no bold prefixes like `**RAM:**`) only for truly parallel facts.
6. **Patronizing definitions and bolted-on name-drops.** Never pause to define basic terms like a textbook ("This is called an eval."). Weave external references in casually when they genuinely connect.
7. **Tautologies and filler wrap-ups.** Don't say the same thing twice ("speed up UI development so we can move faster").
8. **No em-dashes or en-dashes, ever.** Use commas, colons, parentheses, or two sentences.

## Before and After

| Avoid (AI slop / stiff) | Prefer (natural devlog) |
| --- | --- |
| This post explains what was wrong and the three pieces that keep it right. | In December we got tired of patching single screens and fixed the root cause instead: one shared token set, 26 lint rules and a short `DESIGN.md`. |
| In the new world of AI, we find it more effective to iterate on several prototype designs... | With AI, we'd rather spin up a few prototype designs quickly than spend ages polishing one design by hand. |
| A rule in the linter is a fact. | Nobody accidentally ignores a failing linter. |
| An AI agent does not see in the usual sense. | Since an AI agent isn't looking at the rendered screen, the lint messages do the heavy lifting. |
| To know whether a `DESIGN.md` works, you have to measure it. ... This is called an eval. | To see if `DESIGN.md` actually helped, we ran a small eval: we wrote three versions of different lengths, had the agent build the same UI page with each one, and compared the results. |

## Bilingual Style (EN and DE)

Every update lives at `content/en/updates/<slug>.md` and `content/de/updates/<slug>.md` with the exact same English kebab-case slug, same section structure, same heading count, and same media placement.

- **Write each language natively.** Never translate English phrasing word-for-word into German (Übersetzungsdeutsch):
  - Avoid: `Design-System brechen`, `jedes neue Stück UI`, `verstreute Schriftgrößen`, `rohe Grautöne`, `Ermessensentscheidungen`, `die es jetzt richtig halten`, `ohne Menschen dazwischen`.
  - Prefer: `Design-System kaputtmachen`, `jeder neue Screen`, `wild gewürfelte Schriftgrößen`, `direkte Tailwind-Grautöne`, `Gefühlssachen / Abwägungen`, `halten das Dashboard sauber`, `ohne dass jemand daneben sitzen muss`.
- **Match energy and facts across both versions.** If a personal line works in EN ("saved our sanity"), write an equally natural DE line ("hat uns echt die Nerven gerettet") instead of dropping it. Keep numbers consistent across prose, code, and alt texts.
- **Keep English clear for European devs.** Short sentences, one main thought per sentence. Don't copy nested German sentence structures into English. Product terms stay lowercase in EN prose (`a run`, `the sandbox`).
- **Locale formats:** EN uses `0.5`, `1,000`, `July 2026`. DE uses `0,5`, `1.000`, `Juli 2026`.

## Repo Conventions

- **Frontmatter:** `title` (no trailing period), `date` (`YYYY-MM-DD`, identical in EN/DE), `tag`, `description` (1 to 2 sentences).
- **Tags (closed set, EN / DE):** `Architecture` / `Architektur`, `Project` / `Projekt`, `Engine`, `Security`, `Performance`, `Setup`, `Beta`, `Dashboard`.
- **MDC components:** `::note` for side notes, `::steps{level="3"}` (with `###` inside) for ordered steps, `::update-video{src="/assets/name.mp4" caption="..."}` for short mp4/webm demos, `::update-youtube{id="..." title="..." caption="..."}` for YouTube. Never use `::field-group`.
- **Media & links:** Store assets in `/public/assets/` and reference them as `/assets/name.png` with descriptive alt text. Link other updates as `/updates/<slug>` (no locale prefix). Keep tables link-free.
- **Facts:** Verify technical claims, UI capabilities, and numbers against `knecht-cloud` (`git log`, docs) rather than guessing. Check external URLs before linking.

## Final Polish Pass

Before finishing, do one quick pass over both files:

1. **Read-aloud test:** Would you actually say this sentence to a teammate? If it sounds like LinkedIn, a press release, or a textbook, rewrite it.
2. **Rhythm check:** Vary sentence lengths and break up repeated connectors (`..., and ...` three times in a row) or repeated words in adjacent sentences.
3. **One-liners:** Keep at most one or two standalone single-sentence paragraphs in the whole post.
4. **Sanity check:** No em-dashes or en-dashes, no clipped sentences, matching heading/MDC/link counts between EN and DE.
