// Build-time SEO for a client-rendered SPA:
//  * rewrites the <head> SEO block of dist/index.html for the home page
//  * emits dist/<tool>/index.html for every tool with its own title, description,
//    canonical, Open Graph and JSON-LD, plus crawlable static content in #app
//    (Vue replaces it on mount)
//  * emits dist/sitemap.xml and dist/robots.txt
//  * fails the build if staticwebapp.config.json has no rewrite for a tool, so
//    tool URLs keep serving their pre-rendered page on Azure Static Web Apps
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import type { OutputAsset } from 'rollup'
import type { Plugin } from 'vite'
import { absoluteUrl, homeMeta, PRIVACY_BLURB, SITE_NAME, toolMeta, type PageMeta, type SeoTool } from '../src/seoMeta'

const root = fileURLToPath(new URL('..', import.meta.url))
const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function renderHead(meta: PageMeta) {
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const url = absoluteUrl(meta.path)
  const lines = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<meta name="keywords" content="${escapeHtml(meta.keywords.join(', '))}">`,
    `<meta name="robots" content="${meta.robots}">`,
    `<link rel="canonical" href="${url}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    '<meta property="og:locale" content="en_GB">',
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    '<meta name="twitter:card" content="summary">',
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
  ]
  if (meta.jsonLd) lines.push(`<script id="seo-jsonld" type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`)
  return lines.map((line) => `    ${line}`).join('\n')
}

const toolLink = (tool: SeoTool) => `<li><a href="${tool.path}">${escapeHtml(tool.name)}</a> - ${escapeHtml(tool.description)}</li>`

function renderHomeBody(tools: SeoTool[]) {
  const categories = [...new Set(tools.map((tool) => tool.category))]
  const sections = categories.map((category) => `<h2>${escapeHtml(category)}</h2><ul>${tools.filter((tool) => tool.category === category).map(toolLink).join('')}</ul>`).join('')
  return `<main><h1>${SITE_NAME}: free, private developer tools</h1><p>${escapeHtml(PRIVACY_BLURB)}</p>${sections}</main>`
}

function renderToolBody(tool: SeoTool, tools: SeoTool[]) {
  const related = tools.filter((other) => other.category === tool.category && other.id !== tool.id)
  return `<main><h1>${escapeHtml(tool.name)}</h1><p>${escapeHtml(tool.description)} ${escapeHtml(PRIVACY_BLURB)}</p><p><a href="/">All developer tools</a></p>${related.length ? `<h2>Related tools</h2><ul>${related.map(toolLink).join('')}</ul>` : ''}</main>`
}

function renderPage(template: string, meta: PageMeta, body: string) {
  const html = template.replace(/ *<!-- seo:start[\s\S]*?<!-- seo:end -->/, renderHead(meta))
  if (html === template) throw new Error('[seo] index.html is missing the <!-- seo:start --> ... <!-- seo:end --> block')
  return html.replace('<div id="app"></div>', `<div id="app">${body}</div>`)
}

export function renderSitemap(tools: SeoTool[], lastmod: string) {
  const urls = ['/', ...tools.map((tool) => tool.path)].map((path) => `  <url>\n    <loc>${absoluteUrl(path)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${path === '/' ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${path === '/' ? '1.0' : '0.8'}</priority>\n  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

function assertRewrites(tools: SeoTool[]) {
  const config = JSON.parse(readFileSync(`${root}staticwebapp.config.json`, 'utf8')) as { routes?: { route: string; rewrite?: string }[] }
  const missing = tools.filter((tool) => !config.routes?.some((route) => route.route === tool.path && route.rewrite === `${tool.path}/index.html`))
  if (missing.length) throw new Error(`[seo] staticwebapp.config.json needs a route for each tool. Add:\n${missing.map((tool) => `    { "route": "${tool.path}", "rewrite": "${tool.path}/index.html" }`).join(',\n')}`)
}

export default function seoPlugin(): Plugin {
  return {
    name: 'mydevtools-seo',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      const { tools } = await createJiti(import.meta.url).import<{ tools: SeoTool[] }>(`${root}src/toolRegistry.ts`)
      assertRewrites(tools)
      const indexAsset = bundle['index.html'] as OutputAsset | undefined
      if (!indexAsset) throw new Error('[seo] index.html was not found in the bundle')
      const template = String(indexAsset.source)
      indexAsset.source = renderPage(template, homeMeta(tools), renderHomeBody(tools))
      for (const tool of tools) this.emitFile({ type: 'asset', fileName: `${tool.path.slice(1)}/index.html`, source: renderPage(template, toolMeta(tool), renderToolBody(tool, tools)) })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(tools, new Date().toISOString().slice(0, 10)) })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n` })
    },
  }
}
