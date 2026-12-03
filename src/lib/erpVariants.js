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

const colourKey = (value) => String(value ?? "").trim().toLowerCase();

/**
 * The colour variant a photo shows, from an explicit `colour` stored on the image that names one of the
 * product's colours (same label, ignoring case). Nothing is guessed from file names or alt text: a photo
 * without a matching `colour` belongs to no colour. Returns the variant or null.
 */
export function variantForImage(product, image) {
  const wanted = colourKey(image?.colour);
  if (!wanted) return null;
  return erpVariants(product).find((variant) => colourKey(variant.colour) === wanted) || null;
}

/** Index of the first photo that shows this colour, or -1 when none is marked with it. */
export function imageIndexForVariant(product, images, variant) {
  const wanted = colourKey(variant?.colour);
  if (!wanted) return -1;
  return images.findIndex((image) => colourKey(image?.colour) === wanted);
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
