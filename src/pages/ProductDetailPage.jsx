import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Heart, Maximize2, MessageCircle, Scale, X } from "lucide-react";
import Breadcrumb from "../components/Breadcrumb";
import ProductVisualPlaceholder from "../components/ProductVisualPlaceholder";
import { createWhatsAppLink } from "../config/contact";
import { SHOW_WISHLIST_COMPARE } from "../config/features";
import { askMessage } from "../lib/ask";
import { erpStockInfo, erpVariants, hasColourLabels } from "../lib/erpVariants";
import { productSlug } from "../lib/slug";
import { useSavedProducts } from "../context/SavedProductsContext";

function ImageLightbox({ images, activeIndex, onClose, onNavigate }) {
  const [isClosing, setIsClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const previousFocus = useRef(null);

  // Move focus into the dialog and restore it to the trigger on close.
  useEffect(() => {
    previousFocus.current = document.activeElement;
    closeRef.current?.focus();
    return () => previousFocus.current?.focus?.();
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    closeTimer.current = window.setTimeout(onClose, 200);
  }, [onClose]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") requestClose();
      if (event.key === "ArrowRight") onNavigate((activeIndex + 1) % images.length);
      if (event.key === "ArrowLeft") onNavigate((activeIndex - 1 + images.length) % images.length);
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = [...dialogRef.current.querySelectorAll("button:not([tabindex=\"-1\"])")]
          .filter((element) => element.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [activeIndex, images.length, onNavigate, requestClose]);

  const image = images[activeIndex];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={image?.altText || "Product image"}
      className={`lightbox fixed inset-0 z-[70] flex items-center justify-center bg-cocoa/95 p-5 backdrop-blur-sm ${isClosing ? "is-closing" : ""}`}
    >
      <button
        type="button"
        onClick={requestClose}
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <button
        ref={closeRef}
        type="button"
        onClick={requestClose}
        aria-label="Close image viewer"
        className="absolute right-5 top-5 inline-grid h-11 w-11 place-items-center rounded-full border border-cream/30 text-cream transition hover:border-cream/60 hover:bg-cream/10 motion-safe:active:scale-95"
      >
        <X size={20} />
      </button>

      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onNavigate((activeIndex - 1 + images.length) % images.length);
            }}
            aria-label="Previous image"
            className="absolute left-3 top-1/2 inline-grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-cream/30 text-cream transition hover:border-cream/60 hover:bg-cream/10 motion-safe:active:scale-95 sm:left-6"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onNavigate((activeIndex + 1) % images.length);
            }}
            aria-label="Next image"
            className="absolute right-3 top-1/2 inline-grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-cream/30 text-cream transition hover:border-cream/60 hover:bg-cream/10 motion-safe:active:scale-95 sm:right-6"
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}

      <img
        src={image?.url}
        alt={image?.altText || ""}
        className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
      />

      {images.length > 1 && (
        <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm font-semibold text-cream/70">
          {activeIndex + 1} / {images.length}
        </p>
      )}
    </div>
  );
}

