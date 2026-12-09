"use client";

import React, { useEffect, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Edit3,
  FolderPlus,
  Plus,
  Search,
  Star,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { formatCurrency } from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import {
  catalogService,
  StorefrontProduct,
} from "@/services/catalogService";
import { Category, KNOWN_SEASONS, ProductStatus } from "@/types/domain";
import {
  AccessDenied,
  Badge,
  Card,
  Modal,
  PageHeader,
} from "@/components/ui/Primitives";
import { ProductStatusBadge } from "@/components/ui/StatusBadge";
import { ProductEditorModal } from "@/components/catalog/ProductEditorModal";

export default function CatalogPage() {
  const { can, role, dataVersion, bumpDataVersion, notify } = useAdminAuth();

  const [activeTab, setActiveTab] = useState<"products" | "categories">(
    "products"
  );
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProductStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<StorefrontProduct | null>(null);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catOrder, setCatOrder] = useState("1");
  const [catKind, setCatKind] = useState<"category" | "collection">("category");
  const [catSeasons, setCatSeasons] = useState<string[]>([]);

  useEffect(() => {
    if (!can("catalog:view")) return;
    let active = true;
    Promise.all([
      catalogService.listProducts(),
      catalogService.listCategories(),
    ]).then(([prods, cats]) => {
      if (!active) return;
      setProducts(prods);
      setCategories(cats);
    });
    return () => {
      active = false;
    };
  }, [can, dataVersion]);

  if (!can("catalog:view")) {
    return (
      <AccessDenied
        roleLabel={ROLE_DEFINITIONS[role].label}
        sectionName="Product Catalog"
      />
    );
  }

  const canWrite = can("catalog:write");
  const canPublish = can("catalog:publish_archive");

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.colors.some((c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const matchesCategory =
      categoryFilter === "all" || p.categoryId === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const handleStatusChange = async (
    product: StorefrontProduct,
    nextStatus: ProductStatus
  ) => {
    try {
      await catalogService.setProductStatus(product.id, nextStatus);
      bumpDataVersion();
      notify(`"${product.name}" marked as ${nextStatus}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update product status.",
        "error"
      );
    }
  };

  const openCategoryModal = (cat: Category | null) => {
    setEditingCategory(cat);
    if (cat) {
      setCatName(cat.name);
      setCatSlug(cat.slug);
      setCatDesc(cat.description);
      setCatOrder(String(cat.displayOrder));
      setCatKind(cat.kind);
      setCatSeasons(cat.seasons ?? []);
    } else {
      setCatName("");
      setCatSlug("");
      setCatDesc("");
      setCatOrder(String(categories.length + 1));
      setCatKind("category");
      setCatSeasons([]);
    }
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await catalogService.saveCategory({
        id: editingCategory?.id,
        name: catName,
        slug: catSlug,
        description: catDesc,
        displayOrder: Number(catOrder) || 1,
        kind: catKind,
        seasons: catSeasons,
      });
      setCatModalOpen(false);
      bumpDataVersion();
      notify(
        editingCategory
          ? `Updated "${catName.trim()}".`
          : `Created "${catName.trim()}".`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save category.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Catalog"
        description="Manage unstitched fabric products, colors, meter stock, categories, and seasons."
        actions={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openCategoryModal(null)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 sm:min-h-0"
              >
                <FolderPlus className="h-4 w-4 text-stone-600" />
                Add Category / Collection
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 sm:min-h-0"
              >
                <Plus className="h-4 w-4" />
                Create Product
              </button>
            </div>
          ) : null
        }
      />

      {/* Tabs */}
      <div
        className="flex border-b border-stone-200"
        role="tablist"
        aria-label="Catalog sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "products"}
          onClick={() => setActiveTab("products")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === "products"
              ? "border-emerald-800 text-emerald-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "categories"}
          onClick={() => setActiveTab("categories")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === "categories"
              ? "border-emerald-800 text-emerald-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Categories &amp; Collections ({categories.length})
        </button>
      </div>

      {activeTab === "products" ? (
        <div className="space-y-4">
          {/* Search & Filters */}
          <Card className="p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="search"
                  aria-label="Search products or SKUs"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by product name or SKU..."
                  className="w-full rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm focus:border-emerald-700 focus:outline-hidden"
                />
              </div>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="all">All Categories</option>
                {categories
                  .filter((c) => c.kind === "category")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>

              <select
                aria-label="Filter by publish status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | ProductStatus)
                }
                className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </Card>

          {/* Products Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-stone-200 text-sm">
                <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock &amp; Colors</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {filteredProducts.map((product) => {
                    const primaryImg =
                      product.images.find((i) => i.isPrimary) ??
                      product.images[0];
                    return (
                      <tr key={product.id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {primaryImg ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={primaryImg.url}
                                alt={primaryImg.alt}
                                className="h-12 w-12 shrink-0 rounded-lg border border-stone-200 object-cover"
                              />
                            ) : (
                              <div className="h-12 w-12 shrink-0 rounded-lg bg-stone-100" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-medium text-stone-900">
                                <span className="truncate">{product.name}</span>
                                {product.isFeatured ? (
                                  <Star
                                    className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500"
                                    aria-label="Featured product"
                                  />
                                ) : null}
                              </div>
                              <div className="mt-0.5 font-mono text-xs text-stone-500">
                                {product.sku} · {product.images.length} image(s)
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-700">
                          <div>{product.categoryName}</div>
                          {product.visibility === "hidden" ? (
                            <span className="text-[11px] text-stone-400">
                              Hidden from storefront
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {product.salePrice ? (
                            <div>
                              <div className="font-semibold text-emerald-800">
                                {formatCurrency(product.salePrice)}
                              </div>
                              <div className="text-xs text-stone-400 line-through">
                                {formatCurrency(product.basePrice)}
                              </div>
                            </div>
                          ) : (
                            <div className="font-semibold text-stone-900">
                              {formatCurrency(product.basePrice)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-medium text-stone-800">
                            {product.stockMeters}m fabric
                            {product.waistcoatEnabled ? " · +waistcoat" : ""}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {product.colors.slice(0, 4).map((c) => (
                              <span
                                key={c.id}
                                title={`${c.name} ${c.hex}`}
                                className="h-3.5 w-3.5 rounded-full border border-stone-300"
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                            <span className="text-[10px] text-stone-500">
                              {product.colors.length} color(s)
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <ProductStatusBadge status={product.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {canWrite ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(product);
                                  setProductModalOpen(true);
                                }}
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                              >
                                <Edit3 className="h-3.5 w-3.5" /> Edit
                              </button>
                            ) : null}

                            {canPublish && product.status !== "published" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(product, "published")
                                }
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 sm:min-h-0 sm:px-2.5"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Publish
                              </button>
                            ) : null}

                            {canPublish && product.status !== "archived" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(product, "archived")
                                }
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                              >
                                <Archive className="h-3.5 w-3.5" /> Archive
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredProducts.length === 0 ? (
              <p className="p-8 text-center text-sm text-stone-500">
                No products match your search or filters.
              </p>
            ) : null}
          </Card>
        </div>
      ) : (
        /* Categories & Collections Tab */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-200 text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Seasons</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-stone-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">
                      #{cat.displayOrder}
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {cat.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-stone-600">
                      {cat.slug}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={cat.kind === "collection" ? "indigo" : "emerald"}
                      >
                        {cat.kind === "collection" ? "Collection" : "Category"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {cat.seasons && cat.seasons.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {cat.seasons.map((s) => (
                            <span
                              key={s}
                              className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {cat.description}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => openCategoryModal(cat)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                      ) : (
                        <span className="text-xs text-stone-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Product Create/Edit Modal */}
      <ProductEditorModal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        editingProduct={editingProduct}
        categories={categories}
        onSaved={(msg) => {
          bumpDataVersion();
          notify(msg);
        }}
        onError={(msg) => notify(msg, "error")}
      />

      {/* Category Create/Edit Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={
          editingCategory
            ? `Edit ${editingCategory.name}`
            : "Create Category / Collection"
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cat-name"
                className="block text-xs font-medium text-stone-700"
              >
                Name *
              </label>
              <input
                id="cat-name"
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cat-slug"
                className="block text-xs font-medium text-stone-700"
              >
                Slug
              </label>
              <input
                id="cat-slug"
                type="text"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="auto-generated if blank"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cat-kind"
                className="block text-xs font-medium text-stone-700"
              >
                Kind
              </label>
              <select
                id="cat-kind"
                value={catKind}
                onChange={(e) =>
                  setCatKind(e.target.value as "category" | "collection")
                }
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="category">Category</option>
                <option value="collection">Seasonal / Featured Collection</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="cat-order"
                className="block text-xs font-medium text-stone-700"
              >
                Display Order
              </label>
              <input
                id="cat-order"
                type="number"
                min={1}
                value={catOrder}
                onChange={(e) => setCatOrder(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-stone-700">
              Seasons
            </span>
            <div className="mt-1 flex flex-wrap gap-2">
              {KNOWN_SEASONS.map((season) => {
                const checked = catSeasons.includes(season);
                return (
                  <label
                    key={season}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      checked
                        ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                        : "border-stone-300 bg-white text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() =>
                        setCatSeasons((prev) =>
                          checked
                            ? prev.filter((s) => s !== season)
                            : [...prev, season]
                        )
                      }
                    />
                    {season}
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-[11px] text-stone-500">
              Select one or more seasons for this category.
            </p>
          </div>

          <div>
            <label
              htmlFor="cat-desc"
              className="block text-xs font-medium text-stone-700"
            >
              Description
            </label>
            <textarea
              id="cat-desc"
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 sm:min-h-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-0"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
