import { BaseGraphQLAPIClient } from '@ikas/admin-api-client';
import { getIkasGraphApiUrl } from '@/lib/integrations/ikas/oauth';
import { normalizeDomain } from '@/lib/validation/store';

export interface SyncedIkasProduct {
  external_product_id: string;
  title: string;
  category: string | null;
  image_url: string | null;
  product_url: string | null;
}

const LIST_PRODUCTS_QUERY = `
  query ListCatalogProducts($pagination: PaginationInput) {
    listProduct(pagination: $pagination) {
      data {
        id
        name
        metaData {
          slug
        }
        categories {
          name
        }
        variants {
          images {
            imageId
            isMain
          }
        }
      }
    }
  }
`;

interface RawIkasProduct {
  id?: unknown;
  name?: unknown;
  metaData?: { slug?: unknown } | null;
  categories?: Array<{ name?: unknown } | null> | null;
  variants?: Array<{
    images?: Array<{ imageId?: unknown; isMain?: unknown } | null> | null;
  } | null> | null;
}

function buildIkasImageUrl(imageId: string): string {
  return `https://cdn.myikas.com/images/${encodeURIComponent(imageId)}/image_900.webp`;
}

function buildProductUrl(storeDomain: string, slug?: string | null): string | null {
  const cleanDomain = normalizeDomain(storeDomain);
  if (!cleanDomain) return null;
  const cleanSlug = slug?.trim().replace(/^\/+/, '');
  return cleanSlug
    ? `https://${cleanDomain}/${cleanSlug}`
    : `https://${cleanDomain}`;
}

export async function fetchIkasCatalogProducts(params: {
  accessToken: string;
  storeDomain: string;
  limit?: number;
}): Promise<
  | { ok: true; products: SyncedIkasProduct[] }
  | { ok: false; status: number; error: string }
> {
  const client = new BaseGraphQLAPIClient({
    accessToken: params.accessToken,
    graphApiUrl: getIkasGraphApiUrl(),
  });

  try {
    const res = await client.query<{
      listProduct?: { data?: RawIkasProduct[] | null } | null;
    }>({
      query: LIST_PRODUCTS_QUERY,
      variables: {
        pagination: {
          limit: params.limit ?? 50,
          page: 1,
        },
      },
    });

    if (!res.isSuccess || !res.data?.listProduct) {
      return {
        ok: false,
        status: 502,
        error: 'ikas ürün kataloğu alınamadı. Lütfen bağlantıyı doğrulayın.',
      };
    }

    const rawList = Array.isArray(res.data.listProduct.data)
      ? res.data.listProduct.data
      : [];

    const products: SyncedIkasProduct[] = [];

    for (const item of rawList) {
      if (typeof item.id !== 'string' || typeof item.name !== 'string') {
        continue;
      }
      const title = item.name.trim();
      if (!title) continue;

      const firstCategory = item.categories?.find(
        (cat) => cat && typeof cat.name === 'string' && cat.name.trim().length > 0,
      );
      const category =
        firstCategory && typeof firstCategory.name === 'string'
          ? firstCategory.name.trim()
          : null;

      let imageId: string | null = null;
      if (Array.isArray(item.variants)) {
        for (const variant of item.variants) {
          const images = variant?.images;
          if (!Array.isArray(images)) continue;
          const mainImage =
            images.find((img) => img && img.isMain && typeof img.imageId === 'string') ??
            images.find((img) => img && typeof img.imageId === 'string');
          if (mainImage && typeof mainImage.imageId === 'string') {
            imageId = mainImage.imageId.trim();
            break;
          }
        }
      }

      const slug =
        item.metaData && typeof item.metaData.slug === 'string'
          ? item.metaData.slug
          : null;

      products.push({
        external_product_id: item.id,
        title: title.slice(0, 255),
        category,
        image_url: imageId ? buildIkasImageUrl(imageId) : null,
        product_url: buildProductUrl(params.storeDomain, slug),
      });
    }

    return { ok: true, products };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'ikas ürün kataloğu sorgusu sırasında bağlantı hatası oluştu.',
    };
  }
}