function buildSpecs(product) {
  if (product.specifications?.length) return product.specifications;
  const specs = [];
  if (product.dimensions) specs.push({ label: "Dimensions", value: product.dimensions });
  if (product.weight) specs.push({ label: "Weight", value: product.weight });
  if (product.materials?.length) specs.push({ label: "Material", value: product.materials.join(", ") });
  // Products synced from the ERP list their colours in the colour options instead.
  const hasErpVariants = erpVariants(product).length > 0;
  if (product.colors?.length && !hasErpVariants) specs.push({ label: "Color Options", value: product.colors.join(", ") });
  if (product.leadTime) specs.push({ label: "Production Estimate", value: product.leadTime });
  if (product.sku) specs.push({ label: "SKU", value: product.sku });
  return specs;
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { products, siteSettings } = /** @type {any} */ (useOutletContext());
  const [activeImage, setActiveImage] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [selectedSku, setSelectedSku] = useState(null);
  const { isWishlisted, toggleWishlist, isCompared, toggleCompare, compareFull } = useSavedProducts();

  const product = useMemo(() => products.find((item) => productSlug(item) === slug), [products, slug]);

  if (!product) {
    return (
      <section className="section-shell flex min-h-[60vh] items-center bg-cream pt-32 lg:pt-40">
        <div className="mx-auto max-w-xl text-center">
          <p className="section-kicker">404</p>
          <h1 className="mt-4 font-display text-3xl text-cocoa sm:text-4xl">Product not found.</h1>
          <p className="mt-4 leading-7 text-cocoa/[0.68]">The product you&apos;re looking for may no longer be available.</p>
          <Link
            to="/products"
            className="premium-button mt-8 inline-flex items-center justify-center gap-2 bg-cocoa px-7 py-4 text-sm font-bold text-cream hover:bg-umber"
          >
            Back to Catalog <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    );
  }

  const images = [
    ...(product.mainImageUrl ? [{ url: product.mainImageUrl, altText: product.mainImage?.altText || product.name }] : []),
    ...(product.galleryImageUrls || []),
  ];

  const erp = erpStockInfo(product);
  const variants = erpVariants(product);
  const showColours = hasColourLabels(product);
  // The colour chosen in the chips (default: the first one in stock) is carried into the WhatsApp message.
  const selectedVariant = showColours
    ? variants.find((variant) => variant.sku === selectedSku) || variants.find((variant) => variant.available && variant.colour?.trim()) || variants.find((variant) => variant.colour?.trim())
    : null;
  const isUnavailable = erp.hasVariants
    ? erp.allSoldOut
    : product.status === "soldOut" || product.stockStatus === "soldOut";
  const isComingSoon = product.status === "comingSoon";
  const message = askMessage(product, selectedVariant?.colour);
  const whatsAppLink = createWhatsAppLink(message, siteSettings.whatsAppNumber);
  const specs = buildSpecs(product);
  const wishlisted = isWishlisted(slug);
  const compared = isCompared(slug);
  const compareDisabled = !compared && compareFull;

  return (
    <section className="section-shell bg-cream pt-32 lg:pt-40">
      <div className="site-container">
        <Breadcrumb
          items={[
            { label: "Home", to: "/" },
            { label: "Products", to: "/products" },
            ...(product.collection ? [{ label: product.collection.name, to: `/products?kategori=${product.collection.slug}` }] : []),
            { label: product.name },
          ]}
        />

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            {images.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  aria-label="View larger image"
                  className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[1.5rem] bg-oat"
                >
                  <img
                    src={images[activeImage]?.url}
                    alt={images[activeImage]?.altText || product.name}
                    className="media-zoom-sm h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 bg-cocoa/0 transition-colors duration-200 group-hover:bg-cocoa/10" />
                  <span className="absolute right-4 top-4 inline-grid h-10 w-10 place-items-center rounded-full bg-cream/90 text-cocoa opacity-0 shadow-sm backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
                    <Maximize2 size={16} />
                  </span>
                </button>
                {images.length > 1 && (
                  <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                    {images.map((image, index) => (
                      <button
                        key={image.url}
                        type="button"
                        onClick={() => setActiveImage(index)}
                        aria-label={`View image ${index + 1} of ${images.length}`}
                        aria-current={index === activeImage}
                        className={`h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${index === activeImage ? "border-clay" : "border-transparent opacity-70 hover:opacity-100"}`}
                      >
                        <img src={image.url} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-[1.5rem] overflow-hidden">
                <ProductVisualPlaceholder category={product.category} />
              </div>
            )}
          </div>

          {isLightboxOpen && images.length > 0 && (
            <ImageLightbox
              images={images}
              activeIndex={activeImage}
              onClose={() => setIsLightboxOpen(false)}
              onNavigate={setActiveImage}
            />
          )}

          <div>
            <p className="section-kicker">{product.category}</p>
            <h1 className="mt-3 font-display text-[2.1rem] leading-[1.1] tracking-[-0.02em] text-cocoa sm:text-[2.6rem]">
              {product.name}
            </h1>

            {(isUnavailable || isComingSoon) && (
              <p className="mt-3 inline-block rounded-full bg-clay/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-clay-strong">
                {isComingSoon ? "Coming soon" : erp.hasVariants ? "Out of stock" : "Sold out — enquire for availability"}
              </p>
            )}

            {(product.shortDescription || product.productStory) && (
              <p className="mt-6 max-w-xl leading-8 text-cocoa/[0.72]">{product.productStory || product.shortDescription}</p>
            )}

            {showColours && (
              <div className="mt-8">
                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-clay-strong">Color options</h2>
                <ul className="mt-3 flex flex-wrap gap-2.5" aria-label="Color options">
                  {variants.filter((variant) => variant.colour?.trim()).map((variant) => {
                    const selected = selectedVariant?.sku === variant.sku;
                    return (
                      <li key={variant.sku}>
                        <button
                          type="button"
                          onClick={() => setSelectedSku(variant.sku)}
                          aria-pressed={selected}
                          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition motion-safe:active:scale-[0.98] ${
                            selected
                              ? "border-cocoa bg-cocoa text-cream"
                              : variant.available
                                ? "border-oat/70 bg-cream text-cocoa hover:border-clay/40"
                                : "border-oat/50 bg-cream text-cocoa/50 hover:border-clay/30"
                          }`}
                        >
                          {variant.colour}
                          {!variant.available && (
                            <span className={`rounded-full px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.08em] ${selected ? "bg-cream/20 text-cream" : "bg-clay/10 text-clay-strong"}`}>
                              Out of stock
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={whatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="premium-button inline-flex items-center justify-center gap-2 bg-cocoa px-7 py-4 text-sm font-bold text-cream hover:bg-clay"
              >
                <MessageCircle size={18} />
                {isComingSoon ? "Notify Me via WhatsApp" : "Ask on WhatsApp"}
              </a>
              {SHOW_WISHLIST_COMPARE && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(slug)}
                    aria-pressed={wishlisted}
                    className={`premium-button inline-flex items-center justify-center gap-2 border px-6 py-4 text-sm font-bold transition ${wishlisted ? "border-clay bg-clay/10 text-clay-strong" : "border-cocoa/25 text-cocoa hover:border-clay/40 hover:text-clay-strong"}`}
                  >
                    <Heart size={18} fill={wishlisted ? "currentColor" : "none"} />
                    {wishlisted ? "Saved" : "Wishlist"}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(slug)}
                    disabled={compareDisabled}
                    className={`premium-button inline-flex items-center justify-center gap-2 border px-6 py-4 text-sm font-bold transition ${
                      compared
                        ? "border-clay bg-clay/10 text-clay-strong"
                        : compareDisabled
                          ? "cursor-not-allowed border-cocoa/10 text-cocoa/30"
                          : "border-cocoa/25 text-cocoa hover:border-clay/40 hover:text-clay-strong"
                    }`}
                  >
                    {compared ? <Check size={18} /> : <Scale size={18} />}
                    {compared ? "Added" : "Compare"}
                  </button>
                </>
              )}
            </div>

            {specs.length > 0 && (
              <div className="mt-10 border-t border-oat/50 pt-8">
                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-clay-strong">Specifications</h2>
                <dl className="mt-4 divide-y divide-oat/40">
                  {specs.map((spec) => (
                    <div key={spec.label} className="flex justify-between gap-6 py-3 text-sm">
                      <dt className="text-cocoa/70">{spec.label}</dt>
                      <dd className="text-right font-medium text-cocoa">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {product.benefits?.length > 0 && (
              <div className="mt-8 border-t border-oat/50 pt-8">
                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-clay-strong">Made for Living</h2>
                <ul className="mt-4 space-y-2.5 text-sm leading-6 text-cocoa/[0.68]">
                  {product.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-clay" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
