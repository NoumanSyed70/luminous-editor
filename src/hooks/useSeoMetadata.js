import { useEffect } from 'react';

const DEFAULT_TITLE = 'Luminous Editor | AI Background Removal and Photo Editing';
const DEFAULT_DESCRIPTION =
  'Luminous Editor is a fast browser-based photo editor with local AI background removal, filters, crop, text, and layered editing.';

const DEFAULT_KEYWORDS = [
  'photo editor',
  'background removal',
  'image editor',
  'web photo editor',
  'layered editing',
];

function ensureHeadNode(selector, createNode) {
  let node = document.head.querySelector(selector);
  if (!node) {
    node = createNode();
    document.head.appendChild(node);
  }
  return node;
}

function ensureMeta(name, content, useProperty = false) {
  const selector = useProperty ? `meta[property="${name}"]` : `meta[name="${name}"]`;
  const node = ensureHeadNode(selector, () => {
    const meta = document.createElement('meta');
    if (useProperty) meta.setAttribute('property', name);
    else meta.setAttribute('name', name);
    return meta;
  });
  node.setAttribute('content', content);
}

export function useSeoMetadata({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  canonicalPath,
  image,
  robots = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1',
  keywords = DEFAULT_KEYWORDS,
  schema = [],
} = {}) {
  useEffect(() => {
    document.title = title;

    const resolvedPath = canonicalPath || window.location.pathname;
    const canonicalHref = new URL(resolvedPath, window.location.origin).toString();
    const canonical = ensureHeadNode('link[rel="canonical"]', () => {
      const link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      return link;
    });
    canonical.setAttribute('href', canonicalHref);

    ensureMeta('description', description);
    ensureMeta('keywords', keywords.join(', '));
    ensureMeta('robots', robots);
    ensureMeta('og:title', title, true);
    ensureMeta('og:description', description, true);
    ensureMeta('og:url', canonicalHref, true);
    ensureMeta('og:type', 'website', true);
    ensureMeta('og:site_name', 'Luminous Editor', true);
    if (image) ensureMeta('og:image', image, true);
    ensureMeta('twitter:title', title);
    ensureMeta('twitter:description', description);
    ensureMeta('twitter:card', image ? 'summary_large_image' : 'summary');

    const structuredData = ensureHeadNode('script[type="application/ld+json"][data-seo-schema="true"]', () => {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-schema', 'true');
      return script;
    });

    const applicationSchema = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Luminous Editor',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web',
      url: canonicalHref,
      description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        'Local AI background removal',
        'Layered photo editing',
        'Text and shape tools',
        'Filter and crop controls',
      ],
    };

    structuredData.textContent = JSON.stringify(
      Array.isArray(schema) && schema.length > 0 ? [applicationSchema, ...schema] : applicationSchema,
    );
  }, [title, description, canonicalPath, image, robots, keywords, schema]);
}
