import React, { useState, useEffect } from "react";
import {
  Users,
  UserPlus,
  Shield,
  Trash2,
  Edit3,
  X,
  AlertTriangle,
  Search,
  User,
  Camera,
  Sparkles,
  DollarSign,
  Calendar,
  CheckCircle2,
  FileText,
  Award,
  Clock,
  Eye,
  Download,
  CalendarCheck,
} from "lucide-react";
import API from "../../services/api";
import { gooeyToast } from "goey-toast";

export default function StaffManagement() {
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTab, setSelectedTab] = useState("direktori"); // "direktori", "absensi", "gaji", "shift"

  // State Modal Akun (Tambah / Edit)
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState(null);

  // Form State Akun & Profil Pegawai
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    password: "",
    role: "cashier",
    phone: "",
    position: "Kasir",
    baseSalary: "",
    shift: "Pagi (08:00 - 16:00)",
    photoFile: null,
    photoPreview: "",
  });

  // State Modal Hapus
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Modal State Penggajian (Payroll)
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [activeStaff, setActiveStaff] = useState(null);
  const [payrollData, setPayrollData] = useState({
    month: new Date().toISOString().slice(0, 7),
    bonus: "",
    deduction: "",
    overtimeHours: 0,
    overtimePayRate: 25000,
  });

  // Modal State Riwayat Slip Gaji Staff
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyStaff, setHistoryStaff] = useState(null);

  // Modal State Riwayat Absensi Bulanan
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [attendanceStaff, setAttendanceStaff] = useState(null);
  const [selectedAttendanceMonth, setSelectedAttendanceMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );

  const fetchStaff = async () => {
    setLoading(true);
    try {
      const response = await API.get("/auth/users");
      setStaffList(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error("Gagal mengambil data staff:", err);
      gooeyToast.error("Gagal memuat daftar staff restoran.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const handleOpenAddModal = () => {
    setIsEditing(false);
    setFormData({
      name: "",
      username: "",
      password: "",
      role: "cashier",
      phone: "",
      position: "Kasir",
      baseSalary: "",
      shift: "Pagi (08:00 - 16:00)",
      photoFile: null,
      photoPreview: "",
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (staff) => {
    setIsEditing(true);
    setCurrentId(staff._id);

    let formattedSalary = "";
    if (staff.baseSalary) {
      formattedSalary = `Rp ${new Intl.NumberFormat("id-ID").format(
        staff.baseSalary,
      )}`;
    }

    setFormData({
      name: staff.name || "",
      username: staff.username || "",
      password: "",
      role: staff.role || "cashier",
      phone: staff.phone || "",
      position: staff.position || "Kasir",
      baseSalary: formattedSalary,
      shift: staff.shift || "Pagi (08:00 - 16:00)",
      photoFile: null,
      photoPreview: staff.photo || "",
    });
    setShowModal(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData({
        ...formData,
        photoFile: file,
        photoPreview: URL.createObjectURL(file),
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = new FormData();
      data.append("name", formData.name);
      data.append("username", formData.username);
      data.append("role", formData.role);
      data.append("phone", formData.phone);
      data.append("position", formData.position);
      data.append("shift", formData.shift);

      const rawSalary = formData.baseSalary
        ? formData.baseSalary.replace(/[^0-9]/g, "")
        : "0";
      data.append("baseSalary", Number(rawSalary) || 0);

      if (formData.password) {
        data.append("password", formData.password);
      }
      if (formData.photoFile) {
        data.append("photo", formData.photoFile);
      }

      const config = { headers: { "Content-Type": "multipart/form-data" } };

      if (isEditing) {
        await API.put(`/auth/users/${currentId}`, data, config);
        gooeyToast.success("Data staff & foto berhasil diperbarui!");
      } else {
        await API.post("/auth/users", data, config);
        gooeyToast.success("Staff baru berhasil ditambahkan!");
      }
      setShowModal(false);
      fetchStaff();
    } catch (err) {
      const errorMsg = err.response?.data?.error || "Terjadi kesalahan sistem.";
      gooeyToast.error(errorMsg);
    }
  };

  const confirmDelete = (staff) => {
    setDeleteTarget(staff);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    try {
      await API.delete(`/auth/users/${deleteTarget._id}`);
      gooeyToast.success("Staff berhasil dihapus.");
      setShowDeleteModal(false);
      setDeleteTarget(null);
      fetchStaff();
    } catch (err) {
      const errorMsg = err.response?.data?.error || "Gagal menghapus staff.";
      gooeyToast.error(errorMsg);
    }
  };

  const handleAttendance = async (id, status) => {
    try {
      const now = new Date();
      const timeStr = now.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const checkoutTime = "17:00";

      await API.post(`/auth/users/${id}/attendance`, {
        status,
        checkIn: timeStr,
        checkOut: checkoutTime,
      });
      gooeyToast.success(`Absensi "${status}" berhasil dicatat.`);
      fetchStaff();
    } catch (err) {
      gooeyToast.error("Gagal mencatat absensi.");
    }
  };

  const handleProcessPayroll = async (e) => {
    e.preventDefault();
    if (!activeStaff) return;
    try {
      const calculatedOvertimeBonus =
        (Number(payrollData.overtimeHours) || 0) *
        (Number(payrollData.overtimePayRate) || 0);
      const totalBonusFinal =
        (Number(payrollData.bonus) || 0) + calculatedOvertimeBonus;

      await API.post(`/auth/users/${activeStaff._id}/payroll`, {
        month: payrollData.month,
        baseSalary: activeStaff.baseSalary || 0,
        bonus: totalBonusFinal,
        deduction: Number(payrollData.deduction) || 0,
      });
      gooeyToast.success(`Penggajian ${activeStaff.name} berhasil dicatat!`);
      setShowPayrollModal(false);
      setActiveStaff(null);
      setPayrollData({
        month: new Date().toISOString().slice(0, 7),
        bonus: "",
        deduction: "",
        overtimeHours: 0,
        overtimePayRate: 25000,
      });
      fetchStaff();
    } catch (err) {
      gooeyToast.error("Gagal memproses penggajian.");
    }
  };

  const formatRupiah = (val) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const handleSalaryInput = (e) => {
    const rawValue = e.target.value.replace(/[^0-9]/g, "");
    if (rawValue === "") {
      setFormData({ ...formData, baseSalary: "" });
      return;
    }
    const formatted = new Intl.NumberFormat("id-ID").format(Number(rawValue));
    setFormData({ ...formData, baseSalary: `Rp ${formatted}` });
  };

  const exportAttendanceReport = (staff) => {
    const rows = [
      ["Laporan Absensi Karyawan"],
      ["Nama", staff.name],
      ["Username", staff.username],
      ["Posisi", staff.position || "-"],
      [],
      ["Tanggal", "Jam Masuk", "Jam Keluar", "Status"],
    ];

    (staff.attendance || []).forEach((att) => {
      rows.push([
        att.date?.slice(0, 10) || "-",
        att.checkIn || "-",
        att.checkOut || "-",
        att.status || "-",
      ]);
    });

    const csvContent =
      "data:text/csv;charset=utf-8," + rows.map((e) => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Absensi_${staff.name}_${selectedAttendanceMonth}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    gooeyToast.success("Laporan absensi berhasil diunduh.");
  };

  const filteredStaff = staffList.filter(
    (s) =>
      s.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.role?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.position?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const totalStaffCount = staffList.length;
  const totalMonthlyPayroll = staffList.reduce(
    (acc, curr) => acc + (curr.baseSalary || 0),
    0,
  );
  const totalHadirToday = staffList.filter(
    (s) => s.attendance?.[s.attendance.length - 1]?.status === "Hadir",
  ).length;

  const estimatedPayrollTotal = activeStaff
    ? (Number(activeStaff.baseSalary) || 0) +
      (Number(payrollData.bonus) || 0) +
      (Number(payrollData.overtimeHours) || 0) *
        (Number(payrollData.overtimePayRate) || 0) -
      (Number(payrollData.deduction) || 0)
    : 0;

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
              <span>SWIFT ORDERING ENTERPRISE CORE</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
              Manajemen Tim & Penggajian
            </h1>
            <p className="text-xs lg:text-sm text-neutral-300 font-medium max-w-2xl leading-relaxed">
              Pusat kendali operasional SDM restoran. Kelola hak akses akun,
              kustomisasi posisi kerja, penjadwalan shift, pencatatan absensi,
              hingga audit rekapitulasi gaji bulanan.
            </p>
          </div>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center justify-center gap-2.5 px-6 py-4 bg-white hover:bg-neutral-100 text-neutral-900 rounded-2xl text-xs font-black shadow-xl transition-all duration-300 hover:scale-[1.02] active:scale-95 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4 text-neutral-900" />
            <span>Tambah Staff Baru</span>
          </button>
        </div>

        {/* STATISTIK OVERVIEW CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8 pt-6 border-t border-white/10">
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15 shadow-inner">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-neutral-200">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-neutral-300">
                Total Pegawai Aktif
              </p>
              <p className="text-xl font-black text-white">
                {totalStaffCount} Orang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15 shadow-inner">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-200">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-neutral-300">
                Estimasi Gaji Pokok/Bulan
              </p>
              <p className="text-lg font-black text-white">
                {formatRupiah(totalMonthlyPayroll)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15 shadow-inner">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-neutral-200">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-neutral-300">
                Hadir Hari Ini
              </p>
              <p className="text-xl font-black text-white">
                {totalHadirToday} Terkonfirmasi
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* NAVIGASI TAB & PENCARIAN */}
      <div className="bg-white border border-slate-200/80 rounded-[2rem] shadow-xs p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl overflow-x-auto">
            <button
              onClick={() => setSelectedTab("direktori")}
              className={`px-4 py-3 rounded-xl text-xs font-black transition-all duration-200 cursor-pointer whitespace-nowrap ${
                selectedTab === "direktori"
                  ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Direktori & Akun ({staffList.length})
            </button>
            <button
              onClick={() => setSelectedTab("absensi")}
              className={`px-4 py-3 rounded-xl text-xs font-black transition-all duration-200 cursor-pointer whitespace-nowrap ${
                selectedTab === "absensi"
                  ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Absensi Kehadiran
            </button>
            <button
              onClick={() => setSelectedTab("shift")}
              className={`px-4 py-3 rounded-xl text-xs font-black transition-all duration-200 cursor-pointer whitespace-nowrap ${
                selectedTab === "shift"
                  ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Jadwal Shift Kerja
            </button>
            <button
              onClick={() => setSelectedTab("gaji")}
              className={`px-4 py-3 rounded-xl text-xs font-black transition-all duration-200 cursor-pointer whitespace-nowrap ${
                selectedTab === "gaji"
                  ? "bg-neutral-900 text-white shadow-md shadow-neutral-900/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Penggajian (Payroll)
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama, posisi, atau role..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-neutral-900 focus:bg-white transition-all shadow-inner"
            />
          </div>
        </div>

        {/* TAB 1: DIREKTORI & AKUN */}
        {selectedTab === "direktori" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-4">Pegawai & Akun</th>
                  <th className="py-4 px-4">Posisi & Hak Akses</th>
                  <th className="py-4 px-4">Shift Aktif</th>
                  <th className="py-4 px-4">Gaji Pokok</th>
                  <th className="py-4 px-4 text-center">Aksi Kontrol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-800">
                {loading ? (
                  <tr>
                    <td
                      colSpan="5"
                      className="text-center py-16 text-slate-400 font-bold animate-pulse"
                    >
                      Memuat direktori staff restoran...
                    </td>
                  </tr>
                ) : filteredStaff.length > 0 ? (
                  filteredStaff.map((staff) => (
                    <tr
                      key={staff._id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="py-4 px-4 flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-neutral-800 to-black text-neutral-100 font-black overflow-hidden flex items-center justify-center shrink-0 border border-slate-200 shadow-sm group-hover:scale-105 transition-transform">
                          {staff.photo ? (
                            <img
                              src={staff.photo}
                              alt={staff.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            staff.name?.charAt(0).toUpperCase() || (
                              <User className="w-5 h-5" />
                            )
                          )}
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-900 text-sm">
                            {staff.name}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono font-medium">
                            @{staff.username} • {staff.phone || "No telp -"}
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-4 space-y-1.5">
                        <div className="font-bold text-slate-700 text-xs inline-flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
                          <Award className="w-3.5 h-3.5 text-neutral-900" />
                          {staff.position || "Kasir"}
                        </div>
                        <div>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                              staff.role === "owner"
                                ? "bg-amber-100 text-amber-800 border border-amber-200"
                                : staff.role === "kitchen"
                                  ? "bg-neutral-200 text-neutral-900 border border-neutral-300"
                                  : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                            }`}
                          >
                            <Shield className="w-2.5 h-2.5" />
                            {staff.role}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1.5 bg-neutral-100 text-neutral-800 px-3 py-1.5 rounded-xl border border-neutral-200 font-bold text-[11px]">
                          <Clock className="w-3.5 h-3.5 text-neutral-600" />
                          {staff.shift || "Pagi (08:00 - 16:00)"}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-black text-emerald-600 text-sm">
                        {formatRupiah(staff.baseSalary)}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => {
                              setHistoryStaff(staff);
                              setShowHistoryModal(true);
                            }}
                            className="p-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl transition-all shadow-2xs cursor-pointer"
                            title="Lihat Riwayat & Slip Gaji"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(staff)}
                            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all shadow-2xs cursor-pointer"
                            title="Edit / Reset Password"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => confirmDelete(staff)}
                            className="p-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl transition-all shadow-2xs cursor-pointer"
                            title="Hapus Akun"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan="5"
                      className="text-center py-16 text-slate-400 font-bold"
                    >
                      Tidak ada staff yang ditemukan dalam pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: ABSENSI KEHADIRAN */}
        {selectedTab === "absensi" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-medium">
              Catat kehadiran harian staf atau lihat rekapitulasi absensi
              bulanan secara lengkap.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    <th className="py-4 px-4">Pegawai</th>
                    <th className="py-4 px-4">Role / Posisi</th>
                    <th className="py-4 px-4">Status Kehadiran Hari Ini</th>
                    <th className="py-4 px-4 text-center">Aksi Presensi</th>
                    <th className="py-4 px-4 text-center">Rekap Bulanan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-800">
                  {filteredStaff.map((staff) => {
                    const lastAtt =
                      staff.attendance?.[staff.attendance.length - 1];
                    return (
                      <tr
                        key={staff._id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-4 px-4 flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                            {staff.photo ? (
                              <img
                                src={staff.photo}
                                alt={staff.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <User className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <span className="font-extrabold text-slate-900 text-sm">
                              {staff.name}
                            </span>
                            <p className="text-[10px] text-slate-400 font-mono">
                              @{staff.username}
                            </p>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-600 uppercase text-[10px] font-black">
                          {staff.role} ({staff.position || "Kasir"})
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${
                              lastAtt?.status === "Hadir"
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                : lastAtt?.status === "Izin"
                                  ? "bg-amber-100 text-amber-800 border border-amber-200"
                                  : lastAtt?.status === "Sakit"
                                    ? "bg-neutral-200 text-neutral-800 border border-neutral-300"
                                    : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {lastAtt?.status || "Belum Absen"}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() =>
                                handleAttendance(staff._id, "Hadir")
                              }
                              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black transition-all shadow-xs cursor-pointer active:scale-95"
                            >
                              Hadir
                            </button>
                            <button
                              onClick={() =>
                                handleAttendance(staff._id, "Izin")
                              }
                              className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10px] font-black transition-all shadow-xs cursor-pointer active:scale-95"
                            >
                              Izin
                            </button>
                            <button
                              onClick={() =>
                                handleAttendance(staff._id, "Sakit")
                              }
                              className="px-3 py-2 bg-neutral-900 hover:bg-black text-white rounded-xl text-[10px] font-black transition-all shadow-xs cursor-pointer active:scale-95"
                            >
                              Sakit
                            </button>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <button
                            onClick={() => {
                              setAttendanceStaff(staff);
                              setShowAttendanceModal(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-xl text-[11px] font-black transition shadow-xs cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Lihat Bulan Ini
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: JADWAL SHIFT KERJA */}
        {selectedTab === "shift" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-medium">
              Pengaturan shift kerja dan pembagian waktu operasional staf
              restoran.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-50 border border-slate-200/80 p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black bg-amber-100 text-amber-800 px-3 py-1 rounded-full">
                    Shift Pagi
                  </span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  08:00 - 16:00 WIB
                </h4>
                <p className="text-xs text-slate-500">
                  Shift operasional pembukaan restoran dan pelayanan awal.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black bg-neutral-200 text-neutral-900 px-3 py-1 rounded-full">
                    Shift Siang
                  </span>
                  <Clock className="w-4 h-4 text-neutral-800" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  14:00 - 22:00 WIB
                </h4>
                <p className="text-xs text-slate-500">
                  Shift pelayanan jam puncak makan siang hingga malam.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black bg-purple-100 text-purple-800 px-3 py-1 rounded-full">
                    Shift Malam
                  </span>
                  <Clock className="w-4 h-4 text-purple-600" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  16:00 - 00:00 WIB
                </h4>
                <p className="text-xs text-slate-500">
                  Shift penutupan restoran, audit kasir, dan kebersihan akhir.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto pt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    <th className="py-4 px-4">Pegawai</th>
                    <th className="py-4 px-4">Posisi</th>
                    <th className="py-4 px-4">Jadwal Shift Saat Ini</th>
                    <th className="py-4 px-4 text-center">Ubah Jadwal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-800">
                  {filteredStaff.map((staff) => (
                    <tr
                      key={staff._id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 px-4 font-extrabold text-slate-900">
                        {staff.name}
                      </td>
                      <td className="py-4 px-4 text-slate-600">
                        {staff.position || "Kasir"}
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1.5 bg-neutral-100 text-neutral-800 px-3 py-1.5 rounded-xl border border-neutral-200 font-bold text-[11px]">
                          <Clock className="w-3.5 h-3.5 text-neutral-600" />
                          {staff.shift || "Pagi (08:00 - 16:00)"}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => handleOpenEditModal(staff)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900 hover:bg-black text-white rounded-xl text-[11px] font-bold transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Atur Shift
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: PENGGAJIAN (PAYROLL) */}
        {selectedTab === "gaji" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-medium">
              Proses pembayaran gaji bulanan, bonus, lembur, dan potongan untuk
              setiap staf.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    <th className="py-4 px-4">Pegawai</th>
                    <th className="py-4 px-4">Posisi</th>
                    <th className="py-4 px-4">Gaji Pokok</th>
                    <th className="py-4 px-4">Riwayat Slip</th>
                    <th className="py-4 px-4 text-center">Aksi Penggajian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-800">
                  {filteredStaff.map((staff) => (
                    <tr
                      key={staff._id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 px-4 font-extrabold text-slate-900">
                        {staff.name}
                      </td>
                      <td className="py-4 px-4 text-slate-600">
                        {staff.position || "Kasir"}
                      </td>
                      <td className="py-4 px-4 font-black text-emerald-600">
                        {formatRupiah(staff.baseSalary)}
                      </td>
                      <td className="py-4 px-4">
                        <button
                          onClick={() => {
                            setHistoryStaff(staff);
                            setShowHistoryModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl text-[11px] font-bold transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />{" "}
                          {(staff.payrollHistory || []).length} Slip
                        </button>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => {
                            setActiveStaff(staff);
                            setShowPayrollModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-neutral-900 hover:bg-black text-white rounded-xl text-[11px] font-black transition cursor-pointer shadow-xs"
                        >
                          <DollarSign className="w-3.5 h-3.5" /> Proses Gaji
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL TAMBAH / EDIT STAFF */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="text-lg font-black text-slate-900">
                {isEditing ? "Edit Data Staff" : "Tambah Staff Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Upload Foto */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                  {formData.photoPreview ? (
                    <img
                      src={formData.photoPreview}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="space-y-1">
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 hover:bg-black text-white rounded-xl font-bold cursor-pointer transition">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Pilih Foto Profil</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[10px] text-slate-400">
                    JPG/PNG maksimal 2MB.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Username Login
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.username}
                    onChange={(e) =>
                      setFormData({ ...formData, username: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {isEditing ? "Password Baru (Opsional)" : "Password Awal"}
                  </label>
                  <input
                    type="password"
                    required={!isEditing}
                    placeholder={
                      isEditing ? "Kosongkan jika tetap" : "••••••••"
                    }
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    No. Telepon
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="08xxxxxxxxxx"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Role Akses
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900 cursor-pointer"
                  >
                    <option value="cashier">Cashier (Kasir)</option>
                    <option value="kitchen">Kitchen (Dapur)</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Posisi Jabatan
                  </label>
                  <input
                    type="text"
                    value={formData.position}
                    onChange={(e) =>
                      setFormData({ ...formData, position: e.target.value })
                    }
                    placeholder="Kasir / Koki / Pelayan"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Gaji Pokok
                  </label>
                  <input
                    type="text"
                    value={formData.baseSalary}
                    onChange={handleSalaryInput}
                    placeholder="Rp 3.000.000"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-mono font-bold focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Jadwal Shift
                  </label>
                  <select
                    value={formData.shift}
                    onChange={(e) =>
                      setFormData({ ...formData, shift: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900 cursor-pointer"
                  >
                    <option value="Pagi (08:00 - 16:00)">
                      Pagi (08:00 - 16:00)
                    </option>
                    <option value="Siang (14:00 - 22:00)">
                      Siang (14:00 - 22:00)
                    </option>
                    <option value="Malam (16:00 - 00:00)">
                      Malam (16:00 - 00:00)
                    </option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3 rounded-2xl font-bold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-neutral-900 hover:bg-black text-white py-3 rounded-2xl font-bold transition cursor-pointer shadow-lg shadow-neutral-900/20"
                >
                  {isEditing ? "Simpan Perubahan" : "Tambahkan Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {showDeleteModal && deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 w-full max-w-sm space-y-5 shadow-2xl text-center">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Hapus Akun {deleteTarget.name}?
              </h3>
              <p className="text-xs text-slate-500">
                Tindakan ini tidak dapat dibatalkan. Semua data terkait akun
                staff ini akan dihapus.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PROSES PENGGAJIAN */}
      {showPayrollModal && activeStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Proses Penggajian
                </h3>
                <p className="text-xs text-slate-500">{activeStaff.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPayrollModal(false)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProcessPayroll} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Bulan Gaji
                </label>
                <input
                  type="month"
                  required
                  value={payrollData.month}
                  onChange={(e) =>
                    setPayrollData({ ...payrollData, month: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex justify-between items-center">
                <span className="font-bold text-slate-600">Gaji Pokok</span>
                <span className="font-black text-slate-900">
                  {formatRupiah(activeStaff.baseSalary)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Bonus (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={payrollData.bonus}
                    onChange={(e) =>
                      setPayrollData({ ...payrollData, bonus: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Potongan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={payrollData.deduction}
                    onChange={(e) =>
                      setPayrollData({
                        ...payrollData,
                        deduction: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Jam Lembur
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={payrollData.overtimeHours}
                    onChange={(e) =>
                      setPayrollData({
                        ...payrollData,
                        overtimeHours: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tarif/Jam (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={payrollData.overtimePayRate}
                    onChange={(e) =>
                      setPayrollData({
                        ...payrollData,
                        overtimePayRate: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-semibold focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="bg-neutral-900 text-white rounded-2xl p-4 flex justify-between items-center">
                <span className="font-bold text-neutral-300">
                  Total Diterima
                </span>
                <span className="text-base font-black text-emerald-400">
                  {formatRupiah(estimatedPayrollTotal)}
                </span>
              </div>

              <button
                type="submit"
                className="w-full bg-neutral-900 hover:bg-black text-white py-3.5 rounded-2xl font-bold transition cursor-pointer shadow-lg shadow-neutral-900/20"
              >
                Simpan & Catat Slip Gaji
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RIWAYAT SLIP GAJI */}
      {showHistoryModal && historyStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Riwayat Slip Gaji
                </h3>
                <p className="text-xs text-slate-500">{historyStaff.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(historyStaff.payrollHistory || []).length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-10">
                Belum ada riwayat slip gaji untuk pegawai ini.
              </p>
            ) : (
              <div className="space-y-3">
                {historyStaff.payrollHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-1.5"
                  >
                    <div className="flex justify-between font-black text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-neutral-700" />
                        {item.month || "-"}
                      </span>
                      <span className="text-emerald-600">
                        {formatRupiah(
                          (item.baseSalary || 0) +
                            (item.bonus || 0) -
                            (item.deduction || 0),
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Pokok: {formatRupiah(item.baseSalary)}</span>
                      <span>Bonus: {formatRupiah(item.bonus)}</span>
                      <span>Potongan: {formatRupiah(item.deduction)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL RIWAYAT ABSENSI BULANAN */}
      {showAttendanceModal && attendanceStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <CalendarCheck className="w-5 h-5 text-neutral-900" />
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Rekap Absensi Bulanan
                  </h3>
                  <p className="text-xs text-slate-500">
                    {attendanceStaff.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAttendanceModal(false)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <input
                type="month"
                value={selectedAttendanceMonth}
                onChange={(e) => setSelectedAttendanceMonth(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-neutral-900"
              />
              <button
                type="button"
                onClick={() => exportAttendanceReport(attendanceStaff)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 hover:bg-black text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>

            {(attendanceStaff.attendance || []).length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-10">
                Belum ada catatan absensi.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                      <th className="py-2.5 px-3">Tanggal</th>
                      <th className="py-2.5 px-3">Masuk</th>
                      <th className="py-2.5 px-3">Keluar</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(attendanceStaff.attendance || [])
                      .filter(
                        (att) =>
                          !selectedAttendanceMonth ||
                          (att.date || "").startsWith(selectedAttendanceMonth),
                      )
                      .map((att, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-mono">
                            {att.date?.slice(0, 10) || "-"}
                          </td>
                          <td className="py-2.5 px-3">{att.checkIn || "-"}</td>
                          <td className="py-2.5 px-3">{att.checkOut || "-"}</td>
                          <td className="py-2.5 px-3 font-bold">
                            {att.status || "-"}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
