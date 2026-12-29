import { readdirSync } from 'node:fs'

// Docs group folders (2.setup) have no page of their own. /docs and every
// group URL redirect to the first page inside, derived from the content tree
// so new groups are covered without touching this file.
const docsRedirects = (() => {
  const root = 'content/en/docs'
  const byOrder = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
  const slug = (name: string) => name.replace(/^\d+\./, '').replace(/\.md$/, '')
  const groups = readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort(byOrder)
  const redirects: Record<string, string> = {}
  for (const group of groups) {
    const first = readdirSync(`${root}/${group}`).filter(name => name.endsWith('.md')).sort(byOrder)[0]
    if (first) {
      redirects[`/docs/${slug(group)}`] = `/docs/${slug(group)}/${slug(first)}`
    }
  }
  redirects['/docs'] = Object.values(redirects)[0]!
  return redirects
})()

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/content',
    '@nuxt/image',
    '@nuxt/ui',
    '@nuxtjs/seo',
    'nuxt-llms',
    '@comark/nuxt',
    'motion-v/nuxt',
    '@nuxtjs/i18n'
  ],

  devtools: {
    enabled: true
  },

  app: {
    pageTransition: false,
    layoutTransition: false,

    head: {
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon/favicon-96x96.png', sizes: '96x96' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon/favicon.svg' },
        { rel: 'shortcut icon', href: '/favicon/favicon.ico' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/favicon/apple-touch-icon.png' },
        { rel: 'manifest', href: '/favicon/site.webmanifest' }
      ],
      meta: [
        { name: 'apple-mobile-web-app-title', content: 'Knecht' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  site: {
    url: process.env.NUXT_SITE_URL || 'https://knecht.works',
    name: 'Knecht',
    defaultLocale: 'en'
  },

  content: {
    experimental: {
      sqliteConnector: 'native'
    }
  },

  mdc: {
    highlight: {
      noApiRoute: false,
      langs: ['js', 'jsx', 'json', 'ts', 'tsx', 'vue', 'css', 'html', 'bash', 'md', 'mdc', 'yaml', 'php']
    }
  },

  ui: {
    colorMode: false,
    experimental: {
      componentDetection: true
    }
  },

  runtimeConfig: {
    resendApiKey: '',
    anthropicApiKey: '',
    assistantModel: 'claude-sonnet-5',
    // Optional: raises the GitHub API rate limit for /api/github.
    githubToken: '',
    // Admin notification on new signups. Empty disables the notification.
    adminNotifyEmail: '',
    // Must be a verified Resend sender domain.
    adminNotifyFrom: 'Knecht <news@knecht.works>',
    // Optional: ID of a published Resend template. Empty falls back to the
    // plain inline mail built in the handler.
    adminNotifyTemplateId: ''
  },

  routeRules: {
    // Not prerendered, so the redirects land in Cloudflare's _redirects
    // instead of empty static files.
    ...Object.fromEntries(Object.entries(docsRedirects).map(([from, to]) => [
      from,
      { redirect: { to, statusCode: 301 }, prerender: false }
    ])),
    '/_ipx/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
    // Long-lived cache for static assets. Filenames are stable, so bump the name
    // (or add ?v=) when you replace an asset, otherwise returning visitors keep
    // the cached version for up to a year.
    '/assets/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
    // Nitro's cloudflare-pages preset writes these into the generated _headers file.
    '/**': {
      headers: {
        'X-Frame-Options': 'SAMEORIGIN',
        'Content-Security-Policy': 'frame-ancestors \'self\'',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
      }
    }
  },

  compatibilityDate: '2025-01-15',

  nitro: {
    preset: process.env.CF_PAGES ? 'cloudflare-pages' : undefined,
    cloudflare: {
      pages: {
        routes: {
          // Nitro auto-generates one _routes.json exclude rule per prerendered
          // file and silently truncates the list at Cloudflare's limit of 100.
          // Truncated paths then hit the worker, which cannot query Nuxt
          // Content and returns 404. These wildcards keep the list small so
          // every prerendered page and asset is served statically.
          exclude: [
            '/_ipx/*',
            '/__nuxt_content/*',
            '/assets/*',
            '/favicon/*',
            '/styleguide/*',
            '/raw/*',
            '/updates/*',
            '/docs/*',
            '/datenschutz/*',
            '/impressum/*',
            '/de',
            '/de/*'
          ]
        }
      }
    },
    compressPublicAssets: { gzip: true, brotli: true },
    prerender: {
      crawlLinks: true,
      failOnError: true,
      // Emit flat files (updates.html) instead of updates/index.html. With
      // subfolder output Cloudflare Pages 308-redirects every canonical URL
      // (/updates -> /updates/), which Google Search Console reports as a
      // redirect error. Flat files serve the canonical URLs with a direct 200.
      autoSubfolderIndex: false,
      // Entry points per locale. The German tree is not reachable from the
      // English pages, so crawlLinks alone would never find it.
      routes: [
        // Without a top-level 404.html Cloudflare Pages treats the site as an
        // SPA and answers unknown static paths with the homepage and a 200.
        '/404.html',
        '/',
        // Entry point for the docs crawl, /docs itself only redirects here.
        docsRedirects['/docs']!,
        '/updates',
        '/updates/rss.xml',
        '/impressum',
        '/datenschutz',
        '/brand',
        '/de',
        '/de/updates',
        '/de/updates/rss.xml',
        '/de/impressum',
        '/de/datenschutz',
        '/de/brand'
      ]
    }
  },

  vite: {
    optimizeDeps: {
      include: [
        '@ai-sdk/vue',
        '@comark/vue',
        '@unhead/schema-org/vue',
        '@vue/devtools-core',
        '@vue/devtools-kit',
        '@vueuse/core',
        'ai'
      ]
    }
  },

  hooks: {
    // three.js is only needed for the desktop mascot, so phones should not prefetch it.
    'build:manifest': (manifest) => {
      for (const [key, chunk] of Object.entries(manifest)) {
        if (!key.includes('utils/mascot')) continue
        chunk.prefetch = false
        for (const dep of chunk.imports ?? []) {
          if (manifest[dep]) manifest[dep].prefetch = false
        }
      }
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  fonts: {
    defaults: {
      subsets: ['latin'],
      preload: true
    }
  },

  i18n: {
    baseUrl: process.env.NUXT_SITE_URL || 'https://knecht.works',
    locales: [
      { code: 'en', name: 'English', language: 'en', dir: 'ltr', file: 'en.json' },
      { code: 'de', name: 'Deutsch', language: 'de', dir: 'ltr', file: 'de.json' }
    ],
    strategy: 'prefix_except_default',
    defaultLocale: 'en',
    // No automatic redirect. Every URL always serves the language it promises,
    // AppLocaleNotice offers the other one when the browser prefers it.
    detectBrowserLanguage: false
  },

  image: {
    // `ipxStatic` only transforms at build/prerender time (correct for the
    // Cloudflare Pages deploy, which has no sharp runtime). In dev there is no
    // `/_ipx/` handler, so use on-demand `ipx` there to preview optimized images.
    provider: process.env.NODE_ENV === 'development' ? 'ipx' : 'ipxStatic',
    quality: 78,
    // With a quality, sharp saves PNG as a 256 color palette, which breaks the colors of screenshots.
    ipx: { modifiers: { format: 'webp' } },
    ipxStatic: { modifiers: { format: 'webp' } }
  },

  llms: {
    domain: 'https://knecht.works',
    title: 'Knecht',
    description: 'Knecht is a self-hostable orchestration tool that connects to your GitHub repos and uses workflows to boot up complete projects so that agents can fix and test in functional environments.',
    full: {
      title: 'Knecht - Full website content',
      description: 'The complete content of the Knecht website as a single document.'
    },
    sections: [
      {
        title: 'Docs',
        description: 'Product documentation.',
        contentCollection: 'docs_en',
        contentFilters: [
          { field: 'extension', operator: '=', value: 'md' }
        ]
      },
      {
        title: 'Legal (EN)',
        description: 'Legal pages',
        contentCollection: 'pages_en',
        contentFilters: [
          { field: 'extension', operator: '=', value: 'md' }
        ]
      },
      {
        title: 'Updates (EN)',
        description: 'Building-in-public update articles.',
        contentCollection: 'updates_en',
        contentFilters: [
          { field: 'extension', operator: '=', value: 'md' }
        ]
      },
      {
        title: 'Legal (DE)',
        description: 'Legal pages, German.',
        contentCollection: 'pages_de',
        contentFilters: [
          { field: 'extension', operator: '=', value: 'md' }
        ]
      },
      {
        title: 'Updates (DE)',
        description: 'Building-in-public update articles, German.',
        contentCollection: 'updates_de',
        contentFilters: [
          { field: 'extension', operator: '=', value: 'md' }
        ]
      }
    ]
  },

  ogImage: {
    zeroRuntime: true,
    // The prerenderer requests every OG image at once and the renderer works
    // through them one by one. Queue time counts against this timeout, so the
    // 15 s default fails the build once the site has a few dozen pages.
    security: { renderTimeout: 120_000 }
  },

  robots: {
    groups: [
      // Opt out of AI training crawlers while keeping AI search/assistant crawlers allowed.
      { userAgent: ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'], disallow: ['/'] }
    ]
  },

  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'Knecht',
      logo: '/favicon/web-app-manifest-512x512.png',
      sameAs: [
        'https://github.com/knecht-works',
        'https://x.com/knechtWorks',
        'https://www.linkedin.com/company/knecht-works',
        'https://dev-null.sh/@knecht-works'
      ]
    }
  },

  sitemap: {
    sources: ['/api/__sitemap__/urls']
  }
})
