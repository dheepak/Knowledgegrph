import type { Entity } from '@kg-cms/graph-types';

/**
 * JSON-LD structured data auto-generated from entity properties (§9.3 #6).
 * Rendered as <script type="application/ld+json"> on card detail pages.
 */
export function creditCardJsonLd(options: {
  card: Entity;
  network?: Entity | null;
  family?: Entity | null;
  features: Entity[];
  canonicalUrl: string;
  providerName: string;
}): Record<string, unknown> {
  const { card, network, family, features, canonicalUrl, providerName } = options;
  return {
    '@context': 'https://schema.org',
    '@type': 'CreditCard',
    name: card.name,
    description: card.description,
    url: canonicalUrl,
    ...(network ? { paymentNetwork: network.name } : {}),
    ...(family ? { category: family.name } : {}),
    provider: {
      '@type': 'BankOrCreditUnion',
      name: providerName,
    },
    ...(features.some((f) => f.entityKey === 'no-annual-fee')
      ? {
          annualPercentageRate: undefined,
          fees: '$0 annual fee',
        }
      : {}),
    additionalProperty: features.map((feature) => ({
      '@type': 'PropertyValue',
      name: feature.name,
      value: feature.description,
    })),
  };
}

export function productFamilyJsonLd(options: {
  productLine: Entity;
  products: Entity[];
  canonicalUrl: string;
}): Record<string, unknown> {
  const { productLine, products, canonicalUrl } = options;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: productLine.name,
    description: productLine.description,
    url: canonicalUrl,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'CreditCard',
        name: product.name,
        description: product.description,
        url: `${canonicalUrl}/${product.entityKey}`,
      },
    })),
  };
}
