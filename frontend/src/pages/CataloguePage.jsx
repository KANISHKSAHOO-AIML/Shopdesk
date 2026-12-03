import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Layers,
  LayoutGrid,
  Rotate3d,
  Plus,
  SlidersHorizontal,
  Eye,
  Edit2,
  Trash2,
  Check,
  PackagePlus,
  DollarSign,
  Tag,
  Cpu,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useCatalogueStore from '../stores/catalogueStore';
import useAuthStore from '../stores/authStore';
import useShowcaseStore from '../stores/showcaseStore';
import PageTransition from '../components/ui/PageTransition';
import SearchBar from '../components/ui/SearchBar';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import ProductCarousel3D from '../components/three/ProductCarousel3D';

const CATEGORY_BADGE_COLORS = {
  'Groceries & Staples': 'text-cyan-300 border-cyan-400/40 bg-cyan-950/60',
  'Beverages & Dairy': 'text-emerald-300 border-emerald-400/40 bg-emerald-950/60',
  'Snacks & Packaged Foods': 'text-amber-300 border-amber-400/40 bg-amber-950/60',
  'Household & Daily Essentials': 'text-pink-300 border-pink-400/40 bg-pink-950/60',
};

export const CataloguePage = () => {
  const {
    products,
    categories,
    filters,
    hydrated,
    fetchProducts,
    fetchCategories,
    searchProducts,
    filterByCategory,
    sortProducts,
    resetFilters,
    getFilteredProducts,
    createProduct,
    updateProduct,
    deleteProduct,
  } = useCatalogueStore();

  useEffect(() => {
    if (!hydrated && products.length === 0) {
      fetchProducts();
      fetchCategories();
    }
  }, [hydrated, products.length, fetchProducts, fetchCategories]);

  const { isAdmin } = useAuthStore();
  const { busy: showcaseBusy, loadShowcaseData } = useShowcaseStore();

  const handleLoadShowcase = async () => {
    if (showcaseBusy) return;
    try {
      const res = await loadShowcaseData();
      if (res?.success) {
        toast.success(
          res.source === 'supabase'
            ? 'Showcase shop dataset loaded into Supabase!'
            : 'Opt-in Showcase demo loaded (local presentation mode)'
        );
      } else {
        toast.error(res?.error || 'Failed to load showcase demo data');
      }
    } catch (err) {
      toast.error(err?.message || 'Showcase load failed');
    }
  };

  const [viewMode, setViewMode] = useState('3d'); // '3d' | 'grid'
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    price: '',
    costPrice: '',
    stock: '',
    threshold: 10,
    description: '',
    imageUrl: '',
    dimensions: '',
    weight: '',
  });

  const filteredProducts = getFilteredProducts();

  const handleOpenDetail = (product) => {
    setSelectedProduct(product);
    setIsDetailModalOpen(true);
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      sku: '',
      category: categories[0]?.name || '',
      price: '',
      costPrice: '',
      stock: '',
      threshold: '10',
      description: '',
      imageUrl: '',
      dimensions: '',
      weight: '',
    });
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: product.price.toString(),
      costPrice: (product.costPrice ?? '').toString(),
      stock: product.stock.toString(),
      threshold: product.threshold?.toString() || '10',
      description: product.description || '',
      imageUrl: product.imageUrl || '',
      dimensions: product.dimensions || '',
      weight: product.weight || '',
    });
    setIsFormModalOpen(true);
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    if (window.confirm('Delete this product from the store catalogue?')) {
      try {
        await deleteProduct(id);
        toast.success('Product removed from catalogue & inventory.');
        if (selectedProduct?.id === id) {
          setIsDetailModalOpen(false);
        }
      } catch (err) {
        toast.error('Failed to remove product');
      }
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          name: formData.name,
          sku: formData.sku,
          category: formData.category,
          price: parseFloat(formData.price) || 0,
          costPrice: parseFloat(formData.costPrice) || 0,
          stock: parseInt(formData.stock, 10) || 0,
          threshold: parseInt(formData.threshold, 10) || 10,
          description: formData.description,
          imageUrl: formData.imageUrl,
          dimensions: formData.dimensions,
          weight: formData.weight,
        });
        toast.success('Product details updated & synced.');
      } else {
        await createProduct({
          name: formData.name,
          sku: formData.sku,
          category: formData.category,
          price: parseFloat(formData.price) || 0,
          costPrice: parseFloat(formData.costPrice) || 0,
          stock: parseInt(formData.stock, 10) || 0,
          threshold: parseInt(formData.threshold, 10) || 10,
          description: formData.description,
          imageUrl: formData.imageUrl,
          dimensions: formData.dimensions,
          weight: formData.weight,
        });
        toast.success('New product added to catalogue & inventory.');
      }
      setIsFormModalOpen(false);
    } catch (err) {
      toast.error('Error saving product data.');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        {/* Top Header & View Controls Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest">
              <Layers className="w-3.5 h-3.5 text-cyan-accent" />
              3D Product Shelf &amp; Pricing Matrix
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
              Store Product Catalogue
            </h1>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* View Mode Toggle: 3D Carousel vs Grid */}
            <div className="p-1 rounded-xl bg-navy-950/80 border border-white/10 flex items-center">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                  ${viewMode === '3d'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-glow-cyan'
                    : 'text-slate-400 hover:text-white'}
                `}
              >
                <Rotate3d className="w-4 h-4" />
                <span>3D Carousel</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                  ${viewMode === 'grid'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-glow-cyan'
                    : 'text-slate-400 hover:text-white'}
                `}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Grid View</span>
              </button>
            </div>

            {/* Add Product Button (Admin) */}
            {isAdmin && (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleOpenAdd}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold font-mono tracking-wider uppercase flex items-center gap-2 shadow-glow-cyan"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* Filters, Categories & Search Bar */}
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              <button
                type="button"
                onClick={() => filterByCategory('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-medium whitespace-nowrap transition-all border ${
                  filters.category === 'all'
                    ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-glow-cyan scale-105'
                    : 'bg-navy-900/60 border-white/10 text-slate-400 hover:text-white hover:border-white/20'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => {
                const isSelected = filters.category === cat.id || filters.category === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => filterByCategory(cat.id)}
                    className={`
                      px-3.5 py-1.5 rounded-xl text-xs font-mono font-medium whitespace-nowrap transition-all border
                      ${isSelected
                        ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-glow-cyan scale-105'
                        : 'bg-navy-900/60 border-white/10 text-slate-400 hover:text-white hover:border-white/20'}
                    `}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {/* Sort Selector & Search */}
            <div className="flex items-center gap-3">
              <SearchBar
                value={filters.search}
                onChange={searchProducts}
                placeholder="Search name, SKU, specs..."
              />

              <div className="relative">
                <select
                  value={filters.sortBy}
                  onChange={(e) => sortProducts(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-navy-900/80 border border-white/10 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400 cursor-pointer"
                >
                  <option value="name-asc">Sort: Name (A-Z)</option>
                  <option value="name-desc">Sort: Name (Z-A)</option>
                  <option value="price-asc">Sort: Price (Low-High)</option>
                  <option value="price-desc">Sort: Price (High-Low)</option>
                  <option value="stock-desc">Sort: Stock (Highest)</option>
                  <option value="stock-asc">Sort: Stock (Lowest)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* View Content Display */}
        {filteredProducts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-10 sm:p-14 rounded-3xl glass-panel-glow border border-cyan-400/30 text-center relative overflow-hidden bg-navy-950/80 my-4"
          >
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-400/40 flex items-center justify-center mx-auto mb-4 text-cyan-400 shadow-glow-cyan">
              <Layers className="w-8 h-8 animate-pulse" />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold font-mono text-white mb-2">
              {filters.search || filters.category !== 'all' ? 'No Matching Products Found' : 'Catalogue Is Empty'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 font-mono max-w-md mx-auto mb-6 leading-relaxed">
              {filters.search || filters.category !== 'all'
                ? 'Try adjusting your search query or resetting category filters to inspect other items.'
                : 'Zero pre-initialized data mode active. Add your first store product or load everyday shop showcase data for a live demo.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {filters.search || filters.category !== 'all' ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-3 rounded-xl font-mono font-bold text-xs bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 inline-flex items-center gap-2 transition-all"
                >
                  RESET SEARCH &amp; FILTERS
                </button>
              ) : (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleOpenAdd}
                      className="px-6 py-3 rounded-xl font-mono font-bold text-xs bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500 text-black hover:opacity-95 shadow-lg shadow-cyan-500/30 inline-flex items-center gap-2 transition-all hover:scale-105 active:scale-95"
                    >
                      <Plus className="w-4 h-4 text-black" />
                      ADD YOUR FIRST PRODUCT
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLoadShowcase}
                    disabled={showcaseBusy}
                    className="px-5 py-3 rounded-xl font-mono font-bold text-xs bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 inline-flex items-center gap-2 transition-all hover:scale-105 active:scale-95 disabled:opacity-60"
                  >
                    <Sparkles className={`w-4 h-4 text-cyan-300 ${showcaseBusy ? 'animate-pulse' : ''}`} />
                    {showcaseBusy ? 'LOADING SHOWCASE...' : 'LOAD SHOWCASE DATA'}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        ) : (
        <AnimatePresence mode="wait">
          {viewMode === '3d' ? (
            <motion.div
              key="3d-view"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.3 }}
            >
              <ProductCarousel3D
                products={filteredProducts}
                onSelectProduct={handleOpenDetail}
                onFallback2D={() => setViewMode('grid')}
              />
            </motion.div>
          ) : (
            <motion.div
              key="grid-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
            >
              {filteredProducts.map((product) => (
                <motion.div
                  key={product.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  whileHover={{ y: -6, transition: { duration: 0.2 } }}
                  className="group relative rounded-2xl glass-card overflow-hidden flex flex-col justify-between cursor-pointer"
                  onClick={() => handleOpenDetail(product)}
                >
                  {/* Category Accent top border */}
                  <div
                    className="h-1 w-full"
                    style={{ backgroundColor: product.color || '#00d4ff' }}
                  />

                  {/* Image container */}
                  <div className="relative h-44 overflow-hidden bg-navy-950 flex items-center justify-center">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108 opacity-85"
                      />
                    ) : (
                      <Cpu className="w-12 h-12 text-cyan-400/50" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-transparent to-transparent" />

                    {/* Category pill */}
                    <span
                      className={`absolute top-3 left-3 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border backdrop-blur-md ${
                        CATEGORY_BADGE_COLORS[product.category] || 'text-cyan-400 border-cyan-400/40 bg-cyan-950/50'
                      }`}
                    >
                      {product.category}
                    </span>

                    {/* Stock status badge */}
                    <div className="absolute bottom-3 right-3">
                      <StatusBadge status={product.status} count={product.stock} />
                    </div>
                  </div>

                  {/* Body Info */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {product.sku}
                      </div>
                      <h4 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors mt-0.5 line-clamp-1">
                        {product.name}
                      </h4>
                      <p className="text-xs text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    {/* Bottom Pricing & Actions */}
                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] font-mono text-slate-400 uppercase">PRICE</span>
                        <div className="text-base font-extrabold font-mono text-cyan-accent">
                          ${product.price?.toLocaleString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(product)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors"
                              title="Edit Product Details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDelete(product.id, e)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(product)}
                          className="p-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 transition-colors"
                          title="Inspect Product Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        )}

        {/* Product Detail Modal */}
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={selectedProduct?.name || 'Component Schematics'}
          subtitle={`SKU: ${selectedProduct?.sku || ''} • CATEGORY: ${selectedProduct?.category?.toUpperCase() || ''}`}
        >
          {selectedProduct && (
            <div className="space-y-6">
              <div className="relative h-60 rounded-2xl overflow-hidden border border-cyan-500/30 bg-navy-950 flex items-center justify-center">
                {selectedProduct.imageUrl ? (
                  <img
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Cpu className="w-16 h-16 text-cyan-400/50" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4">
                  <StatusBadge status={selectedProduct.status} count={selectedProduct.stock} />
                </div>
              </div>

              <div>
                <h4 className="text-xs font-mono uppercase text-cyan-400 font-bold mb-1">
                  Functional Specifications
                </h4>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {selectedProduct.description}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-navy-950/60 border border-white/10">
                  <span className="text-[10px] font-mono text-slate-400">PRICE</span>
                  <div className="text-base font-bold font-mono text-cyan-accent">
                    ${selectedProduct.price?.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-navy-950/60 border border-white/10">
                  <span className="text-[10px] font-mono text-slate-400">RESERVE STOCK</span>
                  <div className="text-base font-bold font-mono text-white">
                    {selectedProduct.stock} units
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-navy-950/60 border border-white/10">
                  <span className="text-[10px] font-mono text-slate-400">THRESHOLD</span>
                  <div className="text-base font-bold font-mono text-amber-400">
                    {selectedProduct.threshold || 10} units
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-navy-950/60 border border-white/10">
                  <span className="text-[10px] font-mono text-slate-400">FORM FACTOR</span>
                  <div className="text-xs font-bold font-mono text-slate-200 truncate mt-1">
                    {selectedProduct.dimensions || 'Standard Bay'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailModalOpen(false);
                      handleOpenEdit(selectedProduct);
                    }}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold font-mono text-white transition-all flex items-center gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Modify Specs
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="px-5 py-2 rounded-xl cyber-button-primary text-xs font-bold font-mono uppercase"
                >
                  Close Schematics
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Add/Edit Product Modal */}
        <Modal
          isOpen={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          title={editingProduct ? 'Edit Product Details' : 'Add New Store Product'}
          subtitle={editingProduct ? `SKU: ${editingProduct.sku}` : 'Add an everyday shop item to Catalogue & Inventory'}
        >
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Basmati Rice (5kg)"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  SKU Identifier
                </label>
                <input
                  type="text"
                  required
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="e.g. GRC-001"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  list="shop-categories-datalist"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g. Groceries & Staples, Beverages & Dairy"
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs text-white"
                />
                <datalist id="shop-categories-datalist">
                  {categories.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Selling Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Cost Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.costPrice}
                  onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                  Initial Stock
                </label>
                <input
                  type="number"
                  required
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  placeholder="0"
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-slate-300 mb-1">
                Product Description &amp; Pack Notes
              </label>
              <textarea
                rows="3"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Everyday local shop item description, pack size, or shelf notes..."
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-mono text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl cyber-button-primary text-xs font-mono uppercase font-bold"
              >
                {editingProduct ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </PageTransition>
  );
};

export default CataloguePage;
