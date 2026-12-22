import React, { useState, useEffect, useRef } from "react";
import API from "../../services/api";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  TrendingUp,
  Eye,
  X,
  Printer,
  ChevronLeft,
  ChevronRight,
  Download,
  Calendar as CalendarIcon,
  Sparkles,
  Receipt,
  Search,
  Tag,
  Percent,
  BarChart3,
  Activity,
  Calculator,
  Wallet,
} from "lucide-react";

import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";

export default function TransactionHistory() {
  const [completedOrders, setCompletedOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // State untuk Persentase Biaya Layanan Dinamis
  const [serviceFeePercentage, setServiceFeePercentage] = useState(5);

  // State untuk Modal Detail Item & Struk
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showModal, setShowModal] = useState(false);

  // State untuk Modal Rekap Kasir / Shift Reconciliation (Z-Report)
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftName, setShiftName] = useState("Shift Pagi");
  const [cashierNameInput, setCashierNameInput] = useState("Putra Cashier");

  // State Input Pecahan Rupiah Fisik di Laci Kasir
  const [denominations, setDenominations] = useState({
    100000: "",
    50000: "",
    20000: "",
    10000: "",
    5000: "",
    2000: "",
    1000: "",
    coins: "",
  });

  // State untuk Pencarian & Filter Metode Pembayaran
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("all");

  // State untuk Filter Rentang Waktu Grafik (Seminggu, Sebulan, Semua)
  const [chartTimeRange, setChartTimeRange] = useState("week");

  // State untuk Filter Kalender Interaktif
  const [selectedDate, setSelectedDate] = useState(undefined);
  const [showCalendarDropdown, setShowCalendarDropdown] = useState(false);
  const calendarRef = useRef(null);

  // State untuk Pagination (10 data per halaman)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    fetchCompletedOrders();
    fetchServiceFeeSettings();

    const handleClickOutside = (event) => {
      if (calendarRef.current && !calendarRef.current.contains(event.target)) {
        setShowCalendarDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedPaymentMethod, selectedDate]);

  const fetchCompletedOrders = async () => {
    try {
      const res = await API.get("/orders");
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.orders || res.data?.data || [];
      const filtered = list.filter(
        (order) => (order.orderStatus || "").toLowerCase() === "completed",
      );
      setCompletedOrders(filtered);
    } catch (err) {
      console.error("Gagal memuat riwayat transaksi", err);
    } finally {
      setLoading(false);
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

  const formatDateTime = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleOpenModal = (order) => {
    setSelectedOrder(order);
    setShowModal(true);
  };

  // --- LOGIKA REKAP KAS FISIK VS OMSET DIGITAL (SHIFT RECONCILIATION) ---
  const handleDenominationChange = (nominal, value) => {
    setDenominations((prev) => ({
      ...prev,
      [nominal]: value,
    }));
  };

  const calculateTotalPhysicalCash = () => {
    return Object.keys(denominations).reduce((sum, key) => {
      const count = Number(denominations[key]) || 0;
      if (key === "coins") {
        return sum + count;
      }
      return sum + Number(key) * count;
    }, 0);
  };

  const expectedCashRevenue = completedOrders
    .filter((order) => (order.paymentMethod || "qris").toLowerCase() === "cash")
    .reduce((acc, order) => acc + (order.totalAmount || 0), 0);

  const expectedDigitalRevenue = completedOrders
    .filter((order) => (order.paymentMethod || "qris").toLowerCase() !== "cash")
    .reduce((acc, order) => acc + (order.totalAmount || 0), 0);

  const totalPhysicalCash = calculateTotalPhysicalCash();
  const cashDifference = totalPhysicalCash - expectedCashRevenue;

  const handlePrintShiftReport = () => {
    const printWindow = window.open("", "_blank", "width=300,height=650");
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Rekap Shift - ${shiftName}</title>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 11px; width: 280px; margin: 0; padding: 10px; color: #000; }
            .center { text-align: center; }
            .line { border-bottom: 1px dashed #000; margin: 6px 0; }
            table { width: 100%; border-collapse: collapse; }
            th, td { text-align: left; padding: 2px 0; }
            .right { text-align: right; }
          </style>
        </head>
        <body>
          <div class="center">
            <strong>SWIFT ORDERING</strong><br/>
            <span>Laporan Rekap Shift (Z-Report)</span>
            <div class="line"></div>
          </div>
          <div>
            Shift: ${shiftName}<br/>
            Kasir: ${cashierNameInput}<br/>
            Waktu: ${new Date().toLocaleString("id-ID")}
          </div>
          <div class="line"></div>
          <table>
            <tr>
              <td>Target Kas Sistem (Cash)</td>
              <td class="right">Rp ${expectedCashRevenue.toLocaleString("id-ID")}</td>
            </tr>
            <tr>
              <td>Total Fisik di Laci</td>
              <td class="right">Rp ${totalPhysicalCash.toLocaleString("id-ID")}</td>
            </tr>
            <tr>
              <td><strong>Selisih (Cash)</strong></td>
              <td class="right"><strong>${cashDifference >= 0 ? "+ Rp " : "- Rp "}${Math.abs(cashDifference).toLocaleString("id-ID")}</strong></td>
            </tr>
          </table>
          <div class="line"></div>
          <table>
            <tr>
              <td>Omset Digital (QRIS)</td>
              <td class="right">Rp ${expectedDigitalRevenue.toLocaleString("id-ID")}</td>
            </tr>
            <tr>
              <td><strong>TOTAL OMSET KESELURUHAN</strong></td>
              <td class="right"><strong>Rp ${(expectedCashRevenue + expectedDigitalRevenue).toLocaleString("id-ID")}</strong></td>
            </tr>
          </table>
          <div class="line"></div>
          <div class="center">
            Pemeriksaan Shift Selesai<br/>
            <span>Status: ${cashDifference === 0 ? "SEIMBANG (MATCH)" : cashDifference > 0 ? "SURPLUS (LEBIH)" : "SHORTAGE (KURANG)"}</span>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handlePrintReceipt = (order) => {
    const printWindow = window.open("", "_blank", "width=300,height=650");
    if (!printWindow) return;

    const calculatedSubtotal = (order.items || []).reduce((acc, item) => {
      const p = item.price || item.menu?.price || 0;
      return acc + p * item.quantity;
    }, 0);

    const serviceFeeAmount =
      order.serviceFee && order.serviceFee > 0
        ? order.serviceFee
        : Math.round(
            (calculatedSubtotal - (order.discountAmount || 0)) *
              (serviceFeePercentage / 100),
          );

    printWindow.document.write(`
      <html>
        <head>
          <title>Struk Nota - #${order._id.slice(-6).toUpperCase()}</title>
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
            ID: #${order._id.slice(-6).toUpperCase()}<br/>
            Pelanggan: ${order.customerName}<br/>
            Meja: #${order.tableNumber}<br/>
            Metode: ${(order.paymentMethod || "qris").toUpperCase()}<br/>
            Waktu: ${new Date(order.createdAt).toLocaleString("id-ID")}
          </div>
          <div class="line"></div>
          <table>
            ${(order.items || [])
              .map((item) => {
                const name = item.menu?.name || item.name || "Menu Item";
                const price = item.price || item.menu?.price || 0;
                return `
                <tr>
                  <td colspan="2">${name}</td>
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
              <td class="right">Rp ${calculatedSubtotal.toLocaleString("id-ID")}</td>
            </tr>
            ${
              order.discountAmount > 0
                ? `
            <tr>
              <td>Kupon (${order.couponCode || "PROMO"})</td>
              <td class="right">- Rp ${order.discountAmount.toLocaleString("id-ID")}</td>
            </tr>`
                : ""
            }
            <tr>
              <td>Biaya Layanan (${serviceFeePercentage}%)</td>
              <td class="right">Rp ${serviceFeeAmount.toLocaleString("id-ID")}</td>
            </tr>
            <tr>
              <td><strong>TOTAL</strong></td>
              <td class="right"><strong>Rp ${(order.totalAmount || 0).toLocaleString("id-ID")}</strong></td>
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

  // Filter Data Utama Tabel
  const filteredOrders = completedOrders.filter((order) => {
    if (!order.createdAt) return false;

    if (selectedDate) {
      const orderDateObj = new Date(order.createdAt);
      const isSameDate =
        orderDateObj.getDate() === selectedDate.getDate() &&
        orderDateObj.getMonth() === selectedDate.getMonth() &&
        orderDateObj.getFullYear() === selectedDate.getFullYear();
      if (!isSameDate) return false;
    }

    if (selectedPaymentMethod !== "all") {
      const method = (order.paymentMethod || "qris").toLowerCase();
      if (method !== selectedPaymentMethod) return false;
    }

    if (searchTerm.trim() !== "") {
      const query = searchTerm.toLowerCase();
      const matchName = order.customerName?.toLowerCase().includes(query);
      const matchTable = String(order.tableNumber)
        .toLowerCase()
        .includes(query);
      const matchId = order._id.slice(-6).toLowerCase().includes(query);
      if (!matchName && !matchTable && !matchId) return false;
    }

    return true;
  });

  // Kalkulasi Metrik Keuangan
  const totalRevenue = filteredOrders.reduce(
    (acc, order) => acc + (order.totalAmount || 0),
    0,
  );
  const totalServiceFee = filteredOrders.reduce((acc, order) => {
    const sub = (order.items || []).reduce(
      (s, i) => s + (i.price || i.menu?.price || 0) * i.quantity,
      0,
    );
    const fee =
      order.serviceFee && order.serviceFee > 0
        ? order.serviceFee
        : Math.round(
            (sub - (order.discountAmount || 0)) * (serviceFeePercentage / 100),
          );
    return acc + fee;
  }, 0);
  const totalDiscount = filteredOrders.reduce(
    (acc, order) => acc + (order.discountAmount || 0),
    0,
  );

  const handleDownloadReport = () => {
    const dataToExport =
      completedOrders.length > 0 ? completedOrders : filteredOrders;

    if (dataToExport.length === 0) {
      alert("Tidak ada data transaksi yang tersedia untuk diunduh.");
      return;
    }

    const dateLabel = selectedDate
      ? selectedDate.toISOString().split("T")[0]
      : "Semua_Periode";

    const totalRevAll = dataToExport.reduce(
      (acc, order) => acc + (order.totalAmount || 0),
      0,
    );
    const totalDiscAll = dataToExport.reduce(
      (acc, order) => acc + (order.discountAmount || 0),
      0,
    );
    const totalFeeAll = dataToExport.reduce((acc, order) => {
      const sub = (order.items || []).reduce(
        (s, i) => s + (i.price || i.menu?.price || 0) * i.quantity,
        0,
      );
      const fee =
        order.serviceFee && order.serviceFee > 0
          ? order.serviceFee
          : Math.round(
              (sub - (order.discountAmount || 0)) *
                (serviceFeePercentage / 100),
            );
      return acc + fee;
    }, 0);

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += `ID Pesanan;Waktu Transaksi;Nomor Meja;Nama Pelanggan;Metode Pembayaran;Daftar Item Menu;Subtotal (Rp);Diskon Kupon (Rp);Service Fee ${serviceFeePercentage}% (Rp);Total Pembayaran (Rp);Status\r\n`;

    dataToExport.forEach((order) => {
      const id = `#${order._id.slice(-6).toUpperCase()}`;
      const time = `${new Date(order.createdAt).toLocaleString("id-ID")}`;
      const table = `Meja #${order.tableNumber}`;
      const customer = `${order.customerName.replace(/;/g, ",").replace(/"/g, '""')}`;
      const method = `${(order.paymentMethod || "QRIS").toUpperCase()}`;

      const itemsSummary = (order.items || [])
        .map((item) => {
          const name = item.menu?.name || item.name || "Menu";
          return `${item.quantity}x ${name}`;
        })
        .join(" | ");
      const itemsFormatted = `"${itemsSummary}"`;

      const sub = (order.items || []).reduce(
        (s, i) => s + (i.price || i.menu?.price || 0) * i.quantity,
        0,
      );
      const disc = order.discountAmount || 0;
      const fee =
        order.serviceFee && order.serviceFee > 0
          ? order.serviceFee
          : Math.round((sub - disc) * (serviceFeePercentage / 100));
      const total = order.totalAmount;
      const status = `SELESAI`;

      csvContent += `${id};${time};${table};"${customer}";${method};${itemsFormatted};${sub};${disc};${fee};${total};${status}\r\n`;
    });

    csvContent += `\r\n`;
    csvContent += `REKAPITULASI KESELURUHAN;;;;;;;;;;\r\n`;
    csvContent += `Total Transaksi Berhasil;${dataToExport.length} Pesanan;;;;;;;;;;\r\n`;
    csvContent += `Total Akumulasi Diskon;- Rp ${totalDiscAll.toLocaleString("id-ID")};;;;;;;;;;\r\n`;
    csvContent += `Total Akumulasi Service Fee;Rp ${totalFeeAll.toLocaleString("id-ID")};;;;;;;;;;\r\n`;
    csvContent += `TOTAL PENDAPATAN BERSIH;Rp ${totalRevAll.toLocaleString("id-ID")};;;;;;;;;;\r\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Laporan_Keuangan_${dateLabel}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentOrders = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage((prev) => prev + 1);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage((prev) => prev - 1);
  };

  // --- LOGIKA ANALITIK GRAFIK ---
  const getFilteredChartData = () => {
    const now = new Date();
    let limitDate = null;

    if (chartTimeRange === "week") {
      limitDate = new Date();
      limitDate.setDate(now.getDate() - 7);
    } else if (chartTimeRange === "month") {
      limitDate = new Date();
      limitDate.setMonth(now.getMonth() - 1);
    }

    const sourceData = completedOrders.filter((order) => {
      if (!order.createdAt) return false;
      if (limitDate) return new Date(order.createdAt) >= limitDate;
      return true;
    });

    const grouped = {};
    sourceData.forEach((order) => {
      const d = new Date(order.createdAt);
      let key = "";
      if (chartTimeRange === "month") {
        key = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
      } else if (chartTimeRange === "week") {
        key = d.toLocaleDateString("id-ID", {
          weekday: "short",
          day: "numeric",
        });
      } else {
        key = d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
      }
      grouped[key] = (grouped[key] || 0) + (order.totalAmount || 0);
    });

    const result = Object.keys(grouped).map((date) => ({
      date,
      sales: grouped[date],
    }));

    return result.length > 0 ? result : [{ date: "Hari Ini", sales: 0 }];
  };

  const chartData = getFilteredChartData();

  const categorySalesStats = {};
  let qrisTotalRevenue = 0;
  let cashTotalRevenue = 0;

  filteredOrders.forEach((order) => {
    const method = (order.paymentMethod || "qris").toLowerCase();
    const amount = order.totalAmount || 0;
    if (method === "cash") {
      cashTotalRevenue += amount;
    } else {
      qrisTotalRevenue += amount;
    }

    order.items?.forEach((item) => {
      const cat = item.menu?.category || item.category || "Lainnya";
      const itemRev = (item.price || item.menu?.price || 0) * item.quantity;
      categorySalesStats[cat] = (categorySalesStats[cat] || 0) + itemRev;
    });
  });

  const categoryBarData = Object.keys(categorySalesStats).map((category) => ({
    category,
    revenue: categorySalesStats[category],
  }));

  const paymentComparisonBarData = [
    { name: "QRIS Digital", revenue: qrisTotalRevenue, fill: "#171717" },
    { name: "Tunai / Cash", revenue: cashTotalRevenue, fill: "#16a34a" },
  ];

  return (
    <div className="p-6 lg:p-10 space-y-8 max-w-7xl mx-auto font-sans antialiased text-slate-900 bg-slate-50/60 min-h-screen">
      {/* HERO BANNER - Tema Hitam Elegan */}
      <div className="relative bg-gradient-to-r from-neutral-900 via-zinc-900 to-black rounded-[2.5rem] p-8 lg:p-10 text-white shadow-xl overflow-hidden border border-neutral-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-neutral-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-1.5 rounded-full text-[11px] font-black text-neutral-200 tracking-wider shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 animate-pulse text-neutral-300" />
              <span>SWIFT ORDERING ENTERPRISE ARCHIVE</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
              Riwayat Transaksi & Analitik
            </h1>
            <p className="text-xs lg:text-sm text-neutral-300 font-medium max-w-2xl leading-relaxed">
              Pantau seluruh daftar pesanan selesai, rekapitulasi biaya layanan,
              diskon, dan analitik omset restoran secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => setShowShiftModal(true)}
              className="flex items-center gap-2 px-5 py-3.5 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white rounded-2xl text-xs font-black shadow-md border border-white/15 transition cursor-pointer"
            >
              <Calculator className="w-4 h-4 text-neutral-200" />
              <span>Rekap Shift & Kas Fisik (Z-Report)</span>
            </button>

            <div className="bg-white/10 backdrop-blur-xl border border-white/15 p-4 rounded-3xl flex items-center gap-4 shadow-xl">
              <div className="w-12 h-12 rounded-2xl bg-white text-neutral-900 border border-white/30 flex items-center justify-center font-black shadow-sm">
                <Receipt className="w-5 h-5 text-neutral-900" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-neutral-300 font-bold">
                  Total Omset Bersih
                </p>
                <p className="text-sm font-black font-mono text-emerald-300">
                  Rp {totalRevenue.toLocaleString("id-ID")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Metrik Finansial */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200/80 p-5 rounded-3xl shadow-xs flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold border border-emerald-100">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Akumulasi Service Fee ({serviceFeePercentage}%)
              </p>
              <p className="text-sm font-black font-mono text-slate-900">
                Rp {totalServiceFee.toLocaleString("id-ID")}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 p-5 rounded-3xl shadow-xs flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center font-bold border border-red-100">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Total Diskon Kupon
              </p>
              <p className="text-sm font-black font-mono text-red-600">
                - Rp {totalDiscount.toLocaleString("id-ID")}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 p-5 rounded-3xl shadow-xs flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-neutral-100 text-neutral-900 flex items-center justify-center font-bold border border-neutral-200">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Total Transaksi Selesai
              </p>
              <p className="text-sm font-black font-mono text-slate-900">
                {filteredOrders.length} Pesanan
              </p>
            </div>
          </div>
        </div>

        {/* --- SECTION ANALITIK GRAFIK --- */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 p-5 rounded-3xl shadow-xs">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-neutral-900" />
                Dashboard Analitik & Performa Penjualan
              </h3>
              <p className="text-xs text-slate-500">
                Grafik interaktif tren omset, kategori menu, dan komparasi
                metode bayar QRIS vs Cash.
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 p-1.5 rounded-2xl shadow-2xs">
              <button
                onClick={() => setChartTimeRange("week")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  chartTimeRange === "week"
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                Seminggu
              </button>
              <button
                onClick={() => setChartTimeRange("month")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  chartTimeRange === "month"
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                Sebulan
              </button>
              <button
                onClick={() => setChartTimeRange("all")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  chartTimeRange === "all"
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                Semua
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. Tren Omset Area Chart */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-neutral-900" />
                  Grafik Tren Penjualan
                </h4>
                <p className="text-[11px] text-slate-400">
                  Kurva akumulasi pendapatan bersih.
                </p>
              </div>
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient
                        id="colorSales"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#171717"
                          stopOpacity={0.35}
                        />
                        <stop
                          offset="95%"
                          stopColor="#171717"
                          stopOpacity={0.0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      tickFormatter={(value) => `Rp ${value / 1000}k`}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `Rp ${Number(value).toLocaleString("id-ID")}`,
                        "Pendapatan",
                      ]}
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e2e8f0",
                        borderRadius: "16px",
                        fontSize: "12px",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.05)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#171717"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#colorSales)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Omset Kategori Menu */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-neutral-900" />
                  Omset Kategori Menu
                </h4>
                <p className="text-[11px] text-slate-400">
                  Kontribusi penjualan tiap produk.
                </p>
              </div>
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryBarData} barSize={42}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      tickFormatter={(value) => `Rp ${value / 1000}k`}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `Rp ${Number(value).toLocaleString("id-ID")}`,
                        "Omset",
                      ]}
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e2e8f0",
                        borderRadius: "16px",
                        fontSize: "12px",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.05)",
                      }}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="#171717"
                      radius={[10, 10, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Komparasi Pembayaran QRIS vs Cash */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-neutral-900" />
                  QRIS vs Cash Tunai
                </h4>
                <p className="text-[11px] text-slate-400">
                  Perbandingan metode pembayaran.
                </p>
              </div>
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paymentComparisonBarData} barSize={56}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      tickFormatter={(value) => `Rp ${value / 1000}k`}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `Rp ${Number(value).toLocaleString("id-ID")}`,
                        "Total",
                      ]}
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e2e8f0",
                        borderRadius: "16px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="revenue" radius={[10, 10, 0, 0]}>
                      {paymentComparisonBarData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>

        {/* --- TABEL RIWAYAT TRANSAKSI --- */}
        <section className="bg-white border border-slate-200/80 rounded-[2rem] p-6 lg:p-8 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama, meja, atau ID..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-none focus:border-neutral-900"
                />
              </div>

              <select
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-none focus:border-neutral-900 cursor-pointer"
              >
                <option value="all">Semua Metode</option>
                <option value="qris">QRIS Digital</option>
                <option value="cash">Cash Tunai</option>
              </select>

              <div className="relative" ref={calendarRef}>
                <button
                  type="button"
                  onClick={() => setShowCalendarDropdown((prev) => !prev)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <CalendarIcon className="w-4 h-4 text-neutral-900" />
                  <span>
                    {selectedDate
                      ? selectedDate.toLocaleDateString("id-ID")
                      : "Filter Tanggal"}
                  </span>
                </button>
                {showCalendarDropdown && (
                  <div className="absolute left-0 mt-2 z-40 bg-white border border-slate-200 rounded-3xl p-4 shadow-2xl">
                    <DayPicker
                      mode="single"
                      selected={selectedDate}
                      onSelect={(date) => {
                        setSelectedDate(date);
                        setShowCalendarDropdown(false);
                      }}
                    />
                    {selectedDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(undefined);
                          setShowCalendarDropdown(false);
                        }}
                        className="w-full mt-2 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Reset Tanggal
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadReport}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-neutral-900 hover:bg-black text-white rounded-2xl text-xs font-bold transition shadow-md shadow-neutral-900/20 cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4 text-neutral-300" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">ID & Waktu</th>
                  <th className="py-3.5 px-4">Pelanggan</th>
                  <th className="py-3.5 px-4">Meja</th>
                  <th className="py-3.5 px-4">Metode</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-800">
                {loading ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="text-center py-16 text-slate-400 font-bold"
                    >
                      Memuat riwayat transaksi...
                    </td>
                  </tr>
                ) : currentOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="text-center py-16 text-slate-400 font-bold"
                    >
                      Tidak ada transaksi ditemukan.
                    </td>
                  </tr>
                ) : (
                  currentOrders.map((order) => (
                    <tr
                      key={order._id}
                      className="hover:bg-slate-50/80 transition"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-mono font-black text-slate-900">
                          #{order._id.slice(-6).toUpperCase()}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {order.customerName}
                      </td>
                      <td className="py-3.5 px-4">Meja #{order.tableNumber}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase ${
                            (order.paymentMethod || "qris").toLowerCase() ===
                            "cash"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-neutral-100 text-neutral-900 border border-neutral-200"
                          }`}
                        >
                          {(order.paymentMethod || "QRIS").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-emerald-600">
                        Rp {(order.totalAmount || 0).toLocaleString("id-ID")}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenModal(order)}
                            className="p-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-xl cursor-pointer"
                            title="Detail Transaksi"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintReceipt(order)}
                            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
                            title="Cetak Struk"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && filteredOrders.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500">
                Menampilkan {indexOfFirstItem + 1} -{" "}
                {Math.min(indexOfLastItem, filteredOrders.length)} dari{" "}
                {filteredOrders.length} transaksi
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl text-xs font-bold cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Sebelumnya
                </button>
                <span className="text-xs font-black px-2">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                  className="flex items-center gap-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Berikutnya <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* MODAL DETAIL TRANSAKSI */}
      {showModal && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Detail Transaksi #{selectedOrder._id.slice(-6).toUpperCase()}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p>
                <strong>Pelanggan:</strong> {selectedOrder.customerName} (Meja #
                {selectedOrder.tableNumber})
              </p>
              <p>
                <strong>Metode:</strong>{" "}
                {(selectedOrder.paymentMethod || "QRIS").toUpperCase()}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs max-h-56 overflow-y-auto">
              {(selectedOrder.items || []).map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {item.quantity}x {item.menu?.name || item.name || "Menu"}
                  </span>
                  <span className="font-mono font-bold">
                    Rp{" "}
                    {(
                      (item.price || item.menu?.price || 0) * item.quantity
                    ).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-200 flex justify-between font-black text-sm">
                <span>TOTAL</span>
                <span className="text-emerald-600 font-mono">
                  Rp {(selectedOrder.totalAmount || 0).toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handlePrintReceipt(selectedOrder)}
              className="w-full bg-neutral-900 hover:bg-black text-white py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Cetak Struk
            </button>
          </div>
        </div>
      )}

      {/* MODAL REKAP SHIFT (Z-REPORT) */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Rekap Shift & Kas Fisik (Z-Report)
                </h3>
                <p className="text-xs text-slate-500">
                  Cocokkan uang fisik laci kasir dengan omset sistem.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowShiftModal(false)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value)}
                placeholder="Nama Shift"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:border-neutral-900"
              />
              <input
                type="text"
                value={cashierNameInput}
                onChange={(e) => setCashierNameInput(e.target.value)}
                placeholder="Nama Kasir"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                "100000",
                "50000",
                "20000",
                "10000",
                "5000",
                "2000",
                "1000",
              ].map((nom) => (
                <div key={nom}>
                  <label className="block font-bold text-slate-600 mb-1">
                    Rp {Number(nom).toLocaleString("id-ID")} (lbr)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={denominations[nom]}
                    onChange={(e) =>
                      handleDenominationChange(nom, e.target.value)
                    }
                    placeholder="0"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold focus:outline-none focus:border-neutral-900"
                  />
                </div>
              ))}
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  Total Koin (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={denominations.coins}
                  onChange={(e) =>
                    handleDenominationChange("coins", e.target.value)
                  }
                  placeholder="0"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold focus:outline-none focus:border-neutral-900"
                />
              </div>
            </div>

            <div className="bg-neutral-900 text-white rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-300">Target Kas Sistem</span>
                <span className="font-mono font-bold">
                  Rp {expectedCashRevenue.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-300">Total Fisik Laci</span>
                <span className="font-mono font-bold">
                  Rp {totalPhysicalCash.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/15 font-black">
                <span>Selisih Kas</span>
                <span
                  className={`font-mono ${
                    cashDifference === 0
                      ? "text-emerald-400"
                      : cashDifference > 0
                        ? "text-amber-300"
                        : "text-red-400"
                  }`}
                >
                  {cashDifference >= 0 ? "+ Rp " : "- Rp "}
                  {Math.abs(cashDifference).toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePrintShiftReport}
              className="w-full bg-neutral-900 hover:bg-black text-white py-3.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Cetak Laporan Shift (Z-Report)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
