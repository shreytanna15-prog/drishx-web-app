import type { StorefrontShopProduct } from "@/lib/lenses-api";
import type { ShopCategoryId } from "@/lib/shop-navigation";

export function storefrontProductBuyHref(
  product: StorefrontShopProduct,
  category: ShopCategoryId,
  cardId: string
): string {
  const params = new URLSearchParams({
    productId: product.productId,
    cardId,
    category,
  });
  return `/shop/storefront/product?${params.toString()}`;
}