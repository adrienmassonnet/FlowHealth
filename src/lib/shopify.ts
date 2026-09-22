import { createStorefrontApiClient } from '@shopify/storefront-api-client';

let _client: ReturnType<typeof createStorefrontApiClient> | undefined;

function shopifyClient() {
  if (!_client) {
    const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN!;
    _client = createStorefrontApiClient({
      storeDomain: process.env.SHOPIFY_STORE_DOMAIN!,
      apiVersion: '2025-10',
      // Headless private tokens (shpat_…) authenticate with a different header
      // than public storefront tokens, so send whichever kind we were given.
      // This module is server-only — a private token must never reach the browser.
      ...(token?.startsWith('shpat_')
        ? { privateAccessToken: token }
        : { publicAccessToken: token }),
    });
  }
  return _client;
}

// Types
export interface Product {
  id: string;
  title: string;
  handle: string;
  description: string;
  priceRange: {
    minVariantPrice: {
      amount: string;
      currencyCode: string;
    };
  };
  images: {
    edges: Array<{
      node: {
        url: string;
        altText: string | null;
      };
    }>;
  };
  variants: {
    edges: Array<{
      node: {
        id: string;
        title: string;
        availableForSale: boolean;
        price: {
          amount: string;
          currencyCode: string;
        };
      };
    }>;
  };
}

// Queries
export async function getFirstProductHandle(): Promise<string | null> {
  const query = `
    query GetFirstProduct {
      products(first: 1) {
        edges { node { handle } }
      }
    }
  `;
  try {
    const { data, errors } = await shopifyClient().request(query);
    if (errors) return null;
    return data.products.edges[0]?.node.handle ?? null;
  } catch {
    return null;
  }
}

export async function getProducts(): Promise<Product[]> {
  const query = `
    query GetProducts {
      products(first: 20) {
        edges {
          node {
            id
            title
            handle
            description
            priceRange {
              minVariantPrice {
                amount
                currencyCode
              }
            }
            images(first: 2) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
          }
        }
      }
    }
  `;

  try {
    const { data, errors } = await shopifyClient().request(query);
    if (errors) return [];
    return data.products.edges.map((e: { node: Product }) => e.node);
  } catch {
    return [];
  }
}

export async function getProduct(handle: string): Promise<Product | null> {
  const query = `
    query GetProduct($handle: String!) {
      productByHandle(handle: $handle) {
        id
        title
        handle
        description
        priceRange {
          minVariantPrice {
            amount
            currencyCode
          }
        }
        images(first: 5) {
          edges {
            node {
              url
              altText
            }
          }
        }
        variants(first: 10) {
          edges {
            node {
              id
              title
              availableForSale
              price {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  `;

  const { data, errors } = await shopifyClient().request(query, { variables: { handle } });
  if (errors) throw new Error(errors.message);
  return data.productByHandle;
}

export async function createCheckout(variantId: string, quantity: number, anonymousId?: string): Promise<string> {
  const mutation = `
    mutation CreateCart($variantId: ID!, $quantity: Int!, $attributes: [AttributeInput!]) {
      cartCreate(input: {
        lines: [{ merchandiseId: $variantId, quantity: $quantity }]
        attributes: $attributes
      }) {
        cart {
          checkoutUrl
        }
      }
    }
  `;

  // fh_aid rides along as a cart attribute so it round-trips onto the resulting Shopify order
  // (read back in the orders/paid webhook — see TRACKING_PLAN.md §4) even though checkout
  // itself happens on Shopify's domain, outside our own tracking.
  const attributes = anonymousId ? [{ key: 'fh_aid', value: anonymousId }] : [];

  const { data, errors } = await shopifyClient().request(mutation, {
    variables: { variantId, quantity, attributes },
  });
  if (errors) throw new Error(errors.message);
  return data.cartCreate.cart.checkoutUrl;
}
