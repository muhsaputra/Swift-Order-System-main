import React, { useState, useEffect, useMemo } from "react";
import API from "../../services/api";
import { io } from "socket.io-client";
import { gooeyToast } from "goey-toast";
import {
  Bell,
  X,
  Radio,
  Sparkles,
  Zap,
  TrendingUp,
  Clock,
  Award,
  Search,
  Flame,
  Wallet,
  QrCode,
  Tag,
  Printer,
  Megaphone,
  Phone,
  Mail,
  Layers,
  CheckCircle2,
  ChevronRight,
  Coffee,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const getOrderId = (order) => order?._id || order?.id || "";

const normalizeOrders = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.orders)) return payload.orders;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const isSameDay = (dateInput, compareDate = new Date()) => {
  if (!dateInput) return false;
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === compareDate.getFullYear() &&
    d.getMonth() === compareDate.getMonth() &&
    d.getDate() === compareDate.getDate()
  );
};

// ==========================================
// SUB-KOMPONEN MODULAR
// ==========================================

function OrderTimer({ createdAt }) {
  const [elapsedMinutes, setElapsedMinutes] = useState(0);

  useEffect(() => {
    if (!createdAt) return;
    const calculateTime = () => {
      const now = new Date();
      const created = new Date(createdAt);
      if (isNaN(created.getTime())) return;
      const diffMs = now - created;
      const diffMins = Math.floor(diffMs / 60000);
      setElapsedMinutes(diffMins >= 0 ? diffMins : 0);
    };

    calculateTime();
    const interval = setInterval(calculateTime, 10000);
    return () => clearInterval(interval);
  }, [createdAt]);

  const isUrgent = elapsedMinutes >= 15;

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-bold border transition ${
        isUrgent
          ? "bg-red-50 text-red-700 border-red-200 animate-pulse shadow-2xs"
          : "bg-slate-100 text-slate-700 border-slate-200/80"
      }`}
    >
      <Clock
        className={`w-3.5 h-3.5 ${isUrgent ? "text-red-600" : "text-slate-500"}`}
      />
      <span>{elapsedMinutes} mnt lalu</span>
    </div>
  );
}

// ==========================================
// KOMPONEN UTAMA KASIR DASHBOARD
// ==========================================

export default function CashierDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [waiterCalledTables, setWaiterCalledTables] = useState([]);

  // Notifikasi State
  const [notifications, setNotifications] = useState([]);
  const [showNotificationDropdown, setShowNotificationDropdown] =
    useState(false);

  // Profil Kasir State
  const [cashierProfile, setCashierProfile] = useState({
    name: "Kasir",
    role: "Cashier",
    avatar: "",
  });

  useEffect(() => {
    fetchOrders();

    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser) {
          setCashierProfile({
            name: parsedUser.name || parsedUser.username || "Kasir",
            role: parsedUser.role || "Cashier",
            avatar: parsedUser.avatar || "",
          });
        }
      } catch (err) {
        console.error("Gagal memparsing data user dari localStorage", err);
      }
    }

    const SOCKET_URL = import.meta.env.VITE_API_URL
      ? import.meta.env.VITE_API_URL.replace(/\/api$/, "")
      : "http://localhost:5001";

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));

    socket.on("new-order", (newOrder) => {
      if (!newOrder) return;
      const incomingId = getOrderId(newOrder);

      setOrders((prev) => {
        const exists = prev.some((ord) => getOrderId(ord) === incomingId);
        if (exists) return prev;
        return [newOrder, ...prev];
      });

      if ((newOrder.paymentMethod || "").toLowerCase() === "cash") {
        gooeyToast.info(
          `💵 Pesanan Tunai Baru! Pelanggan ${newOrder.customerName} (Meja #${newOrder.tableNumber}) menunggu konfirmasi pembayaran.`,
          { displayDuration: 5000 },
        );
      }

      const newNotif = {
        id: Date.now(),
        title: "Pesanan Baru!",
        message: `Pelanggan ${newOrder.customerName} di Meja #${newOrder.tableNumber} membuat pesanan baru.`,
        time: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setNotifications((prev) => [newNotif, ...prev]);
      playNotificationSound();
    });

    socket.on("new-paid-order", (paidOrder) => {
      if (!paidOrder) return;
      const incomingId = getOrderId(paidOrder);

      setOrders((prev) => {
        const exists = prev.some((ord) => getOrderId(ord) === incomingId);
        if (exists) {
          return prev.map((ord) =>
            getOrderId(ord) === incomingId ? paidOrder : ord,
          );
        }
        return [paidOrder, ...prev];
      });

      gooeyToast.info(
        `🔔 Pembayaran Sukses! Pelanggan ${paidOrder.customerName} (Meja #${paidOrder.tableNumber})`,
        { displayDuration: 5000 },
      );

      const newNotif = {
        id: Date.now(),
        title: "Pembayaran Berhasil!",
        message: `Pelanggan ${paidOrder.customerName} di Meja #${paidOrder.tableNumber} telah melunasi pesanan.`,
        time: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setNotifications((prev) => [newNotif, ...prev]);
      playNotificationSound();
    });

    socket.on("call-waiter", (data) => {
      if (!data) return;
      playNotificationSound();
      gooeyToast.warning(`🚨 PANGGILAN PELAYAN: ${data.message}`, {
        displayDuration: 8000,
      });

      if (data.tableNumber) {
        setWaiterCalledTables((prev) => {
          if (!prev.includes(Number(data.tableNumber))) {
            return [...prev, Number(data.tableNumber)];
          }
          return prev;
        });
      }

      const waiterNotif = {
        id: Date.now(),
        title: `Panggilan Meja #${data.tableNumber}`,
        message: data.message,
        time: new Date(data.time || Date.now()).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setNotifications((prev) => [waiterNotif, ...prev]);
    });

    socket.on("order-updated", (updatedOrder) => {
      if (!updatedOrder) return;
      const incomingId = getOrderId(updatedOrder);

      setOrders((prev) => {
        const exists = prev.some((ord) => getOrderId(ord) === incomingId);
        if (!exists) return [updatedOrder, ...prev];
        return prev.map((ord) =>
          getOrderId(ord) === incomingId ? updatedOrder : ord,
        );
      });
    });

    socket.on("order-status-updated", (updatedOrder) => {
      if (!updatedOrder) return;
      const incomingId = getOrderId(updatedOrder);

      setOrders((prev) =>
        prev.map((ord) =>
          getOrderId(ord) === incomingId ? updatedOrder : ord,
        ),
      );
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const playNotificationSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 587.33;
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      console.warn("Gagal memutar suara audio context:", e);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await API.get("/orders");
      const list = normalizeOrders(res.data);
      setOrders(list);
    } catch (err) {
      console.error("Gagal memuat pesanan", err);
      gooeyToast.error("Gagal memuat data pesanan.");
    } finally {
      setLoading(false);
    }
  };

  const removeNotification = (id, e) => {
    if (e) e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    setShowNotificationDropdown(false);
  };

  const handleResolveWaiterCall = (tableNum) => {
    setWaiterCalledTables((prev) => prev.filter((t) => t !== Number(tableNum)));
    gooeyToast.success(`Panggilan dari Meja #${tableNum} telah diselesaikan.`);
  };

  const handleConfirmCashPayment = async (orderId) => {
    try {
      const res = await API.patch(`/orders/${orderId}/pay-cash`);
      const updatedOrder = res.data?.order || res.data;

      setOrders((prev) =>
        prev.map((ord) => (getOrderId(ord) === orderId ? updatedOrder : ord)),
      );
      gooeyToast.success(
        "Pembayaran tunai berhasil dikonfirmasi! Pesanan diteruskan ke dapur.",
      );
    } catch (err) {
      console.error("Gagal konfirmasi pembayaran cash", err);
      gooeyToast.error(
        err.response?.data?.error || "Gagal mengonfirmasi pembayaran tunai.",
      );
    }
  };

  const handleNextStatus = async (order) => {
    const orderId = getOrderId(order);
    const currentStatus = (order.orderStatus || "").toLowerCase();
    let nextStatus = "";

    if (currentStatus === "processing" || currentStatus === "pending") {
      nextStatus = "ready";
    } else if (currentStatus === "ready") {
      nextStatus = "completed";
    } else {
      return;
    }

    try {
      const res = await API.patch(`/orders/${orderId}/status`, {
        status: nextStatus,
      });
      const updatedOrder = res.data?.order || res.data;

      setOrders((prev) =>
        prev.map((ord) => (getOrderId(ord) === orderId ? updatedOrder : ord)),
      );

      if (nextStatus === "ready") {
        gooeyToast.warning(
          `Pesanan Meja #${order.tableNumber} kini siap disajikan / Dalam Pemanggilan (READY)!`,
        );
      } else if (nextStatus === "completed") {
        gooeyToast.success(
          `Pesanan Meja #${order.tableNumber} telah selesai (COMPLETED)! 🎉`,
        );
        setWaiterCalledTables((prev) =>
          prev.filter((t) => t !== Number(order.tableNumber)),
        );
      }
    } catch (err) {
      console.error("Gagal memperbarui status pesanan", err);
      gooeyToast.error("Gagal memperbarui status pesanan.");
    }
  };

  const handlePrintReceipt = (order) => {
    const printWindow = window.open("", "_blank", "width=300,height=600");
    if (!printWindow) return;

    const orderId = String(getOrderId(order) || "POS");
    const subtotalVal = Number(order.subtotal || order.totalAmount || 0);
    const discountVal = Number(order.discountAmount || order.discount || 0);
    const serviceFeeVal = Number(order.serviceFee || 0);

    printWindow.document.write(`
      <html>
        <head>
          <title>Struk Nota - #${orderId.slice(-6).toUpperCase()}</title>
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
            <strong>SWIFT ORDERING</strong><br/>
            <span>Cashier System</span>
            <div class="line"></div>
          </div>
          <div>
            ID: #${orderId.slice(-6).toUpperCase()}<br/>
            Pelanggan: ${order.customerName || "-"}<br/>
            Meja: ${order.tableNumber || "-"}<br/>
            Telepon: ${order.customerPhone || "-"}<br/>
            Email: ${order.customerEmail || "-"}<br/>
            Metode: ${(order.paymentMethod || "cash").toUpperCase()}<br/>
            Waktu: ${order.createdAt ? new Date(order.createdAt).toLocaleString("id-ID") : new Date().toLocaleString("id-ID")}
          </div>
          <div class="line"></div>
          <table>
            ${(order.items || [])
              .map((item) => {
                const name = item.menu?.name || item.name || "Menu Item";
                const price = Number(item.price || item.menu?.price || 0);
                const optText =
                  item.options && item.options.length > 0
                    ? `<br/><small>(${item.options.map((o) => `${o.name}${Number(o.price || 0) > 0 ? ` (+Rp ${Number(o.price).toLocaleString("id-ID")})` : ""}`).join(", ")})</small>`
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
            ${discountVal > 0 ? `<tr><td>Diskon</td><td class="right">- Rp ${discountVal.toLocaleString("id-ID")}</td></tr>` : ""}
            ${serviceFeeVal > 0 ? `<tr><td>Biaya Layanan</td><td class="right">Rp ${serviceFeeVal.toLocaleString("id-ID")}</td></tr>` : ""}
          </table>
          <div class="line"></div>
          <table>
            <tr>
              <td><strong>TOTAL</strong></td>
              <td class="right"><strong>Rp ${Number(order.totalAmount || 0).toLocaleString("id-ID")}</strong></td>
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

  const getStatusBadge = (order) => {
    const status = (order.orderStatus || "").toLowerCase();
    switch (status) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-xl text-[11px] font-bold tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            MENUNGGU BAYAR / KONFIRMASI
          </span>
        );
      case "processing":
        return (
          <span className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-xl text-[11px] font-bold tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            SEDANG DIKERJAKAN (DAPUR)
          </span>
        );
      case "ready":
        return (
          <span className="inline-flex items-center gap-1.5 bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-xl text-[11px] font-bold tracking-wide animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            SIAP SAJI (READY)
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-xl text-[11px] font-bold tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            SELESAI (COMPLETED)
          </span>
        );
      default:
        return (
          <span className="bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1 rounded-xl text-[11px] font-bold tracking-wide">
            {order.orderStatus || "BARU"}
          </span>
        );
    }
  };

  // Filter lebih aman & case-insensitive agar pesanan tidak hilang diam-diam
  const activeOrders = useMemo(() => {
    return orders
      .filter((o) => {
        const orderStatus = (o.orderStatus || "").toLowerCase();
        const paymentStatus = (o.paymentStatus || "").toLowerCase();
        const isNotFinished =
          orderStatus !== "completed" && orderStatus !== "cancelled";
        const isNotFailedPayment =
          paymentStatus !== "failed" &&
          paymentStatus !== "expired" &&
          paymentStatus !== "cancelled";
        return isNotFinished && isNotFailedPayment;
      })
      .sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeA - timeB;
      });
  }, [orders]);

  const filteredActiveOrders = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return activeOrders.filter((order) => {
      const nameMatch = (order.customerName || "")
        .toLowerCase()
        .includes(query);
      const tableMatch = String(order.tableNumber || "").includes(query);
      return nameMatch || tableMatch;
    });
  }, [activeOrders, searchQuery]);

  const completedOrdersToday = useMemo(() => {
    return orders.filter(
      (o) =>
        (o.orderStatus || "").toLowerCase() === "completed" &&
        isSameDay(o.createdAt),
    );
  }, [orders]);

  const totalRevenue = useMemo(() => {
    return completedOrdersToday.reduce(
      (sum, o) => sum + Number(o.totalAmount || 0),
      0,
    );
  }, [completedOrdersToday]);

  const topMenus = useMemo(() => {
    const itemCounts = {};
    orders.forEach((o) => {
      (o.items || []).forEach((item) => {
        const name = item.menu?.name || item.name || "Menu";
        itemCounts[name] = (itemCounts[name] || 0) + Number(item.quantity || 0);
      });
    });
    return Object.entries(itemCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  }, [orders]);

  const chartData = [
    { time: "10:00", sales: 150000 },
    { time: "12:00", sales: 450000 },
    { time: "14:00", sales: 300000 },
    { time: "16:00", sales: 200000 },
    { time: "18:00", sales: totalRevenue > 0 ? totalRevenue : 650000 },
    { time: "20:00", sales: 500000 },
  ];

  return (
    <div className="min-h-screen bg-slate-50/60 text-slate-900 pb-24 font-sans antialiased">
      {/* HERO BANNER */}
      <div className="relative bg-gradient-to-r from-neutral-900 via-zinc-900 to-black rounded-[2.5rem] p-8 lg:p-10 text-white shadow-xl overflow-hidden border border-neutral-800 mb-8 mx-6 lg:mx-10 mt-6">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-neutral-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1.5 rounded-full text-[11px] font-black text-neutral-200 tracking-wider shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 animate-pulse text-neutral-300" />
              <span>SWIFT CONTROL CENTER & POS ENGINE</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
              Halo, {cashierProfile.name} 👋
            </h1>
            <p className="text-xs lg:text-sm text-neutral-300 font-medium max-w-2xl leading-relaxed">
              Kelola transaksi secara efisien, pantau status dapur real-time,
              dan pastikan kepuasan pelanggan terjaga.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-xl border border-white/15 p-4 rounded-3xl shadow-xl shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-white text-neutral-900 border border-white/30 flex items-center justify-center font-black shadow-sm">
              <Zap className="w-5 h-5 text-neutral-900" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-neutral-300 font-bold">
                Sistem Operasional
              </p>
              <p className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    socketConnected
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-red-400"
                  }`}
                />
                {socketConnected ? "Online & Sinkron" : "Menyambungkan..."}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 space-y-10">
        {/* HEADER NOTIFIKASI & KONTROL */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-200/80 gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Panel Manajemen Transaksi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau antrean pesanan aktif dan status operasional dapur secara
              langsung.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setShowNotificationDropdown(!showNotificationDropdown)
                }
                className="relative bg-white hover:bg-slate-50 border border-slate-200 p-3 rounded-2xl text-slate-700 transition cursor-pointer shadow-2xs flex items-center justify-center"
                title="Notifikasi Pesanan"
              >
                <Bell className="w-4 h-4 text-slate-700" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-white animate-pulse">
                    {notifications.length}
                  </span>
                )}
              </button>

              {showNotificationDropdown && (
                <div className="absolute right-0 mt-3 w-80 bg-white border border-slate-200 rounded-3xl shadow-2xl z-50 overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-slate-900" />
                      <h4 className="text-xs font-bold text-slate-900">
                        Notifikasi Pesanan & Panggilan
                      </h4>
                    </div>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllNotifications}
                        className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        Bersihkan Semua
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        Tidak ada notifikasi pesanan baru.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          className="p-4 hover:bg-slate-50/80 transition flex items-start justify-between gap-3 text-left"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-600" />
                              <h5 className="text-xs font-bold text-slate-900">
                                {notif.title}
                              </h5>
                            </div>
                            <p className="text-xs text-slate-600">
                              {notif.message}
                            </p>
                            <span className="text-[10px] text-slate-400 font-mono block pt-0.5">
                              {notif.time}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => removeNotification(notif.id, e)}
                            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg transition cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-3 rounded-2xl text-xs font-semibold text-slate-700 shadow-2xs">
              <Radio
                className={`w-4 h-4 ${
                  socketConnected
                    ? "text-emerald-500 animate-pulse"
                    : "text-red-500"
                }`}
              />
              <span>
                {socketConnected
                  ? "Live Socket Connected"
                  : "Socket Disconnected"}
              </span>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-neutral-900 rounded-full animate-spin" />
            <p className="text-xs text-slate-500 font-medium">
              Memuat data dashboard...
            </p>
          </div>
        ) : (
          <div className="space-y-10 animate-fadeIn">
            {/* RINGKASAN METRIK */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200/80 p-6 rounded-3xl shadow-2xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Pendapatan Hari Ini
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    Rp {totalRevenue.toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white border border-slate-200/80 p-6 rounded-3xl shadow-2xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Antrean Aktif
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {activeOrders.length} Pesanan
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Layers className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white border border-slate-200/80 p-6 rounded-3xl shadow-2xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Selesai Hari Ini
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {completedOrdersToday.length} Pesanan
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
            </section>

            {/* 1. HIGHLIGHT UTAMA: PESANAN BERLANGSUNG & ANTREAN */}
            <section className="space-y-6 bg-white border border-slate-200/80 p-6 md:p-8 rounded-[32px] shadow-xs">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="w-9 h-9 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shadow-md shadow-neutral-900/20">
                      <Layers className="w-4 h-4 text-neutral-300" />
                    </div>
                    <h3 className="text-lg md:text-xl font-black text-slate-950 tracking-tight">
                      Pesanan Berlangsung & Antrean Aktif
                    </h3>
                    <span className="bg-neutral-100 text-neutral-800 border border-neutral-200 text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 shadow-2xs">
                      <Flame className="w-3 h-3 text-neutral-900 fill-neutral-900" />{" "}
                      Prioritas FIFO ({activeOrders.length})
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Kelola antrean aktif (QRIS lunas & Cash menunggu konfirmasi
                    pembayaran kasir).
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama pelanggan / meja..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-neutral-900 font-medium shadow-2xs transition"
                  />
                </div>
              </div>

              {filteredActiveOrders.length === 0 ? (
                <div className="text-center py-20 bg-slate-50/60 border border-dashed border-slate-200 rounded-3xl space-y-2">
                  <div className="w-12 h-12 bg-white rounded-2xl shadow-2xs flex items-center justify-center mx-auto text-slate-400 border border-slate-100">
                    <Coffee className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">
                    Tidak ada antrean pesanan aktif saat ini 🎉
                  </p>
                  <p className="text-xs text-slate-400">
                    Pesanan baru dari pelanggan akan muncul secara real-time di
                    sini.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredActiveOrders.map((order, index) => {
                    const orderId = getOrderId(order);
                    const payMethod = (order.paymentMethod || "").toLowerCase();
                    const payStatus = (order.paymentStatus || "").toLowerCase();
                    const orderStatus = (order.orderStatus || "").toLowerCase();

                    const isCashPending =
                      payStatus === "cash_pending" ||
                      (payMethod === "cash" &&
                        payStatus !== "paid" &&
                        payStatus !== "success" &&
                        payStatus !== "settlement" &&
                        !order.isPaid);

                    const isCallingWaiter = waiterCalledTables.includes(
                      Number(order.tableNumber),
                    );

                    return (
                      <div
                        key={orderId || index}
                        className={`bg-white border p-6 md:p-7 rounded-[28px] flex flex-col justify-between space-y-5 shadow-xs hover:shadow-md transition relative overflow-hidden ${
                          isCallingWaiter
                            ? "border-red-400 ring-4 ring-red-400/20 bg-red-50/10"
                            : isCashPending
                              ? "border-amber-300 ring-2 ring-amber-300/30 bg-amber-50/10"
                              : "border-slate-200/80"
                        }`}
                      >
                        {/* Top Badge Priority */}
                        <div className="absolute top-0 right-0 bg-neutral-900 text-white px-4 py-1.5 rounded-bl-2xl text-[10px] font-black font-mono tracking-wider shadow-2xs">
                          #QUEUE {index + 1}
                        </div>

                        <div className="space-y-4">
                          {/* Header Card: Table & Customer */}
                          <div className="flex justify-between items-start pr-16">
                            <div>
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="bg-neutral-900 text-white text-[11px] font-black uppercase px-3.5 py-1 rounded-xl tracking-wider shadow-2xs">
                                  Meja #{order.tableNumber}
                                </span>
                                <span
                                  className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border ${
                                    payMethod === "cash"
                                      ? "bg-amber-100 text-amber-900 border-amber-300"
                                      : "bg-neutral-100 text-neutral-800 border-neutral-200"
                                  }`}
                                >
                                  {payMethod === "cash" ? (
                                    <Wallet className="w-3 h-3" />
                                  ) : (
                                    <QrCode className="w-3 h-3" />
                                  )}
                                  {payMethod === "cash"
                                    ? "CASH TUNAI"
                                    : "QRIS DINAMIS"}
                                </span>
                                {order.couponCode && (
                                  <span className="bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-xl text-[10px] font-extrabold flex items-center gap-1">
                                    <Tag className="w-3 h-3" />{" "}
                                    {order.couponCode}
                                  </span>
                                )}
                              </div>
                              <h4 className="text-base font-extrabold text-slate-900">
                                {order.customerName || "Pelanggan Walk-In"}
                              </h4>
                              {(order.customerPhone || order.customerEmail) && (
                                <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 flex-wrap">
                                  {order.customerPhone && (
                                    <span className="inline-flex items-center gap-1">
                                      <Phone className="w-3 h-3" />
                                      {order.customerPhone}
                                    </span>
                                  )}
                                  {order.customerEmail && (
                                    <span className="inline-flex items-center gap-1">
                                      <Mail className="w-3 h-3" />
                                      {order.customerEmail}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Call Waiter Alert Banner */}
                          {isCallingWaiter && (
                            <div className="bg-red-600 text-white p-3.5 rounded-2xl flex items-center justify-between gap-3 shadow-md animate-pulse">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                                  <Megaphone className="w-4 h-4" />
                                </div>
                                <div>
                                  <p className="text-xs font-extrabold">
                                    Panggilan Pelayan!
                                  </p>
                                  <p className="text-[11px] text-red-100">
                                    Meja #{order.tableNumber} meminta bantuan.
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleResolveWaiterCall(order.tableNumber)
                                }
                                className="bg-white text-red-700 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer hover:bg-red-50 shrink-0"
                              >
                                Selesai
                              </button>
                            </div>
                          )}

                          {/* Status & Timer */}
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            {getStatusBadge(order)}
                            <OrderTimer createdAt={order.createdAt} />
                          </div>

                          {/* Daftar Item Pesanan */}
                          <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 space-y-2.5">
                            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                              Rincian Pesanan ({(order.items || []).length}{" "}
                              item)
                            </p>
                            {(order.items || []).length === 0 ? (
                              <p className="text-xs text-slate-400">
                                Tidak ada rincian menu.
                              </p>
                            ) : (
                              <ul className="space-y-2">
                                {(order.items || []).map((item, iIdx) => {
                                  const itemName =
                                    item.menu?.name || item.name || "Menu Item";
                                  const itemPrice = Number(
                                    item.price || item.menu?.price || 0,
                                  );
                                  const qty = Number(item.quantity || 1);
                                  return (
                                    <li
                                      key={iIdx}
                                      className="flex justify-between items-start gap-2 text-xs"
                                    >
                                      <div>
                                        <span className="font-bold text-slate-900">
                                          {qty}x {itemName}
                                        </span>
                                        {Array.isArray(item.options) &&
                                          item.options.length > 0 && (
                                            <p className="text-[10px] text-slate-500">
                                              {item.options
                                                .map((o) => o.name)
                                                .join(", ")}
                                            </p>
                                          )}
                                      </div>
                                      <span className="font-mono font-semibold text-slate-700 shrink-0">
                                        Rp{" "}
                                        {(itemPrice * qty).toLocaleString(
                                          "id-ID",
                                        )}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}

                            <div className="pt-2 border-t border-slate-200/70 flex justify-between items-center text-sm font-black">
                              <span className="text-slate-700">Total</span>
                              <span className="text-emerald-600 font-mono">
                                Rp{" "}
                                {Number(order.totalAmount || 0).toLocaleString(
                                  "id-ID",
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Tombol Aksi */}
                        <div className="flex items-center gap-2 pt-2">
                          {isCashPending ? (
                            <button
                              type="button"
                              onClick={() => handleConfirmCashPayment(orderId)}
                              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white py-3 px-4 rounded-2xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                            >
                              <Wallet className="w-4 h-4" />
                              <span>Konfirmasi Bayar Cash</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleNextStatus(order)}
                              className="flex-1 bg-neutral-900 hover:bg-black text-white py-3 px-4 rounded-2xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                            >
                              <span>
                                {orderStatus === "ready"
                                  ? "Selesaikan Pesanan"
                                  : "Tandai Siap Saji (Ready)"}
                              </span>
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handlePrintReceipt(order)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 p-3 rounded-2xl transition cursor-pointer shrink-0"
                            title="Cetak Struk"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 2. GRAFIK PENJUALAN & MENU TERLARIS */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-slate-200/80 p-6 rounded-3xl shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Grafik Penjualan Harian
                    </h3>
                    <p className="text-xs text-slate-500">
                      Performa transaksi berdasarkan jam operasional.
                    </p>
                  </div>
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="time" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip
                        formatter={(value) =>
                          `Rp ${Number(value).toLocaleString("id-ID")}`
                        }
                      />
                      <Bar
                        dataKey="sales"
                        fill="#171717"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200/80 p-6 rounded-3xl shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-slate-900">
                    Menu Terlaris
                  </h3>
                  <Award className="w-5 h-5 text-amber-500" />
                </div>
                {topMenus.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Belum ada data menu terjual.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {topMenus.map(([name, qty], idx) => (
                      <div
                        key={name}
                        className="flex items-center justify-between bg-slate-50 border border-slate-200/60 p-3.5 rounded-2xl"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-xl bg-neutral-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {name}
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-emerald-600 shrink-0">
                          {qty}x
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
