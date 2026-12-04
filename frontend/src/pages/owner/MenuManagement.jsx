import React, { useState, useEffect } from "react";
import { gooeyToast } from "goey-toast";
import API from "../../services/api";
import {
  Plus,
  Edit3,
  Trash2,
  Image as ImageIcon,
  X,
  Folder,
  AlertTriangle,
  Sparkles,
  Layers,
  Package,
  Search,
  Flame,
  Scale,
  ChefHat,
  CheckCircle2,
  Tag,
  Percent,
} from "lucide-react";

export default function MenuManagement() {
  const [menus, setMenus] = useState([]);
  const [categories, setCategories] = useState(["Makanan", "Minuman", "Snack"]);
  const [inventoryItems, setInventoryItems] = useState([]); // Daftar bahan baku gudang untuk BOM
  const [loading, setLoading] = useState(true);

  // State Filter & Pencarian Kategori
  const [selectedCategoryTab, setSelectedCategoryTab] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showPromoModal, setShowPromoModal] = useState(false); // Modal untuk buat/kelola Promo
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // State untuk mode Edit atau Tambah Menu
  const [editingId, setEditingId] = useState(null);

  // Form Menu State
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [category, setCategory] = useState("Makanan");
  const [isAvailable, setIsAvailable] = useState(true);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  // State untuk Fitur Bundle / Add-On Berharga & Level Kepedasan Dinamis
  const [isBundle, setIsBundle] = useState(false);
  const [bundleItems, setBundleItems] = useState([]);
  const [bundleOptions, setBundleOptions] = useState([]);

  // State untuk Integrasi Inventaris / Resep (BOM)
  const [ingredients, setIngredients] = useState([]);

  // Form Category State
  const [newCategoryName, setNewCategoryName] = useState("");

  // State untuk Fitur Promo (Promo Kemerdekaan, dll)
  const [promoName, setPromoName] = useState("");
  const [promoType, setPromoType] = useState("percentage"); // 'percentage' atau 'fixed'
  const [promoValue, setPromoValue] = useState(""); // Nilai potongan
  const [selectedPromoMenus, setSelectedPromoMenus] = useState([]); // Daftar ID menu yang dipilih untuk promo

  useEffect(() => {
    fetchMenus();
    fetchCategories();
    fetchInventory();
  }, []);

  const fetchMenus = async () => {
    try {
      const res = await API.get("/menus");
      setMenus(res.data);
    } catch (err) {
      console.error("Gagal memuat daftar menu", err);
      gooeyToast.error("Gagal memuat daftar menu.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await API.get("/categories");
      if (res.data && res.data.length > 0) {
        const normalized = res.data.map((c) =>
          typeof c === "object" && c !== null ? c.name || c.categoryName : c,
        );
        setCategories(normalized);
      }
    } catch (err) {
      console.log("Menggunakan kategori default lokal");
    }
  };

  const fetchInventory = async () => {
    try {
      const res = await API.get("/inventory");
      setInventoryItems(res.data);
    } catch (err) {
      console.error("Gagal memuat data inventaris gudang", err);
    }
  };

  const formatRupiah = (value) => {
    if (!value) return "";
    const numberString = value.toString().replace(/[^,\d]/g, "");
    const split = numberString.split(",");
    const sisa = split[0].length % 3;
    let rupiah = split[0].substr(0, sisa);
    const ribuan = split[0].substr(sisa).match(/\d{3}/gi);

    if (ribuan) {
      const separator = sisa ? "." : "";
      rupiah += separator + ribuan.join(".");
    }

    return split[1] !== undefined ? rupiah + "," + split[1] : rupiah;
  };

  const handlePriceChange = (e) => {
    setPrice(formatRupiah(e.target.value));
  };

  const handleOriginalPriceChange = (e) => {
    setOriginalPrice(formatRupiah(e.target.value));
  };

  const handleOpenAddModal = () => {
    setEditingId(null);
    setName("");
    setSku("");
    setDescription("");
    setPrice("");
    setOriginalPrice("");
    setCategory(categories[0] || "Makanan");
    setIsAvailable(true);
    setImageFile(null);
    setImagePreview("");
    setIsBundle(false);
    setBundleItems([]);
    setBundleOptions([
      {
        title: "LEVEL KEPEDASAN",
        choices: [
          { name: "Tidak Pedas", price: 0 },
          { name: "Level 1", price: 0 },
          { name: "Level 2", price: 0 },
          { name: "Level 3", price: 0 },
        ],
      },
    ]);
    setIngredients([]);
    setShowModal(true);
  };

  const handleOpenEditModal = (menu) => {
    setEditingId(menu._id);
    setName(menu.name);
    setSku(menu.sku || "");
    setDescription(menu.description || "");
    setPrice(formatRupiah(menu.price));
    setOriginalPrice(
      menu.originalPrice ? formatRupiah(menu.originalPrice) : "",
    );
    setCategory(menu.category);
    setIsAvailable(menu.isAvailable);
    setImageFile(null);
    setImagePreview(menu.image || "");
    setIsBundle(menu.isBundle || false);
    setBundleItems(menu.bundleItems || []);

    const normalizedOptions = (menu.bundleOptions || []).map((opt) => ({
      title: opt.title || "ADD ON",
      choices: (opt.choices || []).map((c) =>
        typeof c === "string" ? { name: c, price: 0 } : c,
      ),
    }));
    setBundleOptions(normalizedOptions);

    const normalizedIngredients = (menu.ingredients || []).map((ing) => ({
      inventoryItem: ing.inventoryItem?._id || ing.inventoryItem,
      qtyNeeded: ing.qtyNeeded || 0,
    }));
    setIngredients(normalizedIngredients);

    setShowModal(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleAddBundleOption = () => {
    setBundleOptions([
      ...bundleOptions,
      { title: "ADD ON / PILIHAN", choices: [{ name: "", price: 0 }] },
    ]);
  };

  const handleRemoveBundleOption = (index) => {
    setBundleOptions(bundleOptions.filter((_, i) => i !== index));
  };

  const handleBundleOptionTitleChange = (index, title) => {
    const updated = [...bundleOptions];
    updated[index].title = title;
    setBundleOptions(updated);
  };

  const handleAddChoice = (optIndex) => {
    const updated = [...bundleOptions];
    updated[optIndex].choices.push({ name: "", price: 0 });
    setBundleOptions(updated);
  };

  const handleRemoveChoice = (optIndex, choiceIndex) => {
    const updated = [...bundleOptions];
    updated[optIndex].choices = updated[optIndex].choices.filter(
      (_, i) => i !== choiceIndex,
    );
    setBundleOptions(updated);
  };

  const handleChoiceFieldChange = (optIndex, choiceIndex, field, value) => {
    const updated = [...bundleOptions];
    updated[optIndex].choices[choiceIndex][field] = value;
    setBundleOptions(updated);
  };

  const handleAddIngredientRow = () => {
    if (inventoryItems.length === 0) {
      gooeyToast.error(
        "Data inventaris gudang kosong. Tambahkan dulu di menu Stok.",
      );
      return;
    }
    setIngredients([
      ...ingredients,
      { inventoryItem: inventoryItems[0]._id, qtyNeeded: 1 },
    ]);
  };

  const handleRemoveIngredientRow = (index) => {
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  const handleIngredientChange = (index, field, value) => {
    const updated = [...ingredients];
    updated[index][field] = value;
    setIngredients(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const rawPrice = Number(price.replace(/\./g, ""));
      const rawOriginalPrice = originalPrice
        ? Number(originalPrice.replace(/\./g, ""))
        : 0;

      const formData = new FormData();
      formData.append("name", name);
      formData.append("sku", sku);
      formData.append("description", description);
      formData.append("price", rawPrice);
      formData.append("originalPrice", rawOriginalPrice);
      formData.append("category", category);
      formData.append("isAvailable", isAvailable);
      formData.append("isBundle", isBundle);
      formData.append("bundleItems", JSON.stringify(bundleItems));
      formData.append("bundleOptions", JSON.stringify(bundleOptions));
      formData.append("ingredients", JSON.stringify(ingredients));

      if (imageFile) {
        formData.append("image", imageFile);
      }

      if (editingId) {
        await API.put(`/menus/${editingId}`, formData);
        gooeyToast.success("Menu & Resep Inventaris berhasil diperbarui!");
      } else {
        await API.post("/menus", formData);
        gooeyToast.success(
          "Menu & Resep Inventaris baru berhasil ditambahkan!",
        );
      }

      setShowModal(false);
      fetchMenus();
    } catch (err) {
      console.error("Gagal menyimpan menu", err);
      gooeyToast.error(err.response?.data?.error || "Gagal menyimpan menu.");
    } finally {
      setSubmitting(false);
    }
  };

  // Handler Submit untuk Fitur Promo Massal
  const handleApplyPromo = async (e) => {
    e.preventDefault();
    if (!promoName.trim())
      return gooeyToast.error("Masukkan nama promo terlebih dahulu!");
    if (selectedPromoMenus.length === 0)
      return gooeyToast.error("Pilih minimal satu menu untuk promo ini!");
    if (!promoValue || Number(promoValue) <= 0)
      return gooeyToast.error("Masukkan besar potongan harga yang valid!");

    setSubmitting(true);
    try {
      for (const menuId of selectedPromoMenus) {
        const targetMenu = menus.find((m) => m._id === menuId);
        if (!targetMenu) continue;

        const currentOriginalPrice =
          targetMenu.originalPrice &&
          targetMenu.originalPrice > targetMenu.price
            ? targetMenu.originalPrice
            : targetMenu.price;

        let newDiscountedPrice = currentOriginalPrice;

        if (promoType === "percentage") {
          const discount = (currentOriginalPrice * Number(promoValue)) / 100;
          newDiscountedPrice = Math.round(currentOriginalPrice - discount);
        } else {
          newDiscountedPrice = Math.max(
            0,
            currentOriginalPrice - Number(promoValue),
          );
        }

        const formData = new FormData();
        formData.append("name", targetMenu.name);
        formData.append("sku", targetMenu.sku || "");
        formData.append("description", targetMenu.description || "");
        formData.append("price", newDiscountedPrice);
        formData.append("originalPrice", currentOriginalPrice);
        formData.append("category", targetMenu.category);
        formData.append("isAvailable", targetMenu.isAvailable);
        formData.append("isBundle", targetMenu.isBundle || false);
        formData.append(
          "bundleItems",
          JSON.stringify(targetMenu.bundleItems || []),
        );
        formData.append(
          "bundleOptions",
          JSON.stringify(targetMenu.bundleOptions || []),
        );
        formData.append(
          "ingredients",
          JSON.stringify(
            (targetMenu.ingredients || []).map((ing) => ({
              inventoryItem: ing.inventoryItem?._id || ing.inventoryItem,
              qtyNeeded: ing.qtyNeeded,
            })),
          ),
        );

        await API.put(`/menus/${menuId}`, formData);
      }

      gooeyToast.success(
        `Promo "${promoName}" berhasil diterapkan ke ${selectedPromoMenus.length} menu! 🎉`,
      );
      setShowPromoModal(false);
      setPromoName("");
      setPromoValue("");
      setSelectedPromoMenus([]);
      fetchMenus();
    } catch (err) {
      console.error("Gagal menerapkan promo", err);
      gooeyToast.error("Gagal menerapkan promo.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAvailability = async (menu) => {
    try {
      const formData = new FormData();
      formData.append("name", menu.name);
      formData.append("sku", menu.sku || "");
      formData.append("description", menu.description || "");
      formData.append("price", menu.price);
      formData.append("originalPrice", menu.originalPrice || 0);
      formData.append("category", menu.category);
      formData.append("isAvailable", !menu.isAvailable);
      formData.append("isBundle", menu.isBundle || false);
      formData.append("bundleItems", JSON.stringify(menu.bundleItems || []));
      formData.append(
        "bundleOptions",
        JSON.stringify(menu.bundleOptions || []),
      );
      formData.append(
        "ingredients",
        JSON.stringify(
          (menu.ingredients || []).map((ing) => ({
            inventoryItem: ing.inventoryItem?._id || ing.inventoryItem,
            qtyNeeded: ing.qtyNeeded,
          })),
        ),
      );

      await API.put(`/menus/${menu._id}`, formData);
      gooeyToast.success(
        `Status ${menu.name} diubah menjadi ${!menu.isAvailable ? "Tersedia" : "Habis"}`,
      );
      fetchMenus();
    } catch (err) {
      gooeyToast.error("Gagal memperbarui status menu.");
    }
  };

  const confirmDeleteMenu = async () => {
    if (!deleteTarget) return;
    try {
      await API.delete(`/menus/${deleteTarget._id}`);
      gooeyToast.info(`Menu "${deleteTarget.name}" berhasil dihapus.`);
      setDeleteTarget(null);
      fetchMenus();
    } catch (err) {
      gooeyToast.error("Gagal menghapus menu.");
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    const trimmedCategory = newCategoryName.trim();
    if (!trimmedCategory) return;

    try {
      await API.post("/categories", { name: trimmedCategory });
      gooeyToast.success(`Kategori "${trimmedCategory}" berhasil ditambahkan!`);
      setNewCategoryName("");
      fetchCategories();
    } catch (err) {
      if (!categories.includes(trimmedCategory)) {
        setCategories([...categories, trimmedCategory]);
      }
      setNewCategoryName("");
    }
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCategoryTarget) return;
    try {
      await API.delete(`/categories/${deleteCategoryTarget}`);
      fetchCategories();
    } catch (err) {
      setCategories(categories.filter((c) => c !== deleteCategoryTarget));
    } finally {
      setDeleteCategoryTarget(null);
    }
  };

  const filteredMenus = menus.filter((menu) => {
    const matchesSearch =
      menu.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (menu.sku &&
        menu.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (menu.description &&
        menu.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory =
      selectedCategoryTab === "Semua" ||
      menu.category?.toLowerCase() === selectedCategoryTab.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  const groupedMenus = categories.reduce((acc, cat) => {
    acc[cat] = filteredMenus.filter(
      (menu) => menu.category?.toLowerCase() === cat.toLowerCase(),
    );
    return acc;
  }, {});

  const otherMenus = filteredMenus.filter(
    (menu) =>
      !categories.some(
        (cat) => cat.toLowerCase() === menu.category?.toLowerCase(),
      ),
  );

  return (
    <div className="p-6 lg:p-10 space-y-8 max-w-7xl mx-auto font-sans antialiased text-neutral-100 bg-black min-h-screen">
      {/* HIGH-LEVEL HERO BANNER - Tema Hitam */}
      <div className="relative bg-gradient-to-r from-neutral-900 via-zinc-900 to-black rounded-[2.5rem] p-8 lg:p-10 text-white shadow-2xl overflow-hidden border border-neutral-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-neutral-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1.5 rounded-full text-[11px] font-black text-neutral-200 tracking-wider shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 animate-pulse text-neutral-300" />
              <span>SWIFT ORDERING ENTERPRISE CATALOG</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
              Manajemen Menu & Promo
            </h1>
            <p className="text-xs lg:text-sm text-neutral-400 font-medium max-w-2xl leading-relaxed">
              Pusat kendali produk kuliner, pengaturan SKU, harga promosi
              massal, varian add-on modular, serta sinkronisasi otomatis stok
              bahan baku gudang (BOM).
            </p>
          </div>

          <div className="flex items-center gap-3 bg-neutral-900/90 backdrop-blur-xl border border-neutral-800 p-4 rounded-3xl shadow-xl shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-neutral-800 text-white border border-neutral-700 flex items-center justify-center font-black shadow-sm">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-neutral-400 font-bold">
                Total Katalog Menu
              </p>
              <p className="text-base font-black text-white">
                {menus.length}{" "}
                <span className="text-xs font-medium text-neutral-400">
                  Produk Aktif
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-8">
        {/* HEADER KONTROL & PENCARIAN */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between pb-6 border-b border-neutral-800 gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              <span>Daftar Produk & Varian</span>
              <span className="text-xs font-bold bg-neutral-900 text-neutral-200 border border-neutral-700 px-2.5 py-0.5 rounded-full">
                {filteredMenus.length} Ditampilkan
              </span>
            </h2>
            <p className="text-xs text-neutral-400 font-medium">
              Filter berdasarkan kategori, cari dengan cepat, atau buat promo
              spesial.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-neutral-500">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama menu atau SKU..."
                className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-neutral-500 focus:ring-2 focus:ring-white/10 shadow-2xs font-medium transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-neutral-500 hover:text-white text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={() => setShowCategoryModal(true)}
              className="bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 px-4 py-2.5 rounded-2xl text-xs font-bold transition shadow-2xs flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Folder className="w-4 h-4 text-neutral-300" />
              <span>Kategori</span>
            </button>

            {/* Tombol Buat Promo Baru */}
            <button
              onClick={() => {
                setPromoName("");
                setPromoValue("");
                setSelectedPromoMenus([]);
                setShowPromoModal(true);
              }}
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold transition shadow-md shadow-purple-900/30 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Tag className="w-4 h-4" />
              <span>Buat Promo Menu</span>
            </button>

            <button
              onClick={handleOpenAddModal}
              className="bg-white hover:bg-neutral-200 text-black px-5 py-2.5 rounded-2xl text-xs font-bold transition shadow-lg shadow-white/10 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Menu Baru</span>
            </button>
          </div>
        </header>

        {/* TAB FILTER KATEGORI */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedCategoryTab("Semua")}
            className={`px-4.5 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer whitespace-nowrap shadow-2xs ${
              selectedCategoryTab === "Semua"
                ? "bg-white text-black shadow-md"
                : "bg-neutral-900 text-neutral-400 border border-neutral-800 hover:bg-neutral-800 hover:text-white"
            }`}
          >
            Semua Kategori ({menus.length})
          </button>
          {categories.map((cat, idx) => {
            const count = menus.filter(
              (m) => m.category?.toLowerCase() === cat.toLowerCase(),
            ).length;
            return (
              <button
                key={idx}
                onClick={() => setSelectedCategoryTab(cat)}
                className={`px-4.5 py-2.5 rounded-2xl text-xs font-bold transition cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-2 ${
                  selectedCategoryTab === cat
                    ? "bg-white text-black shadow-md"
                    : "bg-neutral-900 text-neutral-400 border border-neutral-800 hover:bg-neutral-800 hover:text-white"
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                    selectedCategoryTab === cat
                      ? "bg-neutral-200 text-black"
                      : "bg-neutral-800 text-neutral-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 space-y-3">
            <div className="w-9 h-9 border-4 border-neutral-800 border-t-white rounded-full animate-spin"></div>
            <p className="text-xs text-neutral-400 font-semibold">
              Memuat data katalog menu...
            </p>
          </div>
        ) : filteredMenus.length === 0 ? (
          <div className="text-center py-24 bg-neutral-950 border border-neutral-800 rounded-3xl shadow-2xs space-y-3">
            <div className="w-12 h-12 bg-neutral-900 text-neutral-500 rounded-2xl flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-neutral-200">
              Menu tidak ditemukan.
            </p>
            <p className="text-xs text-neutral-500 max-w-xs mx-auto">
              Coba gunakan kata kunci pencarian lain atau pilih kategori yang
              berbeda.
            </p>
          </div>
        ) : (
          /* TAMPILAN BERSEKAT SESUAI KATEGORI */
          <div className="space-y-12">
            {categories.map((cat) => {
              const catMenus = groupedMenus[cat] || [];
              if (
                selectedCategoryTab !== "Semua" &&
                selectedCategoryTab !== cat
              )
                return null;
              if (catMenus.length === 0) return null;

              return (
                <div key={cat} className="space-y-4">
                  {/* Sekat Kategori Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-neutral-900 border border-neutral-800 text-white flex items-center justify-center shadow-md font-bold text-xs">
                        <Flame className="w-4 h-4 text-amber-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-white uppercase tracking-wider">
                          {cat}
                        </h3>
                        <p className="text-[11px] text-neutral-500 font-medium">
                          {catMenus.length} produk tersedia dalam kategori ini
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Grid Produk dalam Sekat */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {catMenus.map((menu) => (
                      <div
                        key={menu._id}
                        className="bg-neutral-950 border border-neutral-800 hover:border-neutral-700 rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-2xl transition-all duration-300 group relative"
                      >
                        <div>
                          <div className="relative h-44 w-full bg-neutral-900 overflow-hidden">
                            {menu.image ? (
                              <img
                                src={menu.image}
                                alt={menu.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-neutral-500 text-xs gap-1.5 bg-neutral-900">
                                <ImageIcon className="w-6 h-6 text-neutral-600" />
                                <span className="font-medium text-[11px]">
                                  Tidak ada foto
                                </span>
                              </div>
                            )}

                            <div className="absolute top-3 right-3 flex flex-col gap-1.5 items-end">
                              <button
                                onClick={() => handleToggleAvailability(menu)}
                                title="Klik untuk ubah ketersediaan"
                                className={`px-3 py-1.5 text-[10px] rounded-full font-extrabold shadow-md backdrop-blur-md transition cursor-pointer flex items-center gap-1.5 ${
                                  menu.isAvailable
                                    ? "bg-emerald-500/90 text-white border border-emerald-400 hover:bg-emerald-600"
                                    : "bg-neutral-900/90 text-neutral-400 border border-neutral-700 hover:bg-black"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    menu.isAvailable
                                      ? "bg-emerald-300 animate-pulse"
                                      : "bg-neutral-500"
                                  }`}
                                ></span>
                                {menu.isAvailable ? "TERSEDIA" : "HABIS"}
                              </button>

                              {menu.originalPrice &&
                                menu.originalPrice > menu.price && (
                                  <span className="px-2.5 py-1 text-[9px] rounded-full font-black bg-purple-600 text-white shadow-md flex items-center gap-1">
                                    <Tag className="w-3 h-3" /> PROMO AKTIF
                                  </span>
                                )}

                              {menu.bundleOptions &&
                                menu.bundleOptions.length > 0 && (
                                  <span className="px-2.5 py-1 text-[9px] rounded-full font-black bg-blue-600 text-white shadow-md flex items-center gap-1">
                                    <Package className="w-3 h-3" /> Varian Aktif
                                  </span>
                                )}

                              {menu.ingredients &&
                                menu.ingredients.length > 0 && (
                                  <span className="px-2.5 py-1 text-[9px] rounded-full font-black bg-sky-600 text-white shadow-md flex items-center gap-1">
                                    <ChefHat className="w-3 h-3" /> Resep Stok
                                  </span>
                                )}
                            </div>
                          </div>

                          <div className="p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-extrabold text-white line-clamp-1 group-hover:text-neutral-300 transition">
                                {menu.name}
                              </h3>
                              {menu.sku && (
                                <span className="text-[10px] font-mono font-bold bg-neutral-900 text-neutral-300 px-2 py-0.5 rounded-lg border border-neutral-800 shrink-0">
                                  {menu.sku}
                                </span>
                              )}
                            </div>

                            {menu.description ? (
                              <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed font-normal">
                                {menu.description}
                              </p>
                            ) : (
                              <p className="text-xs text-neutral-600 italic font-normal">
                                Tanpa deskripsi produk
                              </p>
                            )}

                            {/* Pratinjau Opsi Varian / Kepedasan / Add-On & Resep */}
                            <div className="pt-1 flex flex-wrap gap-1.5">
                              {menu.bundleOptions &&
                                menu.bundleOptions.map((opt, idx) => (
                                  <span
                                    key={idx}
                                    className="text-[9px] bg-neutral-900 text-neutral-300 border border-neutral-800 px-2 py-0.5 rounded-md font-semibold"
                                  >
                                    {opt.title}: {opt.choices?.length || 0} opsi
                                  </span>
                                ))}
                              {menu.ingredients &&
                                menu.ingredients.length > 0 && (
                                  <span className="text-[9px] bg-neutral-900 text-sky-400 border border-neutral-800 px-2 py-0.5 rounded-md font-semibold">
                                    {menu.ingredients.length} bahan baku
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        {/* Sisa kode (harga, tombol edit/hapus, dan modal) terpotong pada input awal */}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
