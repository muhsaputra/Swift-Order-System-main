import React, { useState, useEffect } from "react";
import API from "../../services/api";
import { gooeyToast } from "goey-toast";
import {
  Sparkles,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Radio,
  Search,
  Banknote,
  QrCode,
  X,
  ArrowRight,
  Tag,
  Package,
  Flame,
  ExternalLink,
} from "lucide-react";
import { io } from "socket.io-client";
import { fromString } from "qris-dynamicify";
import QRCode from "qrcode";

// URL untuk REST API (menggunakan /api di akhir)
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001/api";

// URL untuk Socket.io (HANYA domain/root server, tanpa /api)
const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api$/, "")
  : "http://localhost:5001";

// Ganti string di bawah ini dengan string QRIS statis asli milik merchant/toko Anda
const STATIC_QRIS_STRING =
  "00020101021126610014COM.GO-JEK.WWW01189360091434098874370210G4098874370303UMI51440014ID.CO.QRIS.WWW0215ID10265619738210303UMI5204581253033605802ID5925MUHAMAD TRI SAPUTRA, Maka6006SERANG61054212762070703A0163048D7A";

export default function CashierPOS() {
  const [menus, setMenus] = useState([]);
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash"); // Default cash
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  // State untuk Fitur Kupon / Promo Diskon
  const [coupons, setCoupons] = useState([]);
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  // State untuk Persentase Biaya Layanan Dinamis
  const [serviceFeePercentage, setServiceFeePercentage] = useState(5);

  // State untuk Modal Varian / Add-On saat Menu Diklik
  const [selectedMenuForOptions, setSelectedMenuForOptions] = useState(null);
  const [selectedOptionsState, setSelectedOptionsState] = useState({});

  // State untuk Modal QRIS Dinamis & URL Gambar QR
  const [isQrisModalOpen, setIsQrisModalOpen] = useState(false);
  const [pendingOrderData, setPendingOrderData] = useState(null);
  const [qrisImageUrl, setQrisImageUrl] = useState("");
  const [generatingQris, setGeneratingQris] = useState(false);

  // State Baru untuk Modal QR Waiting Page setelah Pembayaran Sukses
  const [isWaitingQrModalOpen, setIsWaitingQrModalOpen] = useState(false);
  const [successOrderData, setSuccessOrderData] = useState(null);
  const [waitingPageQrUrl, setWaitingPageQrUrl] = useState("");

  useEffect(() => {
    fetchMenus();
    fetchCoupons();
    fetchServiceFeeSettings();

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));

    return () => socket.disconnect();
  }, []);

  const fetchMenus = async () => {
    try {
      const res = await API.get("/menus");
      setMenus(res.data);
    } catch (err) {
      console.error("Gagal memuat katalog menu", err);
      gooeyToast.error("Gagal memuat katalog menu.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCoupons = async () => {
    try {
      const res = await API.get("/coupons");
      setCoupons(res.data || []);
    } catch (err) {
      console.log("Gagal memuat data kupon, menggunakan kupon kosong.");
    }
  };

  const fetchServiceFeeSettings = async () => {
    try {
      const res = await API.get("/settings/service-fee");
      if (res.data && res.data.serviceFeePercentage !== undefined) {
        setServiceFeePercentage(Number(res.data.serviceFeePercentage));
      }
    } catch (err) {
      console.log("Menggunakan fee layanan default 5%");
    }
  };

  // Handler saat menu diklik di katalog
  const handleMenuClick = (menu) => {
    if (menu.bundleOptions && menu.bundleOptions.length > 0) {
      setSelectedMenuForOptions(menu);
      const initialSelections = {};
      menu.bundleOptions.forEach((opt, idx) => {
        if (opt.choices && opt.choices.length > 0) {
          initialSelections[idx] = opt.choices[0];
        }
      });
      setSelectedOptionsState(initialSelections);
    } else {
      addToCartDirectly(menu, []);
    }
  };

  const addToCartDirectly = (menu, chosenOptions) => {
    const optionsExtraPrice = chosenOptions.reduce(
      (acc, curr) => acc + (curr.price || 0),
      0,
    );
    const finalItemPrice = menu.price + optionsExtraPrice;
    const optionString = JSON.stringify(chosenOptions);

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex(
        (item) => item._id === menu._id && item.optionString === optionString,
      );

      if (existingIndex > -1) {
        const updated = [...prevCart];
        updated[existingIndex].quantity += 1;
        return updated;
      }

      return [
        ...prevCart,
        {
          ...menu,
          price: finalItemPrice,
          basePrice: menu.price,
          chosenOptions,
          optionString,
          quantity: 1,
        },
      ];
    });

    gooeyToast.success(`${menu.name} ditambahkan ke keranjang.`);
    setSelectedMenuForOptions(null);
  };

  const handleConfirmWithOptions = () => {
    if (!selectedMenuForOptions) return;
    const chosenOptionsList = Object.values(selectedOptionsState);
    addToCartDirectly(selectedMenuForOptions, chosenOptionsList);
  };

  const updateQuantity = (index, delta) => {
    setCart((prevCart) =>
      prevCart
        .map((item, idx) => {
          if (idx === index) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean),
    );
  };

  const removeFromCart = (index) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const calculateSubtotal = () => {
    return cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  };

  const calculateDiscount = (subtotal) => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.discountType === "percentage") {
      const disc = (subtotal * appliedCoupon.discountValue) / 100;
      return appliedCoupon.maxDiscount && disc > appliedCoupon.maxDiscount
        ? appliedCoupon.maxDiscount
        : disc;
    } else if (appliedCoupon.discountType === "fixed") {
      return Math.min(subtotal, appliedCoupon.discountValue);
    }
    return 0;
  };

  const calculateServiceFee = (subtotalAfterDiscount) => {
    return Math.round(subtotalAfterDiscount * (serviceFeePercentage / 100));
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const code = couponCodeInput.trim().toUpperCase();
    if (!code) return;

    const found = coupons.find(
      (c) => c.code.toUpperCase() === code && c.isActive !== false,
    );
    if (!found) {
      gooeyToast.error("Kode kupon tidak valid atau sudah tidak aktif.");
      return;
    }

    const subtotal = calculateSubtotal();
    if (found.minPurchase && subtotal < found.minPurchase) {
      gooeyToast.error(
        `Minimum belanja untuk kupon ini adalah Rp ${found.minPurchase.toLocaleString("id-ID")}`,
      );
      return;
    }

    setAppliedCoupon(found);
    gooeyToast.success(`Kupon "${found.code}" berhasil diterapkan! 🎉`);
    setCouponCodeInput("");
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    gooeyToast.info("Kupon promo dibatalkan.");
  };

  const generateDynamicQris = async (amount) => {
    setGeneratingQris(true);
    try {
      if (STATIC_QRIS_STRING.includes("NAMA_TOKO")) {
        gooeyToast.error("Harap gunakan string QRIS statis asli toko Anda!");
        setQrisImageUrl("");
        setGeneratingQris(false);
        return;
      }
      const dynamicQris = await fromString(STATIC_QRIS_STRING);
      dynamicQris.setPrice(amount);
      const dataUrl = await dynamicQris.writeToDataURL();
      setQrisImageUrl(dataUrl);
    } catch (err) {
      console.error("Gagal membuat QRIS dinamis", err);
      gooeyToast.error("Gagal memproses QRIS Dinamis.");
      setQrisImageUrl("");
    } finally {
      setGeneratingQris(false);
    }
  };

  const handleCheckoutSubmit = (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      gooeyToast.error("Keranjang pesanan masih kosong.");
      return;
    }
    if (!customerName.trim() || !tableNumber) {
      gooeyToast.error("Nama pelanggan dan nomor meja wajib diisi.");
      return;
    }

    const subtotal = calculateSubtotal();
    const discount = calculateDiscount(subtotal);
    const subtotalAfterDiscount = subtotal - discount;
    const serviceFee = calculateServiceFee(subtotalAfterDiscount);
    const totalAmount = subtotalAfterDiscount + serviceFee;

    const orderPayload = {
      customerName,
      tableNumber: Number(tableNumber),
      items: cart.map((item) => ({
        menu: item._id,
        menuId: item._id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        options: item.chosenOptions || [],
      })),
      subtotal,
      discount,
      couponCode: appliedCoupon ? appliedCoupon.code : null,
      serviceFee,
      totalAmount,
      paymentMethod: paymentMethod.toLowerCase(),
      paymentStatus: "paid",
      orderStatus: "processing",
    };

    if (paymentMethod.toLowerCase() === "qris") {
      setPendingOrderData(orderPayload);
      setIsQrisModalOpen(true);
      generateDynamicQris(totalAmount);
    } else {
      executeOrderCreation(orderPayload);
    }
  };

  const executeOrderCreation = async (payload) => {
    setSubmitting(true);
    try {
      const res = await API.post("/orders", payload);
      gooeyToast.success("Pesanan walk-in berhasil diproses! 🚀");

      const createdOrder = res.data.order || res.data;

      if (createdOrder) {
        handlePrintReceipt(createdOrder);

        // Buat QR Code untuk Waiting Page pelanggan berdasarkan ID pesanan
        const waitingPageUrl = `${window.location.origin}/waiting/${createdOrder._id}`;
        const qrDataUrl = await QRCode.toDataURL(waitingPageUrl, {
          width: 300,
          margin: 2,
        });

        setSuccessOrderData(createdOrder);
        setWaitingPageQrUrl(qrDataUrl);
        setIsWaitingQrModalOpen(true);
      }

      setCart([]);
      setCustomerName("");
      setTableNumber("");
      setPaymentMethod("cash");
      setAppliedCoupon(null);
      setIsQrisModalOpen(false);
      setPendingOrderData(null);
      setQrisImageUrl("");
    } catch (err) {
      console.error("Gagal memproses pesanan", err);
      gooeyToast.error(err.response?.data?.error || "Gagal membuat pesanan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintReceipt = (order) => {
    const printWindow = window.open("", "_blank", "width=300,height=600");
    if (!printWindow) return;

    const subtotalVal = order.subtotal || order.totalAmount;
    const discountVal = order.discount || 0;
    const serviceFeeVal = order.serviceFee || 0;

    printWindow.document.write(`
      <html>
        <head>
          <title>Struk Nota - #${order._id ? order._id.slice(-6).toUpperCase() : "POS"}</title>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 12px; width: 280px; margin: 0; padding: 10px; color: #000; }
            .center { text-align: center; }
            .line { border-bottom: 1px dashed #000; margin: 8px 0; }
            table { width: 100%; border-collapse: collapse; }
            th, td { text-align: left; padding: 3px 0; }
            .right { text-align: right; }
          </style>
        </head>
        <body>
          <div class="center">
            <strong>SWIFT ORDERING POS</strong><br/>
            <span>Cashier System</span>
            <div class="line"></div>
          </div>
          <div>
            Pelanggan: ${order.customerName}<br/>
            Meja: ${order.tableNumber}<br/>
            Metode: ${order.paymentMethod ? order.paymentMethod.toUpperCase() : "CASH"}<br/>
            Waktu: ${new Date().toLocaleString("id-ID")}
          </div>
          <div class="line"></div>
          <table>
            ${order.items
              .map((item) => {
                const name = item.name || "Menu Item";
                const price = item.price || 0;
                const optText =
                  item.options && item.options.length > 0
                    ? `<br/><small style="color:#555;">(${item.options.map((o) => o.name).join(", ")})</small>`
                    : "";
                return `
                <tr>
                  <td colspan="2"><strong>${name}</strong>${optText}</td>
                </tr>
                <tr>
                  <td>${item.quantity}x @ ${price.toLocaleString("id-ID")}</td>
                  <td class="right">${(item.quantity * price).toLocaleString("id-ID")}</td>
                </tr>
              `;
              })
              .join("")}
          </table>
          <div class="line"></div>
          <table>
            <tr>
              <td>Subtotal</td>
              <td class="right">Rp ${subtotalVal.toLocaleString("id-ID")}</td>
            </tr>
            ${discountVal > 0 ? `<tr><td>Diskon (${order.couponCode || "PROMO"})</td><td class="right">-Rp ${discountVal.toLocaleString("id-ID")}</td></tr>` : ""}
            ${serviceFeeVal > 0 ? `<tr><td>Biaya Layanan (${serviceFeePercentage}%)</td><td class="right">Rp ${serviceFeeVal.toLocaleString("id-ID")}</td></tr>` : ""}
          </table>
          <div class="line"></div>
          <table>
            <tr>
              <td><strong>TOTAL</strong></td>
              <td class="right"><strong>Rp ${order.totalAmount.toLocaleString("id-ID")}</strong></td>
            </tr>
          </table>
          <div class="line"></div>
          <div class="center">
            Terima Kasih Atas Kunjungan Anda!<br/>
            <span>Silakan Datang Kembali</span>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const filteredMenus = menus.filter((m) =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const subtotal = calculateSubtotal();
  const discount = calculateDiscount(subtotal);
  const subtotalAfterDiscount = subtotal - discount;
  const serviceFee = calculateServiceFee(subtotalAfterDiscount);
  const totalAmount = subtotalAfterDiscount + serviceFee;

  return (
    <div className="min-h-screen bg-slate-50/60 p-6 lg:p-10 space-y-8 pb-20 max-w-7xl mx-auto font-sans antialiased text-slate-900 relative">
      {/* HEADER BANNER - Hitam elegan */}
      <div className="relative bg-gradient-to-r from-neutral-900 via-zinc-900 to-black text-white p-8 lg:p-10 rounded-[2.5rem] shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 overflow-hidden border border-neutral-800">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1920&q=80')`,
          }}
        />
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[11px] font-black text-neutral-200 border border-white/15 tracking-wider">
            <Sparkles className="w-3.5 h-3.5 animate-pulse text-neutral-300" />
            <span>POINT OF SALES (POS MODE)</span>
          </div>
          <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
            Panel Kasir & Input Pesanan Walk-In
          </h1>
          <p className="text-xs lg:text-sm text-neutral-300 font-medium max-w-2xl leading-relaxed">
            Pilih menu dari katalog untuk langsung dimasukkan ke keranjang
            pesanan pelanggan.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3 bg-white/10 backdrop-blur-xl px-4 py-3 rounded-3xl border border-white/15 shadow-xl shrink-0">
          <Radio
            className={`w-4 h-4 ${socketConnected ? "text-emerald-400 animate-pulse" : "text-red-400"}`}
          />
          <span className="text-xs font-bold text-white">
            {socketConnected ? "Live Socket Connected" : "Socket Disconnected"}
          </span>
        </div>
      </div>

      {/* KONTEN UTAMA: KATALOG & KERANJANG */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* KATALOG MENU KASIR (2 Kolom) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
            <h2 className="text-sm font-extrabold text-slate-900">
              Katalog Menu Tersedia ({filteredMenus.length})
            </h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari menu makanan..."
                className="bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 focus:outline-none focus:border-neutral-900 transition w-52 font-medium"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-8 h-8 border-4 border-slate-200 border-t-neutral-900 rounded-full animate-spin"></div>
            </div>
          ) : filteredMenus.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-xs text-slate-500">
              Tidak ada menu yang ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredMenus.map((menu) => (
                <div
                  key={menu._id}
                  onClick={() => handleMenuClick(menu)}
                  className="bg-white border border-slate-200/80 p-4 rounded-3xl shadow-2xs hover:shadow-md transition cursor-pointer flex gap-4 items-center group relative overflow-hidden"
                >
                  <img
                    src={
                      menu.image ||
                      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80"
                    }
                    alt={menu.name}
                    className="w-20 h-20 rounded-2xl object-cover shrink-0 group-hover:scale-105 transition"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        {menu.category || "Makanan"}
                      </span>
                      {menu.sku && (
                        <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-500 px-1.5 py-0.2 rounded border border-slate-200">
                          {menu.sku}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {menu.name}
                    </h3>

                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs font-mono font-black text-emerald-600">
                        Rp {menu.price.toLocaleString("id-ID")}
                      </span>
                      {menu.originalPrice > menu.price && (
                        <span className="text-[10px] font-mono text-slate-400 line-through">
                          Rp {menu.originalPrice.toLocaleString("id-ID")}
                        </span>
                      )}
                    </div>

                    {menu.bundleOptions && menu.bundleOptions.length > 0 && (
                      <span className="inline-block mt-1 text-[9px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md border border-amber-200">
                        Ada Varian/Add-On
                      </span>
                    )}
                  </div>
                  <div className="w-9 h-9 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0 group-hover:bg-black transition">
                    <Plus className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* KERANJANG PESANAN KASIR (1 Kolom Sticky) */}
        <div className="bg-white border border-slate-200/80 p-6 rounded-3xl shadow-xl space-y-6 sticky top-6">
          <div className="flex justify-between items-center pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 bg-neutral-900 text-white rounded-2xl flex items-center justify-center font-black">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Keranjang Kasir
                </h3>
                <p className="text-xs text-slate-500">
                  Rincian pesanan pelanggan.
                </p>
              </div>
            </div>
            <span className="bg-slate-100 px-3 py-1 rounded-full text-xs font-extrabold text-slate-800">
              {cart.reduce((a, c) => a + c.quantity, 0)} Item
            </span>
          </div>

          <form onSubmit={handleCheckoutSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Nama Pelanggan
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-neutral-900 font-medium transition"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Nomor Meja
              </label>
              <input
                type="number"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="Contoh: 5"
                min={1}
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-neutral-900 font-medium transition"
              />
            </div>

            {/* PILIHAN METODE PEMBAYARAN (CASH / QRIS) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("cash")}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition flex items-center justify-center gap-2 cursor-pointer ${
                    paymentMethod === "cash"
                      ? "bg-neutral-900 text-white border-neutral-900 shadow-md"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>Cash Tunai</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("qris")}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition flex items-center justify-center gap-2 cursor-pointer ${
                    paymentMethod === "qris"
                      ? "bg-neutral-900 text-white border-neutral-900 shadow-md"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>QRIS Dinamis</span>
                </button>
              </div>
            </div>

            {/* DAFTAR ITEM DIPILIH */}
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="py-8 text-center border-2 border-dashed border-slate-200 rounded-2xl text-xs text-slate-400">
                  Belum ada menu dipilih.
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200/60 p-3 rounded-2xl flex justify-between items-center gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.name}
                      </p>
                      {item.chosenOptions && item.chosenOptions.length > 0 && (
                        <p className="text-[10px] text-slate-500 truncate">
                          {item.chosenOptions.map((o) => o.name).join(", ")}
                        </p>
                      )}
                      <p className="text-[11px] text-emerald-600 font-semibold">
                        Rp{" "}
                        {(item.price * item.quantity).toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQuantity(idx, -1)}
                        className="w-7 h-7 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold w-5 text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(idx, 1)}
                        className="w-7 h-7 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(idx)}
                        className="w-7 h-7 rounded-xl bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-100 cursor-pointer ml-1"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* FITUR KUPON / PROMO */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-amber-500" />
                <span>Kupon / Voucher Promo</span>
              </label>
              {appliedCoupon ? (
                <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-2xl flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 bg-amber-500 text-white rounded-xl flex items-center justify-center font-black text-xs">
                      %
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-amber-900">
                        {appliedCoupon.code}
                      </p>
                      <p className="text-[10px] text-amber-700">
                        {appliedCoupon.discountType === "percentage"
                          ? `Diskon ${appliedCoupon.discountValue}%`
                          : `Potongan Rp ${appliedCoupon.discountValue.toLocaleString("id-ID")}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="text-amber-800 hover:text-red-600 p-1 text-xs font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCodeInput}
                    onChange={(e) => setCouponCodeInput(e.target.value)}
                    placeholder="Masukkan kode kupon..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs uppercase font-medium focus:outline-none focus:border-neutral-900"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="bg-neutral-900 hover:bg-black text-white px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>
              )}
            </div>

            {/* RINCIAN BIAYA */}
            <div className="space-y-1.5 pt-3 border-t border-slate-100 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="font-semibold">
                  Rp {subtotal.toLocaleString("id-ID")}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-amber-600 font-semibold">
                  <span>Diskon Kupon</span>
                  <span>-Rp {discount.toLocaleString("id-ID")}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Biaya Layanan ({serviceFeePercentage}%)</span>
                <span className="font-semibold">
                  Rp {serviceFee.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-100">
                <span>Total Tagihan</span>
                <span className="text-emerald-600">
                  Rp {totalAmount.toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full bg-neutral-900 hover:bg-black disabled:bg-neutral-300 text-white py-3.5 rounded-2xl text-xs font-bold transition shadow-md flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submitting ? "Memproses..." : "Proses Pesanan & Cetak Nota"}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Sisa kode (Modal Varian, Modal QRIS Dinamis, dan Modal QR Waiting Page) terpotong pada pesan Anda */}
    </div>
  );
}
