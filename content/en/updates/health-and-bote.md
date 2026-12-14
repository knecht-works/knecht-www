---
title: Security Updates With Bote and the Health Page
date: 2026-12-15
tag: Security
description: Since version 0.24, every project has a Health page showing stack support and known security issues. The data comes from Bote, our own open source collector.
---

Security updates were one of the main reasons we started building Knecht in the first place. When you look after a lot of client sites, it's way too easy to miss a PHP version going EOL or a package with a fresh security fix. Since [version 0.24](https://github.com/knecht-works/knecht-cloud/releases/tag/v0.24.0), every project in Knecht has a Health page to keep track of both. And when something needs attention, Knecht can run the update and open a PR for you.

The security data comes from [Bote](https://github.com/knecht-works/bote), a small open source collector we built for this.

## Why We Built Bote

At first we just wanted to pull from the usual sources: the [GitHub Advisory Database](https://github.com/advisories), [OSV](https://osv.dev), and [FriendsOfPHP](https://github.com/FriendsOfPHP/security-advisories), which powers `composer audit`. For agency PHP stacks, though, they all have the same gap. Craft, Statamic, and Kirby usually publish advisories in their own repos or changelogs first, and plenty of them never get a CVE or show up in the global databases.

<!-- TODO(samuel): verify the numbers from the research in the "Auto-Patching Critical/High Vulns" thread before publishing -->
When we checked advisories for Craft, Statamic, Kirby, Laravel, and Filament since 2025, a huge chunk was simply missing from GitHub, OSV, and Packagist. Existing update bots didn't really fit either. [Dependabot](https://docs.github.com/en/code-security/dependabot) can't run `craft up` or check a live preview, and [Renovate](https://github.com/renovatebot/renovate) would duplicate the sessions and PRs Knecht already manages. What we actually needed was clean data, so we built Bote.

## How Bote Works

Bote is MIT-licensed and bundles the collector server, an npm library, and a CLI in one package. Our public instance runs at [bote.knecht.works](https://bote.knecht.works), free to use with no account or API key.

::note
If you don't want to depend on our server, the repo comes with a Docker Compose setup so you can self-host it and point the CLI (`--url`) or Knecht (`BOTE_URL`) at your own instance.
::

The collector polls core framework repos every 5 minutes, OSV every 10 minutes, and plugin ecosystems and changelogs once an hour. It deduplicates everything into a read-only feed available as JSON with ETag, SSE, and RSS. Matching always happens locally against your lockfiles, so our server never sees what packages your projects use.

You can also run Bote completely without Knecht:

```bash [Terminal]
npx @knecht-works/bote check --fail-on high
```

### What It Supports

Bote checks **PHP (Packagist)** and **JavaScript (npm)** across the usual package managers:

| Package manager | Lockfile | Notes |
| --- | --- | --- |
| Composer | `composer.lock` | Skips dev packages, respects `config.platform` and `audit.ignore` |
| npm | `package-lock.json` | Resolves nested package trees |
| pnpm | `pnpm-lock.yaml` | Lockfile versions 5 to 9 |
| Yarn | `yarn.lock` | Classic and Yarn 2+ |
| Bun | `bun.lock` | Text lockfile only (migrate binary `bun.lockb` via `bun install --save-text-lockfile`) |

On top of OSV and FriendsOfPHP, Bote pulls straight from vendor advisories and security releases:

- **PHP:** Craft CMS & Commerce, Statamic, Kirby (including plugins), Laravel, Livewire, Filament, Drupal, Symfony, Twig, and TYPO3
- **JavaScript:** Nuxt (including modules), Next.js, Vite, Vue, and React

Missing a framework or source? [Open an issue](https://github.com/knecht-works/bote/issues) or send a PR to the [Bote repo](https://github.com/knecht-works/bote).

Bote also builds an update plan for every finding. It checks your version constraints against Packagist and npm, shows what can be updated directly and what's blocked, and prints the update command to run. Packages from private registries like Satis or Private Packagist get flagged as "Needs a manual look", while everything else is planned as usual.

If your frontend lives in a subfolder, set the "npm lockfile" path in the project's Security settings (for example `frontend/package-lock.json`), or pass the folder straight to the CLI with `npx @knecht-works/bote check <dir>`.

## The Health Page

In Knecht, every project now has its own Health page that brings stack support and security advisories together in one place.

![The Health page of a project, showing support cards for Craft CMS, PHP, and Node.js, a severity breakdown donut, and a filterable table of critical security issues with Fix it](/assets/health.png)

At the top, cards show your framework, PHP, and Node.js versions with their support status from [endoflife.date](https://endoflife.date). Below that, a table groups security issues by the update that fixes them, or marks them as "Not fixable". Both globally and per project, you can also configure whether npm packages are checked and set the severity threshold ("Alert from").

## Fixing Security Issues

Clicking "Fix it" on the Health page boots the site with its database and hands the updates to the agent. It updates the packages, runs migrations, rebuilds assets, and checks the site in the browser to [verify the preview](/updates/agent-browser). When everything looks good, Knecht opens a "Security updates" PR with the changes and changelog notes.

If you don't want to kick that off by hand, [workflows](/updates/workflow-engine) now have a Security trigger that fires as soon as Bote publishes a matching advisory, with filters for severity, fix kind, and package patterns like `craftcms/*`. Every instance ships with a built-in "Security updates" workflow that mirrors "Fix it".

![The trigger dialog with Security as source, two projects, and the conditions for severity and fix kind](/assets/knecht-trigger-security.png)

If another advisory arrives while a "Security updates" PR is still open, Knecht doesn't open a second PR that fights over `composer.lock`. It continues on the same branch and PR, updates its package summary, and leaves a follow-up comment with what was added. All details are in the [docs](/docs/usage/projects#health).

![An open "Security updates" pull request updated by a follow-up run, with the refreshed package table and a comment listing what the new run added](/assets/knecht-security-pr-follow-up.png)
