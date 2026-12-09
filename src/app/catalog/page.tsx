"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { StorefrontProduct } from "@/services/catalogService";
import {
  getEffectiveUnitPrice,
  storefrontService,
} from "@/services/storefrontService";
import { Category, SUIT_WAISTCOAT_METERS } from "@/types/domain";
import { ProductCard } from "@/components/store/ProductCard";

type SortOption = "featured" | "newest" | "price_asc" | "price_desc";

function CatalogContent() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") ?? "all";
  const initialCol = searchParams.get("collection") ?? "all";

  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(initialCat);
  const [collectionFilter, setCollectionFilter] = useState(initialCol);
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [colorFilter, setColorFilter] = useState("all");
  const [waistcoatFilter, setWaistcoatFilter] = useState("all");
  const [waistcoatOnly, setWaistcoatOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("featured");

  useEffect(() => {
    let active = true;
    storefrontService.listPublishedProducts().then(({ products: p, categories: c }) => {
      if (!active) return;
      setProducts(p);
      setCategories(c);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const regularCategories = categories.filter((c) => c.kind === "category");
  const collections = categories.filter((c) => c.kind === "collection");

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const productSeasons = (product: StorefrontProduct): string[] => {
    const cat = categoryById.get(product.categoryId);
    return cat?.seasons ?? [];
  };

  const allSeasons = Array.from(
    new Set(categories.flatMap((c) => c.seasons ?? []))
  ).sort();
  const allColors = Array.from(
    new Set(products.flatMap((p) => p.colors.map((c) => c.name)))
  ).sort();

  const filtered = products
    .filter((product) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q);

      const matchesCategory =
        categoryFilter === "all" || product.categoryId === categoryFilter;

      const matchesCollection =
        collectionFilter === "all" ||
        product.collectionIds.includes(collectionFilter) ||
        categories.some(
          (c) =>
            c.slug === collectionFilter && product.collectionIds.includes(c.id)
        );

      const matchesSeason =
        seasonFilter === "all" ||
        productSeasons(product).includes(seasonFilter);

      const matchesColor =
        colorFilter === "all" ||
        product.colors.some((c) => c.name === colorFilter);

      const matchesWaistcoat =
        waistcoatFilter === "all" ||
        (waistcoatFilter === "waistcoat" && product.waistcoatEnabled) ||
        (waistcoatFilter === "no_waistcoat" && !product.waistcoatEnabled);

      // "Suits with waistcoat only" = products that can actually fulfill a
      // waistcoat suit right now (option enabled and enough meters).
      const matchesWaistcoatOnly =
        !waistcoatOnly ||
        (product.waistcoatEnabled &&
          product.stockMeters >= SUIT_WAISTCOAT_METERS);

      const price = getEffectiveUnitPrice(product);
      const maxP = maxPrice ? Number(maxPrice) : null;
      const matchesPrice = maxP === null || Number.isNaN(maxP) || price <= maxP;

      const matchesAvailability = !inStockOnly || product.stockMeters > 0;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesCollection &&
        matchesSeason &&
        matchesColor &&
        matchesWaistcoat &&
        matchesWaistcoatOnly &&
        matchesPrice &&
        matchesAvailability
      );
    })
    .sort((a, b) => {
      if (sortBy === "price_asc") {
        return getEffectiveUnitPrice(a) - getEffectiveUnitPrice(b);
      }
      if (sortBy === "price_desc") {
        return getEffectiveUnitPrice(b) - getEffectiveUnitPrice(a);
      }
      if (sortBy === "newest") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      // Featured first
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setCollectionFilter("all");
    setSeasonFilter("all");
    setColorFilter("all");
    setWaistcoatFilter("all");
    setWaistcoatOnly(false);
    setMaxPrice("");
    setInStockOnly(false);
    setSortBy("featured");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Product Catalog
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Filter by category, season, color, waistcoat option, price, and fabric stock.
          </p>
        </div>
        <div className="text-xs font-medium text-stone-500">
          Showing {filtered.length} of {products.length} published items
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="search"
              aria-label="Search store products"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search suits, kurtas, fabrics, SKU..."
              className="w-full rounded-xl border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-800 focus:outline-hidden"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-stone-400" />
            <label htmlFor="store-sort" className="text-xs font-medium text-stone-600">
              Sort:
            </label>
            <select
              id="store-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 border-t border-stone-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-cat"
              className="block text-[11px] font-medium text-stone-500"
            >
              Category
            </label>
            <select
              id="filter-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Categories</option>
              {regularCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-col"
              className="block text-[11px] font-medium text-stone-500"
            >
              Collection
            </label>
            <select
              id="filter-col"
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-season"
              className="block text-[11px] font-medium text-stone-500"
            >
              Season
            </label>
            <select
              id="filter-season"
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Seasons</option>
              {allSeasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-color"
              className="block text-[11px] font-medium text-stone-500"
            >
              Color
            </label>
            <select
              id="filter-color"
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Colors</option>
              {allColors.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-waistcoat"
              className="block text-[11px] font-medium text-stone-500"
            >
              Waistcoat
            </label>
            <select
              id="filter-waistcoat"
              value={waistcoatFilter}
              onChange={(e) => setWaistcoatFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">Any Option</option>
              <option value="waistcoat">Offers Waistcoat</option>
              <option value="no_waistcoat">Suit Only</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-price"
              className="block text-[11px] font-medium text-stone-500"
            >
              Max Price (PKR)
            </label>
            <input
              id="filter-price"
              type="number"
              min={0}
              step={500}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="e.g., 8000"
              className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={waistcoatOnly}
                onChange={(e) => setWaistcoatOnly(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-emerald-800"
              />
              Suits with Waistcoat Only
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-emerald-800"
              />
              In Stock Only
            </label>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              <RotateCcw className="h-3 w-3" /> Reset Filters
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl bg-stone-200"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center">
          <h2 className="text-base font-semibold text-stone-900">
            No matching products found
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Try clearing one of your color, waistcoat, season, or price filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function StoreCatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="h-64 animate-pulse rounded-2xl bg-stone-200" />
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}
