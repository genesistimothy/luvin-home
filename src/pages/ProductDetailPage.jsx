import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Heart, Maximize2, MessageCircle, Scale, X } from "lucide-react";
import Breadcrumb from "../components/Breadcrumb";
import CatalogProductCard from "../components/CatalogProductCard";
import ProductVisualPlaceholder from "../components/ProductVisualPlaceholder";
import { createWhatsAppLink } from "../config/contact";
import { SHOW_WISHLIST_COMPARE } from "../config/features";
import { askMessage } from "../lib/ask";
import { step, useScrollReveal } from "../hooks/useScrollReveal";
import { erpStockInfo, erpVariants, hasColourLabels, imageIndexForVariant, variantForImage } from "../lib/erpVariants";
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
  useScrollReveal();

  const product = useMemo(() => products.find((item) => productSlug(item) === slug), [products, slug]);

  if (!product) {
    return (
      <section className="page-shell flex min-h-[60vh] items-center bg-cream">
        <div className="mx-auto max-w-xl text-center">
          <p className="eyebrow">404</p>
          <h1 className="section-title head-gap">Product not found.</h1>
          <p className="mt-4 leading-7 text-umber">The product you&apos;re looking for may no longer be available.</p>
          <Link to="/products" className="btn-primary mt-8">
            Back to Catalog <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  // The main photo is often also the first gallery photo: show each file once.
  const seenUrls = new Set();
  const images = [
    ...(product.mainImageUrl ? [{ url: product.mainImageUrl, altText: product.mainImage?.altText || product.name, colour: product.mainImage?.colour }] : []),
    ...(product.galleryImageUrls || []),
  ].filter((image) => image?.url && !seenUrls.has(image.url) && seenUrls.add(image.url));

  const erp = erpStockInfo(product);
  const variants = erpVariants(product);
  const showColours = hasColourLabels(product);
  // The colour chosen in the chips is carried into the WhatsApp message. Until one is chosen, the colour of the photo
  // on show counts (so the chip matches the photo), else the first colour in stock.
  const selectedVariant = showColours
    ? variants.find((variant) => variant.sku === selectedSku) || variantForImage(product, images[activeImage]) || variants.find((variant) => variant.available && variant.colour?.trim()) || variants.find((variant) => variant.colour?.trim())
    : null;
  const isUnavailable = erp.hasVariants
    ? erp.allSoldOut
    : product.status === "soldOut" || product.stockStatus === "soldOut";
  const isComingSoon = product.status === "comingSoon";
  const message = askMessage(product, selectedVariant?.colour);

  // A colour chip shows the photo marked with that colour; a photo marked with a colour selects its chip.
  // Only explicit `colour` marks on the photos are used (see variantForImage); without them nothing moves.
  const chooseVariant = (variant) => {
    setSelectedSku(variant.sku);
    const index = imageIndexForVariant(product, images, variant);
    if (index >= 0) setActiveImage(index);
  };
  const chooseImage = (index) => {
    setActiveImage(index);
    const variant = showColours ? variantForImage(product, images[index]) : null;
    if (variant) setSelectedSku(variant.sku);
  };
  const whatsAppLink = createWhatsAppLink(message, siteSettings.whatsAppNumber);
  const specs = buildSpecs(product);
  const wishlisted = isWishlisted(slug);
  const compared = isCompared(slug);
  const compareDisabled = !compared && compareFull;

  const related = products
    .filter((item) => item !== product && productSlug(item) !== slug && item.status !== "draft" && item.status !== "archived")
    .sort((a, b) => Number(b.collection?.slug === product.collection?.slug) - Number(a.collection?.slug === product.collection?.slug))
    .slice(0, 3);

  return (
    <>
      <section className="page-shell bg-cream">
        <div className="site-container">
          <Breadcrumb
            items={[
              { label: "Home", to: "/" },
              { label: "Products", to: "/products" },
              ...(product.collection ? [{ label: product.collection.name, to: `/products?kategori=${product.collection.slug}` }] : []),
              { label: product.name },
            ]}
          />

          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
            <div className="fade-up min-w-0 self-start lg:sticky lg:top-[calc(var(--header-h)+2rem)]">
              {images.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsLightboxOpen(true)}
                    aria-label="View larger image"
                    className="group relative block aspect-[5/4] w-full cursor-pointer overflow-hidden rounded-[1.25rem] border border-oat/80 bg-linen"
                  >
                    <img
                      src={images[activeImage]?.url}
                      alt={images[activeImage]?.altText || product.name}
                      className="media-zoom-sm h-full w-full object-cover"
                    />
                    <span className="absolute right-4 top-4 inline-grid h-10 w-10 place-items-center rounded-full bg-cream/90 text-cocoa opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
                      <Maximize2 size={16} aria-hidden="true" />
                    </span>
                  </button>
                  {images.length > 1 && (
                    <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                      {images.map((image, index) => (
                        <button
                          key={image.url}
                          type="button"
                          onClick={() => chooseImage(index)}
                          aria-label={`View image ${index + 1} of ${images.length}`}
                          aria-current={index === activeImage}
                          className={`h-20 w-24 shrink-0 overflow-hidden rounded-xl border transition ${index === activeImage ? "border-clay" : "border-oat opacity-70 hover:opacity-100"}`}
                        >
                          <img src={image.url} alt="" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="overflow-hidden rounded-[1.25rem] border border-oat/80">
                  <ProductVisualPlaceholder category={product.category} />
                </div>
              )}
            </div>

            {isLightboxOpen && images.length > 0 && (
              <ImageLightbox
                images={images}
                activeIndex={activeImage}
                onClose={() => setIsLightboxOpen(false)}
                onNavigate={chooseImage}
              />
            )}

            <div className="min-w-0">
              {product.category && <p className="eyebrow fade-up">{product.category}</p>}
              <h1
                className="fade-up mt-5 text-balance font-display text-[clamp(2.5rem,4.4vw,3.75rem)] font-medium leading-[1.04] tracking-[-0.005em] text-cocoa"
                style={step(1)}
              >
                {product.name}
              </h1>
              <span className="fade-up mt-6 block h-px w-14 bg-clay" style={step(2)} aria-hidden="true" />

              {(isUnavailable || isComingSoon) && (
                <p className="mt-5 text-[0.72rem] font-medium uppercase tracking-[0.18em] text-clay-strong">
                  {isComingSoon ? "Coming soon" : erp.hasVariants ? "Out of stock" : "Sold out — enquire for availability"}
                </p>
              )}

              {(product.shortDescription || product.productStory) && (
                <p className="fade-up mt-6 max-w-xl text-[1.05rem] leading-8 text-umber" style={step(2)}>
                  {product.productStory || product.shortDescription}
                </p>
              )}

              {showColours && (
                <div className="fade-up mt-9" style={step(3)}>
                  <h2 className="eyebrow !text-[0.7rem]">Color options</h2>
                  <ul className="mt-4 flex flex-wrap gap-2.5" aria-label="Color options">
                    {variants.filter((variant) => variant.colour?.trim()).map((variant) => {
                      const selected = selectedVariant?.sku === variant.sku;
                      return (
                        <li key={variant.sku}>
                          <button
                            type="button"
                            onClick={() => chooseVariant(variant)}
                            aria-pressed={selected}
                            className={`inline-flex items-center gap-2 rounded-full border px-5 py-2 text-[0.85rem] transition-colors duration-200 motion-safe:active:scale-[0.98] ${
                              selected
                                ? "border-cocoa bg-cocoa text-cream"
                                : variant.available
                                  ? "border-oat text-cocoa hover:border-clay"
                                  : "border-oat text-umber/60 hover:border-clay"
                            }`}
                          >
                            {variant.colour}
                            {!variant.available && (
                              <span className={`text-[0.62rem] font-medium uppercase tracking-[0.12em] ${selected ? "text-gold-soft" : "text-clay-strong"}`}>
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

              <div className="fade-up mt-9 flex flex-wrap gap-3" style={step(4)}>
                <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  <MessageCircle size={17} aria-hidden="true" />
                  {isComingSoon ? "Notify Me via WhatsApp" : "Ask on WhatsApp"}
                </a>
                {SHOW_WISHLIST_COMPARE && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(slug)}
                      aria-pressed={wishlisted}
                      className={`btn-outline ${wishlisted ? "!border-clay !text-clay-strong" : ""}`}
                    >
                      <Heart size={16} fill={wishlisted ? "currentColor" : "none"} aria-hidden="true" />
                      {wishlisted ? "Saved" : "Wishlist"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(slug)}
                      disabled={compareDisabled}
                      className={`btn-outline ${compareDisabled ? "cursor-not-allowed opacity-40" : ""}`}
                    >
                      {compared ? <Check size={16} aria-hidden="true" /> : <Scale size={16} aria-hidden="true" />}
                      {compared ? "Added" : "Compare"}
                    </button>
                  </>
                )}
              </div>

              {specs.length > 0 && (
                <div className="fade-up mt-12 border-t border-oat pt-8">
                  <h2 className="eyebrow !text-[0.7rem]">Specifications</h2>
                  <dl className="mt-4 divide-y divide-oat">
                    {specs.map((spec) => (
                      <div key={spec.label} className="flex justify-between gap-6 py-3 text-[0.95rem]">
                        <dt className="text-umber">{spec.label}</dt>
                        <dd className="text-right text-cocoa">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {product.benefits?.length > 0 && (
                <div className="fade-up mt-10 border-t border-oat pt-8">
                  <h2 className="eyebrow !text-[0.7rem]">Made for Living</h2>
                  <ul className="mt-4 space-y-2.5 text-[0.95rem] leading-7 text-umber">
                    {product.benefits.map((benefit) => (
                      <li key={benefit} className="flex gap-3">
                        <span className="mt-3 h-px w-4 shrink-0 bg-clay" aria-hidden="true" />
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

      {related.length > 0 && (
        <section className="section-shell bg-linen" aria-labelledby="related-heading">
          <div className="site-container">
            <p className="eyebrow fade-up">More to explore</p>
            <h2 id="related-heading" className="section-title head-gap fade-up" style={step(1)}>
              You may also like
            </h2>
            <div className="content-gap grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-10">
              {related.map((item, index) => (
                <CatalogProductCard key={item._id || productSlug(item)} product={item} index={index} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
