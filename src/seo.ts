import type { Router } from 'vue-router'
import { absoluteUrl, homeMeta, notFoundMeta, toolMeta, type PageMeta } from './seoMeta'
import { toolById, tools } from './toolRegistry'

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.content = content
}

function setCanonical(href: string | null) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) { element?.remove(); return }
  if (!element) {
    element = document.createElement('link')
    element.rel = 'canonical'
    document.head.appendChild(element)
  }
  element.href = href
}

function setJsonLd(data: PageMeta['jsonLd']) {
  let element = document.getElementById('seo-jsonld')
  if (!data) { element?.remove(); return }
  if (!element) {
    element = document.createElement('script')
    element.id = 'seo-jsonld'
    element.setAttribute('type', 'application/ld+json')
    document.head.appendChild(element)
  }
  element.textContent = JSON.stringify(data)
}

export function applyPageMeta(meta: PageMeta) {
  const indexable = !meta.robots.startsWith('noindex')
  const url = absoluteUrl(meta.path)
  document.title = meta.title
  setMeta('name', 'description', meta.description)
  setMeta('name', 'keywords', meta.keywords.join(', '))
  setMeta('name', 'robots', meta.robots)
  setMeta('property', 'og:title', meta.title)
  setMeta('property', 'og:description', meta.description)
  setMeta('property', 'og:url', url)
  setMeta('name', 'twitter:title', meta.title)
  setMeta('name', 'twitter:description', meta.description)
  setCanonical(indexable ? url : null)
  setJsonLd(meta.jsonLd)
}

export function installSeo(router: Router) {
  router.afterEach((to) => {
    const tool = toolById(to.meta.toolId)
    if (tool) applyPageMeta(toolMeta(tool))
    else if (to.name === 'home') applyPageMeta(homeMeta(tools))
    else applyPageMeta(notFoundMeta(to.path))
  })
}
