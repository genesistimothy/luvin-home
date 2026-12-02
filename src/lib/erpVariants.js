/**
 * Colour variants synced from the ERP live in product.erp.variants as
 * {sku, colour, available}. The website shows no prices. Products without
 * variants behave as before.
 */
export function erpVariants(product) {
  const variants = product?.erp?.variants;
  return Array.isArray(variants) ? variants : [];
}

/**
 * Whether the colour list is worth showing: at least one variant has a colour
 * label. A single variant with a colour still shows it; variants whose colour
 * is empty show no label, and a product where none has one skips the list.
 */
export function hasColourLabels(product) {
  return erpVariants(product).some((variant) => String(variant.colour ?? "").trim() !== "");
}

/**
 * Card/detail display facts for a product with ERP variants.
 * - allSoldOut: every colour is out of stock, so the product shows "Out of stock"
 */
export function erpStockInfo(product) {
  const variants = erpVariants(product);
  if (variants.length === 0) return { hasVariants: false, allSoldOut: false };
  return {
    hasVariants: true,
    allSoldOut: variants.every((variant) => variant.available !== true),
  };
}
