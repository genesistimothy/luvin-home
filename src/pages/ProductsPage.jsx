import { Fragment, useMemo } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import Breadcrumb from "../components/Breadcrumb";
import CatalogProductCard from "../components/CatalogProductCard";
import { step, useScrollReveal } from "../hooks/useScrollReveal";
import { formatProductCount } from "../lib/format";
import { pageWindow } from "../lib/pagination";
import { normalizeSearch } from "../lib/search";
import { productCategorySlug, productSlug, slugify } from "../lib/slug";

const PAGE_SIZE = 9;

const chipClass = (active) =>
  `min-w-0 max-w-full truncate rounded-full border px-4 py-1.5 text-[0.7rem] font-medium uppercase tracking-[0.16em] transition-colors duration-200 motion-safe:active:scale-[0.98] ${
    active ? "border-cocoa bg-cocoa text-cream" : "border-oat text-umber hover:border-clay hover:text-clay-strong"
  }`;

export default function ProductsPage() {
  const { products, collections } = /** @type {any} */ (useOutletContext());
  const [searchParams, setSearchParams] = useSearchParams();

  const kategori = searchParams.get("kategori") || "";
  const q = searchParams.get("q") || "";
  const page = Math.max(1, Math.trunc(Number(searchParams.get("page")) || 1));

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setSearchParams(next);
  };

  const filtered = useMemo(() => {
    let list = products.filter((product) => product.status !== "draft" && product.status !== "archived");

    if (kategori) list = list.filter((product) => productCategorySlug(product) === kategori);
    if (q.trim()) {
      const needle = normalizeSearch(q.trim());
      list = list.filter(
        (product) =>
          normalizeSearch(product.name).includes(needle) ||
          normalizeSearch(product.shortDescription).includes(needle)
      );
    }

    return [...list].sort((a, b) => {
      if (a._createdAt && b._createdAt) return new Date(b._createdAt).getTime() - new Date(a._createdAt).getTime();
      return (a.displayOrder ?? 100) - (b.displayOrder ?? 100);
    });
  }, [products, kategori, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageNumbers = pageWindow(currentPage, totalPages);

  const activeCategory = collections.find((collection) => (collection.slug || slugify(collection.name)) === kategori);
  const hasActiveFilters = Boolean(kategori || q);

  useScrollReveal();

  return (
    <section className="page-shell bg-cream">
      <div className="site-container">
        <Breadcrumb
          items={
            activeCategory
              ? [{ label: "Home", to: "/" }, { label: "Products", to: "/products" }, { label: activeCategory.name }]
              : [{ label: "Home", to: "/" }, { label: "Products" }]
          }
        />
        <div className="mt-6 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="eyebrow fade-up">Collection</p>
            <h1 className="section-title mt-2 fade-up" style={step(1)}>
              {activeCategory ? activeCategory.name : "All Products"}
            </h1>
          </div>
          <div className="fade-up relative w-full max-w-sm" style={step(2)}>
            <Search size={17} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-umber" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(event) => updateParam("q", event.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className="w-full rounded-full border border-oat bg-form-card py-3 pl-12 pr-5 text-[0.95rem] text-cocoa placeholder:text-umber/70 focus:border-clay focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-oat pt-5 sm:flex-row sm:items-center sm:justify-between">
        {collections.length > 0 && (
          <div className="fade-up flex flex-wrap items-center gap-2" style={step(3)}>
            <button type="button" onClick={() => updateParam("kategori", "")} className={chipClass(!kategori)}>
              All
            </button>
            {collections.map((collection) => {
              const slug = collection.slug || slugify(collection.name);
              return (
                <button
                  key={collection.name}
                  type="button"
                  title={collection.name}
                  onClick={() => updateParam("kategori", slug)}
                  className={chipClass(kategori === slug)}
                >
                  {collection.name}
                </button>
              );
            })}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="ml-2 inline-flex items-center gap-1.5 text-[0.72rem] font-medium uppercase tracking-[0.16em] text-clay-strong transition-colors hover:text-cocoa"
              >
                <X size={14} aria-hidden="true" /> Reset
              </button>
            )}
          </div>
        )}
          <p className="shrink-0 text-sm text-umber sm:ml-auto">{formatProductCount(filtered.length)}</p>
        </div>

        <h2 className="sr-only">Product catalogue</h2>
        {paged.length > 0 ? (
          <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-10">
            {paged.map((product, index) => (
              <CatalogProductCard
                key={product._id || `${productSlug(product)}-${index}`}
                product={product}
                index={index}
              />
            ))}
          </div>
        ) : (
          <p className="mt-16 text-center text-umber">
            {hasActiveFilters ? "No products match these filters." : "No products are available yet."}
          </p>
        )}

        {totalPages > 1 && (
          <div className="mt-16 flex flex-wrap items-center justify-center gap-2">
            {pageNumbers.map((pageNumber, index) => {
              const previous = pageNumbers[index - 1];
              return (
                <Fragment key={pageNumber}>
                  {previous && pageNumber - previous > 1 && (
                    <span className="px-1 text-sm text-umber" aria-hidden="true">
                      …
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => updateParam("page", String(pageNumber))}
                    aria-current={pageNumber === currentPage ? "page" : undefined}
                    className={`h-10 w-10 shrink-0 rounded-full border text-sm transition-colors motion-safe:active:scale-95 ${pageNumber === currentPage ? "border-cocoa bg-cocoa text-cream" : "border-oat text-umber hover:border-clay hover:text-clay-strong"}`}
                  >
                    {pageNumber}
                  </button>
                </Fragment>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
