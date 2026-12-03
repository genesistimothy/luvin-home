import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Check, Heart, Scale } from "lucide-react";
import ProductVisualPlaceholder from "./ProductVisualPlaceholder";
import { askMessage } from "../lib/ask";
import { createWhatsAppLink } from "../config/contact";
import { SHOW_WISHLIST_COMPARE } from "../config/features";
import { erpStockInfo, erpVariants, hasColourLabels } from "../lib/erpVariants";
import { productSlug } from "../lib/slug";
import { cmsImageUrl, cmsImageSrcSet } from "../lib/cmsImage";
import { step } from "../hooks/useScrollReveal";
import { useSavedProducts } from "../context/SavedProductsContext";

const MAX_CHIPS = 4;

/**
 * A product in a list: a large arch photo, the name in Cormorant, the colours as quiet chips and one calm action.
 * No price. The photo and the name both open the product page.
 * @param {{product: any, index?: number}} props
 */
export default function CatalogProductCard({ product, index = 0 }) {
  const { siteSettings } = /** @type {any} */ (useOutletContext() || {});
  const erp = erpStockInfo(product);
  const isUnavailable = erp.hasVariants
    ? erp.allSoldOut
    : product.status === "soldOut" || product.stockStatus === "soldOut";
  const isComingSoon = product.status === "comingSoon";
  const slug = productSlug(product);
  const name = product.name?.trim() || "Untitled product";
  const askLink = createWhatsAppLink(askMessage({ name, whatsAppMessage: "" }), siteSettings?.whatsAppNumber);
  const [failedImageUrl, setFailedImageUrl] = useState(null);
  const hasImage = Boolean(product.mainImageUrl) && failedImageUrl !== product.mainImageUrl;
  const { isWishlisted, toggleWishlist, isCompared, toggleCompare, compareFull } = useSavedProducts();
  const wishlisted = isWishlisted(slug);
  const compared = isCompared(slug);
  const compareDisabled = !compared && compareFull;
  const colours = hasColourLabels(product) ? erpVariants(product).filter((variant) => variant.colour?.trim()) : [];

  return (
    <article className="fade-up group flex h-full flex-col" style={step(index % 3)}>
      <div className="relative">
        <Link to={`/products/${slug}`} aria-label={name} tabIndex={-1} className="block">
          {hasImage ? (
            <div className="arch relative aspect-[4/5] overflow-hidden border border-oat/80 bg-linen transition-colors duration-700 group-hover:border-clay">
              <img
                src={cmsImageUrl(product.mainImage, { width: 900 }) || product.mainImageUrl}
                srcSet={cmsImageSrcSet(product.mainImage, [450, 900, 1350])}
                sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 90vw"
                alt={product.mainImage?.altText || name}
                loading="lazy"
                decoding="async"
                onError={() => setFailedImageUrl(product.mainImageUrl)}
                className="media-zoom h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="arch relative aspect-[4/5] overflow-hidden border border-oat/80">
              <ProductVisualPlaceholder category={product.category} fill />
            </div>
          )}
        </Link>
        {SHOW_WISHLIST_COMPARE && (
          <button
            type="button"
            onClick={() => toggleWishlist(slug)}
            aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
            aria-pressed={wishlisted}
            className={`absolute right-4 top-4 inline-grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition motion-safe:active:scale-90 ${wishlisted ? "bg-clay text-cream" : "bg-cream/[0.85] text-cocoa hover:bg-cream"}`}
          >
            <Heart size={16} fill={wishlisted ? "currentColor" : "none"} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col pt-6">
        {product.category && <p className="eyebrow !text-[0.68rem]">{product.category}</p>}
        <h3
          title={name}
          className="mt-2 line-clamp-2 overflow-hidden font-display text-[1.75rem] font-medium leading-[1.05] text-cocoa [overflow-wrap:anywhere]"
        >
          <Link to={`/products/${slug}`} className="transition-colors duration-300 hover:text-clay-strong">
            {name}
          </Link>
        </h3>

        {colours.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Colours">
            {colours.slice(0, MAX_CHIPS).map((variant) => (
              <li
                key={variant.sku}
                className={`rounded-full border border-oat px-3 py-1 text-[0.72rem] tracking-[0.04em] ${variant.available ? "text-umber" : "text-umber/50"}`}
              >
                {variant.colour}
              </li>
            ))}
            {colours.length > MAX_CHIPS && (
              <li className="px-1 py-1 text-[0.72rem] text-umber">+{colours.length - MAX_CHIPS}</li>
            )}
          </ul>
        )}

        {(isUnavailable || isComingSoon) && (
          <p className="mt-3 text-[0.72rem] font-medium uppercase tracking-[0.18em] text-clay-strong">
            {isComingSoon ? "Coming soon" : "Out of stock"}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-6">
          <Link to={`/products/${slug}`} className="link-gold">
            View details
          </Link>
          <a
            href={askLink}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[0.72rem] font-medium uppercase tracking-[0.16em] text-umber transition-colors duration-200 hover:text-clay-strong"
          >
            Ask on WhatsApp
          </a>
        </div>

        {SHOW_WISHLIST_COMPARE && (
          <button
            type="button"
            onClick={() => toggleCompare(slug)}
            disabled={compareDisabled}
            className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition motion-safe:active:scale-[0.98] ${
              compared
                ? "border-clay bg-clay/10 text-clay-strong"
                : compareDisabled
                  ? "cursor-not-allowed border-oat/50 text-cocoa/30"
                  : "border-oat/60 text-cocoa/70 hover:border-clay/40 hover:text-clay-strong"
            }`}
          >
            {compared ? <Check size={14} /> : <Scale size={14} />}
            {compared ? "Added to Compare" : "Compare"}
          </button>
        )}
      </div>
    </article>
  );
}
