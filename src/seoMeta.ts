// Pure SEO metadata shared by the runtime head manager (src/seo.ts) and the
// build-time plugin (vite/seoPlugin.ts). Keep this file free of browser APIs
// and of component imports so it can be loaded in Node during the build.

export const SITE_URL = 'https://mydevtools.org'
export const SITE_NAME = 'MyDevTools'
export const SITE_TAGLINE = 'Free, Private Developer Tools'
export const PRIVACY_BLURB = 'Free and private: runs entirely in your browser, nothing is sent to a server.'

export interface SeoTool { id: string; path: string; name: string; description: string; category: string; keywords: string[] }

export interface PageMeta {
  title: string
  description: string
  path: string
  keywords: string[]
  robots: string
  jsonLd: Record<string, unknown> | null
}

export const absoluteUrl = (path: string) => `${SITE_URL}${path === '/' ? '/' : path}`

const homeDescription = 'Free online developer tools that run entirely in your browser: JSON, SQL and C# formatters, diff checker, regex tester, GUID, password, hash and QR code generators, JWT decoder, Base64 encoder, timestamp, colour and data format converters, and more.'

export function homeMeta(tools: SeoTool[]): PageMeta {
  return {
    title: `${SITE_NAME} - ${SITE_TAGLINE}`,
    description: homeDescription,
    path: '/',
    keywords: ['developer tools', 'online dev tools', ...tools.map((tool) => tool.name.toLowerCase())],
    robots: 'index, follow',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: absoluteUrl('/'), name: SITE_NAME, description: homeDescription, inLanguage: 'en' },
        {
          '@type': 'ItemList',
          name: 'Developer tools',
          itemListElement: tools.map((tool, index) => ({ '@type': 'ListItem', position: index + 1, name: tool.name, url: absoluteUrl(tool.path) })),
        },
      ],
    },
  }
}

export function toolMeta(tool: SeoTool): PageMeta {
  const description = `${tool.description} ${PRIVACY_BLURB}`
  return {
    title: `${tool.name} - Free Online Tool | ${SITE_NAME}`,
    description,
    path: tool.path,
    keywords: [tool.name.toLowerCase(), ...tool.keywords, 'online', 'free', 'developer tools'],
    robots: 'index, follow',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: tool.name,
          url: absoluteUrl(tool.path),
          description,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          isPartOf: { '@id': `${SITE_URL}/#website` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: SITE_NAME, item: absoluteUrl('/') },
            { '@type': 'ListItem', position: 2, name: tool.name, item: absoluteUrl(tool.path) },
          ],
        },
      ],
    },
  }
}

export function notFoundMeta(path: string): PageMeta {
  return { title: `Page not found | ${SITE_NAME}`, description: 'The tool or page you requested does not exist.', path, keywords: [], robots: 'noindex, follow', jsonLd: null }
}
