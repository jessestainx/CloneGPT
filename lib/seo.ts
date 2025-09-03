export const seoConfig = {
  title: 'CloneGPT - AI Clone Factory | Turn Any App Into $35k/Month',
  description: 'Analyze any application, get complete clone strategy, MVP code, and launch plan in under 60 minutes. The Samuel Rondot methodology, automated by AI.',
  keywords: 'app cloning, saas clone, startup ideas, mvp generator, business opportunities, samuel rondot, ai code generation',
  author: 'CloneGPT Team',
  siteUrl: process.env.NEXTAUTH_URL || 'https://clonegpt.com',
  image: '/images/og-image.png',
  twitterHandle: '@clonegpt'
}

export function generateMetadata(page: {
  title?: string
  description?: string
  keywords?: string
  image?: string
  noIndex?: boolean
}) {
  return {
    title: page.title ? `${page.title} | CloneGPT` : seoConfig.title,
    description: page.description || seoConfig.description,
    keywords: page.keywords || seoConfig.keywords,
    authors: [{ name: seoConfig.author }],
    creator: seoConfig.author,
    publisher: seoConfig.author,
    robots: page.noIndex ? 'noindex,nofollow' : 'index,follow',
    openGraph: {
      type: 'website',
      locale: 'en_US',
      url: seoConfig.siteUrl,
      title: page.title || seoConfig.title,
      description: page.description || seoConfig.description,
      siteName: 'CloneGPT',
      images: [{
        url: page.image || seoConfig.image,
        width: 1200,
        height: 630,
        alt: page.title || seoConfig.title,
      }],
    },
    twitter: {
      card: 'summary_large_image',
      title: page.title || seoConfig.title,
      description: page.description || seoConfig.description,
      creator: seoConfig.twitterHandle,
      images: [page.image || seoConfig.image],
    },
    alternates: {
      canonical: seoConfig.siteUrl,
    },
  }
}

export const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'CloneGPT',
  description: seoConfig.description,
  url: seoConfig.siteUrl,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: {
    '@type': 'Offer',
    price: '97',
    priceCurrency: 'USD',
    priceValidUntil: '2025-12-31'
  },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: '4.8',
    ratingCount: '247'
  }
}