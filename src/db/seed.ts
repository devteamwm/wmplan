import { count } from 'drizzle-orm';
import { db } from './index.js';
import {
  employees,
  masterOptions,
  notifications,
  programLogs,
  programs,
  rabItems,
  users,
} from './schema.js';

const INITIAL_DEPTS = [
  'HR',
  'HR-GA / Purchasing',
  'Business Development',
  'Operation',
  'Brand and Communication',
  'Creative',
  'Legal and Compliance',
  'Finance & Data Analyst',
  'Physiotherapist',
  'Project Expansion',
];

const INITIAL_PROGRAM_CATS = [
  'Pengembangan SDM',
  'Training',
  'Operasional',
  'Brand',
  'Campaign & Event',
  'Kampanye & Promosi',
  'Kesejahteraan Karyawan',
  'Renovasi & Pemeliharaan',
  'Pengadaan Barang & Aset',
  'Pengembangan Sistem / IT',
  'Perizinan, Legal & Kepatuhan',
  'Event',
  'Project',
  'Marketing',
];

const INITIAL_BUDGET_CATS = ['Training', 'Operasional', 'Marketing', 'Project'];

const INITIAL_ITEM_CATS = [
  'Training',
  'Marketing',
  'Operasional',
  'Peralatan',
  'Jasa Profesional',
  'Jasa',
  'Konsumsi',
  'Sewa',
  'Software',
];

const INITIAL_EMPLOYEES: Array<{ name: string; department: string; position: string }> = [
  { name: 'Rina Wijaya', department: 'HR', position: 'Head of People Development' },
  { name: 'Nadia Putri', department: 'HR', position: 'Learning & Development Specialist' },
  { name: 'Dewi Kusuma', department: 'HR', position: 'Employer Branding Lead' },
  { name: 'Lestari Wulandari', department: 'HR', position: 'Employee Engagement Officer' },
  { name: 'Siti Rahmawati', department: 'HR', position: 'Talent Acquisition Lead' },
  { name: 'Fajar Nugroho', department: 'HR', position: 'Senior Recruiter' },
  { name: 'Teguh Wibowo', department: 'HR-GA / Purchasing', position: 'GA & Purchasing Manager' },
  { name: 'Dimas Saputra', department: 'HR-GA / Purchasing', position: 'Procurement Officer' },
  { name: 'Eka Putri Rahayu', department: 'HR', position: 'HR Operations Supervisor' },
  { name: 'Maya Sari', department: 'HR', position: 'People Operations Specialist' },
  { name: 'Hendra Gunawan', department: 'Business Development', position: 'Business Development Manager' },
  { name: 'Andi Pratama', department: 'Business Development', position: 'Partnership Executive' },
  { name: 'Budi Santoso', department: 'Operation', position: 'Head of Clinic Operations' },
  { name: 'dr. Hendra Wijaya', department: 'Operation', position: 'Clinical Operations Supervisor' },
  { name: 'Citra Lestari', department: 'Brand and Communication', position: 'Brand & Comm Manager' },
  { name: 'Gita Permata', department: 'Brand and Communication', position: 'PR & Event Coordinator' },
  { name: 'Rizky Ramadhan', department: 'Creative', position: 'Creative Director' },
  { name: 'Intan Permatasari', department: 'Creative', position: 'Senior Visual Designer' },
  { name: 'Bagus Prakoso', department: 'Legal and Compliance', position: 'Legal & Compliance Manager' },
  { name: 'Ratna Sari Dewi', department: 'Legal and Compliance', position: 'Regulatory Affairs Officer' },
  { name: 'Agung Nugroho', department: 'Finance & Data Analyst', position: 'Finance & Data Lead' },
  { name: 'Yusuf Maulana', department: 'Finance & Data Analyst', position: 'Senior Financial Analyst' },
  { name: 'dr. Clara Tanuwijaya', department: 'Physiotherapist', position: 'Head of Physiotherapy' },
  { name: 'Ayu Lestari', department: 'Physiotherapist', position: 'Senior Physiotherapist' },
  { name: 'Arief Rahman', department: 'Project Expansion', position: 'Expansion Project Manager' },
  { name: 'Dian Kurniawan', department: 'Project Expansion', position: 'Site Development Coordinator' },
];

const DEPT_PIC_EMAIL: Record<string, string> = {
  'HR': 'hr@wmcenter.id',
  'HR-GA / Purchasing': 'mia@wmcenter.id',
  'Legal and Compliance': 'legal@wmcenter.id',
  'Business Development': 'businessdevelopment@wmcenter.id',
  'Operation': 'operations@wmcenter.id',
  'Project Expansion': 'bella.indaini@gmail.com',
  'Brand and Communication': 'creative@wmcenter.id',
  'Creative': 'nanakuinra@gmail.com',
  'Finance & Data Analyst': 'dataanalystwmcenter@gmail.com',
  'Physiotherapist': 'physio@wmcenter.id',
};

function resolveCreatorEmail(code: string, department: string): string {
  if (code.startsWith('FIN-')) return 'finance@wmcenter.id';
  if (code.startsWith('DAT-')) return 'dataanalystwmcenter@gmail.com';
  return DEPT_PIC_EMAIL[department] ?? 'operations@wmcenter.id';
}

type SeedItem = {
  name: string;
  category: string;
  allocation: string;
  month: string;
  qty: number;
  unit: string;
  unitPrice: number;
  note: string;
};

type SeedLog = {
  actorEmail: string;
  actorName: string;
  actorRole: string;
  action: string;
  note: string;
};

type SeedProgram = {
  code: string;
  department: string;
  name: string;
  category: string;
  executionType: string;
  frequency: string;
  customInterval: number;
  objective: string;
  indicator: string;
  startDate: string;
  endDate: string;
  timelineNote: string;
  status: string;
  rabCategory: string;
  picName: string;
  submittedDate: string;
  lastRevisionNote: string;
  lastRevisionBy: string;
  lastRevisionRole: string;
  items?: SeedItem[];
  logs?: SeedLog[];
};

const SEED_PROGRAMS: SeedProgram[] = [
  { code: 'GA-01', department: 'HR-GA / Purchasing', name: 'Penambahan Teknisi Lapangan (Rasio 1:4 Cabang)', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menambah teknisi dari 1 menjadi 8 orang (maks. 4 cabang per teknisi per zona) agar SLA perbaikan dan pemeliharaan klinik tercapai.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 4, 10, 12', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'GA-02', department: 'HR-GA / Purchasing', name: 'Penataan Struktur General Affairs per Zona', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membentuk struktur 1 Lead GA dan 3 GA Staff per zona (3 cabang per staf) untuk mempercepat tindak lanjut vendor, aset, dan kebutuhan operasional cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 11, 12', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'GA-03', department: 'HR-GA / Purchasing', name: 'Pendataan Ulang As-Built & Checklist Klinik Baru', category: 'Operasional', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mendata ulang gambar kerja as-built seluruh klinik eksisting serta menerapkan checklist bertahap (30%, 60%, 100%) pada pembangunan klinik baru.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 5', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'GA-04', department: 'HR-GA / Purchasing', name: 'SOP/IK Maintenance Aset Klinik & Matriks Skala Prioritas', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyusun SOP perawatan ringan oleh tim klinik (AC, toren, genset, CCTV, alat fisio) serta matriks level prioritas kerusakan untuk acuan SLA.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 6, 7', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'GA-05', department: 'HR-GA / Purchasing', name: 'Dashboard SLA Maintenance & Sistem Tiket Perbaikan', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun sistem pelaporan dan monitoring tiket perbaikan serta jadwal rutin secara transparan di seluruh cabang dengan target penyelesaian tepat waktu ≥90%.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 8, 12', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'PUR-01', department: 'HR-GA / Purchasing', name: 'Pengadaan & Operasional Warehouse Terpusat', category: 'Pengadaan Barang & Aset', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyiapkan gudang terpusat (area Rasuna Said) untuk menampung stok BHP/cetakan/paket opening serta efisiensi pembelian partai besar (target hemat ≥10%).', indicator: '-', startDate: '2026-10-01', endDate: '2027-09-30', timelineNote: 'Q4 2026 – Q3 2027 | Ref: Hal. 5–9, 22, 24', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'PUR-02', department: 'HR-GA / Purchasing', name: 'Sistem PPIC & Paket Opening per Batch (5–6 Cabang)', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Merencanakan kebutuhan stok minimum, menjadi alarm pembelian, dan menyiapkan paket opening 24 cabang baru dalam ±5 batch belanja partai.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q1 – Q4 2027 | Ref: Hal. 10–11, 24', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'PUR-03', department: 'HR-GA / Purchasing', name: 'Pencatatan Stok Terpusat & Stock Opname Bulanan', category: 'Pengembangan Sistem / IT', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menerapkan SKU seragam di Portal Purchasing, kartu stok cabang, jadwal distribusi baku, serta stock opname bulanan guna mencapai akurasi stok ≥98%.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Bulanan | Ref: Hal. 13–14, 20–21', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'PUR-04', department: 'HR-GA / Purchasing', name: 'Vendor Partnership & PKS Harga Terkunci 6–12 Bulan', category: 'Operasional', executionType: 'Recurring', frequency: 'Semesteran', customInterval: 6, objective: 'Melakukan riset minimal 3 vendor pembanding, mengikat PKS dengan harga terkunci 6–12 bulan, minimal 2 vendor untuk barang kritis, dan evaluasi tiap 6 bulan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Evaluasi Per 6 Bulan | Ref: Hal. 15–16, 21', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'PUR-05', department: 'HR-GA / Purchasing', name: 'Alur Pembayaran Bersih & Aturan Request Luar Anggaran', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memisahkan fungsi beli dan bayar (100% pembayaran vendor & tagihan rutin cabang oleh Finance) serta membatasi request di luar anggaran maks. 10% RAB.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mulai Q1 2027 | Ref: Hal. 17–19', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'PUR-06', department: 'HR-GA / Purchasing', name: 'Penambahan SDM PPIC, Staf Warehouse & Driver', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Merekrut 1 PPIC, 1–2 Staf Admin Warehouse, dan 1 Driver/Kurir untuk menjalankan perencanaan stok, packing, dan distribusi terjadwal ke 40 cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-03-31', timelineNote: 'Mulai Q1 2027 | Ref: Hal. 22, 24', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'EXP-01', department: 'Project Expansion', name: 'Portal WM-EXCOOR (Expansion Control & Coordination)', category: 'Project', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyatukan pengelolaan ekspansi dalam satu portal terintegrasi (10 layer, 4 fase, SLA 90 hari) lengkap dengan approval Project Coordinator & BoD serta arsip dokumen.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 (SLA 90 Hari/Cabang) | Ref: Hal. 2–7', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'EXP-02', department: 'Project Expansion', name: 'Ekspansi Pembukaan 24 Cabang Baru 2027', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membuka 24 cabang baru di berbagai kota (a.l. Cirebon, Manado, Malang, Bali, Lombok, Yogyakarta, Labuan Bajo) secara terstruktur dengan standar handover operasional.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 3, 5', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-01', department: 'Legal and Compliance', name: 'Monitoring & Audit Kepatuhan SIP & SKP Nakes', category: 'Perizinan, Legal & Kepatuhan', executionType: 'Recurring', frequency: 'Semesteran', customInterval: 6, objective: 'Mendata ulang SIP/SKP seluruh tenaga medis, menerapkan auto-reminder H-3 bulan sebelum kedaluwarsa, serta melakukan audit kepatuhan setiap semester.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Audit Per Semester | Ref: Hal. 6', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-02', department: 'Legal and Compliance', name: 'Persiapan Akreditasi Klinik', category: 'Perizinan, Legal & Kepatuhan', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengevaluasi izin OSS klinik yang telah berdiri ≥2 tahun, menyinkronkan data ASPAK/SISDMK/INM, serta membentuk tim internal menuju akreditasi bersama Dinkes/LPA.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 7', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-03', department: 'Legal and Compliance', name: 'Pelaporan LKPM Berkala via OSS', category: 'Perizinan, Legal & Kepatuhan', executionType: 'Recurring', frequency: 'Semesteran', customInterval: 6, objective: 'Menyusun kalender pelaporan investasi (LKPM) tiap badan usaha bersama Finance dan HR serta melaporkan tepat waktu via OSS untuk menghindari sanksi.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Triwulan / Semester | Ref: Hal. 8', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-04', department: 'Legal and Compliance', name: 'Sentralisasi Dokumentasi Administrasi Legal & Master Log', category: 'Perizinan, Legal & Kepatuhan', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengaudit seluruh akta, izin, PKS, dan SK lalu menata arsip terpusat di Cloud Drive dan lemari fisik berkode warna dengan satu Master Log induk.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 9', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-05', department: 'Legal and Compliance', name: 'Pengadaan Legal & Licensing Cabinet', category: 'Perizinan, Legal & Kepatuhan', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyediakan lemari khusus tahan api/terkunci dengan custodian dan SOP akses terbatas untuk menyimpan dokumen asli perizinan dan aset penting.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 10', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-06', department: 'Legal and Compliance', name: 'Integrasi RME dengan SATU SEHAT & SDMK', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menghubungkan sistem Rekam Medis Elektronik (RME) klinik ke API SATU SEHAT & SDMK Kemenkes beserta pelatihan staf dan audit kepatuhan berkala.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 11', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-07', department: 'Legal and Compliance', name: 'SOP Timeline Opening & Legal Expansion Checklist', category: 'Perizinan, Legal & Kepatuhan', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menerapkan gerbang \'Legal Green Light\' sebelum penandatanganan sewa dan memastikan 100% cabang baru opening setelah izin klinik terbit.', indicator: '-', startDate: '2027-02-01', endDate: '2027-12-31', timelineNote: 'Mulai Feb 2027 | Ref: Hal. 12–15', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-08', department: 'Legal and Compliance', name: 'Contract Governance & Partnership Due Diligence', category: 'Perizinan, Legal & Kepatuhan', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menstandarkan pustaka kontrak, alur review perjanjian, pelacakan kewajiban kontrak, serta uji tuntas (due diligence) calon mitra sesuai tingkat risiko.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 4, 12', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-09', department: 'Legal and Compliance', name: 'Whistleblowing System (WBS) & Pelatihan Etika', category: 'Perizinan, Legal & Kepatuhan', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengoperasikan kanal pelaporan pelanggaran yang aman dan adil (zero retaliation) didukung Komite Etik serta sosialisasi rutin bagi karyawan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Refresher Tahunan | Ref: Hal. 16', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'LEG-10', department: 'Legal and Compliance', name: 'Industrial Relations Compliance', category: 'Perizinan, Legal & Kepatuhan', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memitigasi risiko sengketa PHK dan memastikan kepatuhan normatif ketenagakerjaan (upah, lembur, cuti, BPJS) bebas denda Disnaker.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 16', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIN-01', department: 'Finance & Data Analyst', name: 'Ekosistem ERP WM Center (Fondasi Portal Finance)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun satu pusat data terintegrasi untuk seluruh portal divisi dengan Portal Finance sebagai fondasi utama tata kelola transaksi.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 8', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIN-02', department: 'Finance & Data Analyst', name: 'Portal Pengajuan Keuangan (8 Modul Satu Pintu)', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menggantikan pengajuan manual WA/Excel dengan portal satu pintu (Petty Cash, RAB, Refund, Pembelian, Validator Tax, SLA, dan laporan pajak per PT) untuk mendukung 40 cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 8–13', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIN-03', department: 'Finance & Data Analyst', name: 'Automation Recon (Rekonsiliasi Otomatis Berbasis AI)', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengotomasi penarikan dan pencocokan data BRI, Yokke, Kopra Mandiri, dan Web POS menggunakan AI sehingga Finance fokus menelusuri selisih transaksi.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 8, 14–18', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIN-04', department: 'Finance & Data Analyst', name: 'Automation Cash (Menu Cash & Setor Tunai di Web)', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menghadirkan menu Cash langsung di web transaksi agar FO dapat mencocokkan uang fisik dan menyetor tunai tanpa rekap ulang di spreadsheet maupun risiko double setor.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 8, 19', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIN-05', department: 'Finance & Data Analyst', name: 'Audit Laporan Keuangan 14 PT sesuai SAK EP / EMKM oleh KAP', category: 'Perizinan, Legal & Kepatuhan', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Melaksanakan audit independen atas laporan keuangan 14 PT untuk meningkatkan kredibilitas di hadapan pemilik, perbankan, pajak, BPJS, asuransi, dan calon investor.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 8, 22–24', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-01', department: 'Physiotherapist', name: 'Improving Clinical Competency (Pelatihan & Evaluasi Klinis)', category: 'Training', executionType: 'Recurring', frequency: 'Mingguan', customInterval: 1, objective: 'Menyelenggarakan min. 4 pelatihan klinis/tahun/cabang, evaluasi kompetensi 3x/tahun, diskusi kasus mingguan, shift briefing, dan random clinical audit.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Min. 4x/tahun & Mingguan | Ref: Hal. 5–6', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-02', department: 'Physiotherapist', name: 'Clinical & Occupational Safety Management + Inovasi Alat', category: 'Operasional', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Melaksanakan pelatihan BLS/CPR, ergonomi, safe patient handling, inovasi/modifikasi alat fisio, serta safety audit minimal 2 kali/tahun di seluruh cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Audit 2x/tahun | Ref: Hal. 7, 9', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-03', department: 'Physiotherapist', name: 'Standardized Rehabilitation Outcome & Performance Monitoring', category: 'Operasional', executionType: 'Recurring', frequency: 'Kuartalan', customInterval: 3, objective: 'Menstandarkan pengukuran outcome klinis (NPRS, ROM, functional assessment) serta mewajibkan setiap cabang menyusun laporan clinical outcomes setiap kuartal.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Laporan Kuartalan | Ref: Hal. 10', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-04', department: 'Physiotherapist', name: 'Standardized Patient Assessment & Reassessment (SOAP)', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menstandarkan dokumentasi rekam medis berbasis SOAP, functional assessment, dan reassessment wajib setiap 4 kali pertemuan sesuai indikasi klinis.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 13', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-05', department: 'Physiotherapist', name: 'Individualized Treatment Planning & Goal Setting', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memastikan setiap pasien memiliki rencana terapi dan target pemulihan fungsional individual yang terukur berdasarkan hasil assessment.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 14', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-06', department: 'Physiotherapist', name: 'Functional Improvement & Monitoring Home Exercise Program (HEP)', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menerapkan latihan fungsional terstruktur serta pemberian dan pemantauan Home Exercise Program (HEP) untuk kemandirian pasien.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 15', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-07', department: 'Physiotherapist', name: 'Digital Patient Care (Web Exercise Guideline & Motion App Screening)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan database panduan latihan berbasis web serta pemanfaatan aplikasi motion analysis untuk screening awal postur dan gerak pasien.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 16', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-08', department: 'Physiotherapist', name: 'Fair Workplace & Physiotherapist Well-Being Management', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menetapkan standar jam kerja, pembagian shift, hari libur, kebijakan event, dan penyesuaian jumlah fisioterapis agar beban kerja adil di tiap cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 20', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-09', department: 'Physiotherapist', name: 'Objective Performance Management & Sistem Ranking Fisioterapis', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menerapkan penilaian kinerja dan perankingan fisioterapis terbaik berbasis 6 kriteria objektif (produktivitas, kepuasan pasien, klinis, profesionalisme, teamwork, L&D).', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 21–22', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-10', department: 'Physiotherapist', name: 'Integrated People Development, Compensation & Career', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyusun kebijakan kompensasi, benefit, subsidi sertifikasi, serta jenjang karier dan kriteria promosi yang transparan bagi fisioterapis.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-11', department: 'Physiotherapist', name: 'WM Physio English Academy & Knowledge Sharing Kuartalan', category: 'Training', executionType: 'Recurring', frequency: 'Mingguan', customInterval: 1, objective: 'Menjalankan pelatihan bahasa Inggris klinis mingguan bagi fisioterapis serta minimal satu kegiatan pengembangan/knowledge sharing tiap cabang per kuartal.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mingguan & Kuartalan | Ref: Hal. 24–25', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'FIS-12', department: 'Physiotherapist', name: 'WM Academy & Student Clinical Placement Program', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun program pendidikan klinis dan kolaborasi penempatan mahasiswa fisioterapi bersama institusi pendidikan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 26–27', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-01', department: 'Finance & Data Analyst', name: 'Metabase & Lark AI Assistant (Migrasi Looker Studio)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memindahkan 100% dashboard rutin dari Looker Studio ke Metabase serta mengaktifkan Lark AI Agent (LLM lokal) untuk briefing eksekutif harian dan tanya jawab data.', indicator: '-', startDate: '2027-01-01', endDate: '2027-09-30', timelineNote: 'Q1 – Q3 2027 | Ref: Hal. 2–6, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-02', department: 'Finance & Data Analyst', name: 'Predictive Analytics: Forecast POR & Workload Kapasitas', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mendeteksi lonjakan okupansi fisioterapis (POR) dan jam sibuk 14–21 hari sebelumnya untuk rekomendasi penjadwalan/rotasi staf dan mencegah opportunity loss.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Maintenance 2027 | Ref: Hal. 2, 7–9, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-03', department: 'Finance & Data Analyst', name: 'Predictive Analytics: Mesin Rekomendasi Paket Hybrid', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menggabungkan pola transaksi (Apriori) dan diagnosis klinis untuk memberi rekomendasi paket booking terpersonalisasi di alur website.', indicator: '-', startDate: '2027-01-01', endDate: '2027-06-30', timelineNote: 'Q1 – Q2 2027 | Ref: Hal. 2, 7, 10, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-04', department: 'Finance & Data Analyst', name: 'Predictive Analytics: Customer Care Dropout Copilot', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mendeteksi dini pasien berisiko dropout melalui skoring otomatis harian dan menghasilkan antrean prioritas serta draf pesan WhatsApp personal siap kirim.', indicator: '-', startDate: '2027-01-01', endDate: '2027-06-30', timelineNote: 'Q1 – Q2 2027 | Ref: Hal. 2, 7, 11–12, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-05', department: 'Finance & Data Analyst', name: 'KPI Automation Portal (Scorecard Backoffice 1 Pintu)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyatukan pengisian KPI backoffice dalam satu web portal berbasis RBAC di mana KPI kuantitatif terisi otomatis dari Data Local.', indicator: '-', startDate: '2027-01-01', endDate: '2027-09-30', timelineNote: 'Q1 – Q3 2027 | Ref: Hal. 2, 13–15, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-06', department: 'Finance & Data Analyst', name: 'Ekspansi Berbasis Sentimen & Lokasi (Geo & Gmaps Analytics)', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menentukan titik 24 cabang baru di luar buffer 8–10 km menggunakan analisis spasial domisili pasien serta audit sentimen ulasan kompetitor di Google Maps.', indicator: '-', startDate: '2026-10-01', endDate: '2027-12-31', timelineNote: 'Q4 2026 – Q4 2027 | Ref: Hal. 2, 16–18, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-07', department: 'Finance & Data Analyst', name: 'Recovery Benchmark Roadmap (Flag Sembuh & Evidence Marketing)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menambahkan status kesembuhan terstruktur di EMR agar tim FO dapat menjual paket terapi berbasis bukti klinis kesembuhan, bukan diskon harga.', indicator: '-', startDate: '2027-01-01', endDate: '2027-06-30', timelineNote: 'Q1 – Q2 2027 | Ref: Hal. 2, 19–20, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-08', department: 'Finance & Data Analyst', name: 'AI MoM Generator (Speech-to-Text On-Premise)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengotomasi notulensi rapat offline (mic 360°, transkripsi Whisper lokal, ekstraksi Action & Decision) dan mendistribusikannya otomatis via Lark Bot.', indicator: '-', startDate: '2027-01-01', endDate: '2027-06-30', timelineNote: 'Q1 – Q2 2027 | Ref: Hal. 2, 21, 23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'DAT-09', department: 'Finance & Data Analyst', name: 'Smart TV Executive Display Ruang BoD', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menampilkan live dashboard Metabase (Revenue MTD, POR/BOR, Leaderboard cabang) di Smart TV ruang BoD secara otomatis dengan rotasi tab tiap 20 detik.', indicator: '-', startDate: '2027-01-01', endDate: '2027-03-31', timelineNote: 'Q1 2027 | Ref: Hal. 2, 22–23', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-01', department: 'Operation', name: 'Patient Lifecycle & Retention Engine', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengelompokkan pasien berdasarkan tahapan terapi (New, Active, Follow-Up Due, Lapsed, Complete) untuk prioritas follow-up yang tepat sasaran dan mencegah spam WA.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q2 2027 | Ref: Hal. 6, 8–12, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-02', department: 'Operation', name: 'Next Step Before Checkout', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mewajibkan penjelasan tindak lanjut klinis pasca-sesi oleh fisioterapis dan penawaran pre-booking via iPad oleh FO/GRO beserta pencatatan alasan jika belum booking.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q3 2027 | Ref: Hal. 6, 13–17, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-03', department: 'Operation', name: 'WM Club Membership & Loyalty', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyediakan portal/aplikasi mandiri bagi pasien untuk memantau kunjungan, poin, tier membership, promo, catatan terapi, dan kode referral.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q2 2027 | Ref: Hal. 6, 18–21, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-04', department: 'Operation', name: 'Package Continuity & Payment Clarity (Pemisahan DP & Voucher)', category: 'Operasional', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memisahkan DP dan diskon dari katalog SKU produk menjadi sistem pembayaran/voucher serta mengotomasi pelunasan DP dalam 1 Receipt-ID.', indicator: '-', startDate: '2027-01-01', endDate: '2027-03-31', timelineNote: 'Q1 2027 | Ref: Hal. 6, 22–26, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-05', department: 'Operation', name: 'WM Signature Experience (6 Senses & Video Tutorial Patient Journey)', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyeragamkan pengalaman pasien di seluruh cabang lewat standar 6 Senses (Sight, Scent, Taste, Hear, Touch, Feel) serta video tutorial end-to-end patient journey.', indicator: '-', startDate: '2027-01-01', endDate: '2027-06-30', timelineNote: 'Q1 – Q2 2027 | Ref: Hal. 6, 28–41, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-06', department: 'Operation', name: 'GRO Clinic (Transformasi Front Office ke Guest Relations Officer)', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengubah peran FO menjadi GRO yang proaktif dalam pendampingan pasien, pengenalan nama/wajah, dan penjualan konsultatif menggunakan toolkit digital.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q1 2027 | Ref: Hal. 6, 41–53, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-07', department: 'Operation', name: 'Digital Voice of Patient (NPS/CSAT) & Service Recovery', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengumpulkan survei NPS/CSAT otomatis pasca-bayar (target KKM 90%) dan menangani skor rendah melalui sistem ticketing SLA real-time serta service recovery.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q2 2027 | Ref: Hal. 6, 54–62, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-08', department: 'Operation', name: 'Centralized Customer Care & Booking Conversion', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memusatkan penanganan chat WhatsApp (80% CC pusat, 20% klinik) untuk mencapai SLA balas ≤5 menit dan meningkatkan konversi booking.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q1 2027 | Ref: Hal. 6, 64–71, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-09', department: 'Operation', name: 'Smart Queue & Clinic Flow (Antrian LED & Bed Akrilik)', category: 'Operasional', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengintegrasikan FO Command Desk dengan layar antrian Smart LED TV, alokasi bed per lantai, stopwatch durasi terapi, dan nameplate akrilik personal.', indicator: '-', startDate: '2027-07-01', endDate: '2027-09-30', timelineNote: 'Q3 2027 | Ref: Hal. 6, 72–75, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-10', department: 'Operation', name: 'Service Champions (Kompetisi Layanan GRO & FO)', category: 'Operasional', executionType: 'Recurring', frequency: 'Kuartalan', customInterval: 3, objective: 'Menjaga konsistensi layanan lewat kompetisi per 3 bulan berbasis 4 misi (VOC/Google Review, Right Fit Package, Prebook, Zero Complaint).', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Kuartalan (Mulai Q1 2027) | Ref: Hal. 6, 77–86, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-11', department: 'Operation', name: 'Patient Journey Digital Enablement (CMS Check-In/Out <6 Klik)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memangkas proses check-in/out FO dari 12+ klik menjadi <3–6 klik dengan autofill, validasi NIK instan, dan pencatatan alasan drop-off ke dashboard Lifecycle.', indicator: '-', startDate: '2027-07-01', endDate: '2027-09-30', timelineNote: 'Q3 2027 | Ref: Hal. 6, 87–92, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-12', department: 'Operation', name: 'OIC 2.0 – Operational Intelligence Center (CCTV & Audio Ruang)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengintegrasikan CCTV terpusat dan perekam suara ruang tindakan untuk audit kepatuhan SOP serta pencegahan pelanggaran etik.', indicator: '-', startDate: '2027-07-01', endDate: '2027-09-30', timelineNote: 'Q3 2027 | Ref: Hal. 6, 94–95, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-13', department: 'Operation', name: 'Operational Competency Excellence: Training Sales', category: 'Training', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Melatih FO, GRO, dan BC dalam 5 sesi + 30 hari praktik lapangan terkait product knowledge, needs discovery, dan objection handling untuk konversi booking.', indicator: '-', startDate: '2027-04-01', endDate: '2027-06-30', timelineNote: 'Q2 2027 | Ref: Hal. 6, 96, 98, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-14', department: 'Operation', name: 'Operational Competency Excellence: Training Leadership & Coaching', category: 'Training', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Meningkatkan kapabilitas kepemimpinan, manajemen KPI, dan coaching terstruktur bagi seluruh Branch Coordinator melalui 5 sesi pelatihan.', indicator: '-', startDate: '2027-04-01', endDate: '2027-06-30', timelineNote: 'Q2 2027 | Ref: Hal. 6, 97–98, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-15', department: 'Operation', name: 'Operational Governance & Access Control (Sistem SSO)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyatukan seluruh CMS, master data, dan tools internal ke satu portal berbasis Google Account IDP dan Role-Based Access Control (RBAC).', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 6, 99–104', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-16', department: 'Operation', name: 'Operational Improvement (Kaizen & Process Simplification)', category: 'Operasional', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengevaluasi alur kerja secara berkelanjutan untuk menyederhanakan atau menghapus aktivitas berulang yang tidak efisien tanpa menurunkan mutu.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 6, 105', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-17', department: 'Operation', name: 'Audit Internal & Live Roleplay Cabang', category: 'Operasional', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Melakukan kunjungan audit tim ServQual dan simulasi live roleplay berbasis isu aktual setiap kuartal untuk menjaga kepatuhan SOP cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q1, Q2, Q3, Q4 2027 | Ref: Hal. 6, 106, 108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'OPS-18', department: 'Operation', name: 'Enterprise Risk Register & Accreditation Readiness (ISO/CARF)', category: 'Perizinan, Legal & Kepatuhan', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun sistem Risk Register operasional sekaligus menyiapkan dokumentasi menuju standar akreditasi internasional ISO dan CARF.', indicator: '-', startDate: '2027-01-01', endDate: '2027-09-30', timelineNote: 'Q1 & Q3 2027 | Ref: Hal. 6, 107–108', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-01', department: 'Brand and Communication', name: 'Brand Refreshment 360° (Rebranding WM Center & Ekspansi)', category: 'Brand', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyegarkan dan menyeragamkan identitas brand di seluruh titik kontak pasien untuk mendukung ekspansi 24 cabang serta masuk ke pasar Malaysia & Arab Saudi.', indicator: '-', startDate: '2026-12-01', endDate: '2027-12-31', timelineNote: 'Des 2026 – 2027 | Ref: Hal. 3–5, 20, 25', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-02', department: 'Brand and Communication', name: 'Brand Team Strategic Upskilling (Lab, Creative Clinic, Pitch)', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Meningkatkan kapasitas riset tren, kurasi kampanye kreatif, dan teknik presentasi persuasif bagi tim Brand internal.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 5, 20, 23–24', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-03', department: 'Brand and Communication', name: 'Paid Ads Optimization (Meta Ads & Google Ads)', category: 'Kampanye & Promosi', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengoptimalkan iklan berbayar Meta dan Google Search (SEM) secara berkelanjutan untuk menghasilkan leads dan reservasi pasien baru.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Always-On 2027 | Ref: Hal. 3, 27–30', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-04', department: 'Brand and Communication', name: 'Search & AI Visibility Optimization (GBP, SEO, GEO, AEO)', category: 'Kampanye & Promosi', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Meningkatkan peringkat pencarian Google, Google Business Profile, serta visibilitas di mesin AI melalui optimasi SEO, GEO, dan AEO.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Audit Mingguan & Bulanan | Ref: Hal. 3, 30', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-05', department: 'Brand and Communication', name: 'Data-Driven Social Media Content Ecosystem (@wm.center)', category: 'Kampanye & Promosi', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Memproduksi 20–25 konten bulanan berbasis jurnal/data dengan kerangka Hero–Hub–Hygiene untuk memperkuat kredibilitas klinis dan konversi reservasi.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Bulanan (20–25 konten/bln) | Ref: Hal. 27–28, 31–43', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-06', department: 'Brand and Communication', name: 'Referral Code Program (Kolaborasi Brand & Ops)', category: 'Kampanye & Promosi', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mendorong pasien merekomendasikan WM Center kepada kerabat melalui sistem kode referral dengan imbalan poin/benefit Pulse.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 27', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-07', department: 'Brand and Communication', name: 'Email Newsletter Marketing', category: 'Kampanye & Promosi', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Mengirimkan newsletter berkala sebagai pelengkap WhatsApp blast untuk menjaga engagement dan retensi pasien jangka panjang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Berkala | Ref: Hal. 102', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-08', department: 'Brand and Communication', name: 'WM Center Media (\'Life, from the body\'s POV\')', category: 'Kampanye & Promosi', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun kanal edukasi animasi 2D/motion tentang cara kerja tubuh dalam aktivitas sehari-hari untuk memperluas jangkauan audiens.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 108–109', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-09', department: 'Brand and Communication', name: 'WM Kids Content Engine (3 POV: Kids, Parents, Expert)', category: 'Kampanye & Promosi', executionType: 'Recurring', frequency: 'Mingguan', customInterval: 1, objective: 'Menjalankan produksi rutin 25–30 konten/bulan di @kids.wmcenter untuk meningkatkan kesadaran orang tua mengenai layanan tumbuh kembang anak.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mingguan (5–6x/minggu) | Ref: Hal. 45–49', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-10', department: 'Brand and Communication', name: 'Always-On Parent Engagement & Expert-Led Parent Learning', category: 'Kampanye & Promosi', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Mengelola komunitas orang tua lewat IG Broadcast Channel harian serta sesi IG Live bulanan bersama ahli tumbuh kembang anak.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mulai Q1 2027 (Bulanan) | Ref: Hal. 50', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-11', department: 'Brand and Communication', name: 'WM Kids Rebranding, Maskot Penguin & Kolaborasi Dokter Anak', category: 'Brand', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memperkuat visual WM Kids ramah anak (logo baru, maskot Penguin, fasad klinik, merchandise) serta menjalin kolaborasi konten dengan dokter anak.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Monitoring Kuartalan | Ref: Hal. 51, 86–90, 105', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-12', department: 'Brand and Communication', name: 'WM Family Relay Championship (Brand Activation)', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menggelar lomba lari estafet keluarga (anak 4–14 tahun & orang tua) untuk meningkatkan brand awareness dan edukasi gerak anak.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 52', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-13', department: 'Brand and Communication', name: 'Kids Development Mini Class', category: 'Event', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menyelenggarakan kelas bermain kelompok kecil bulanan (usia 2–8 tahun) di cabang untuk membantu orang tua mengenali tumbuh kembang anak dan konversi asesmen.', indicator: '-', startDate: '2027-04-01', endDate: '2027-12-31', timelineNote: 'Pilot Q2, Bulanan Q2–Q4 2027 | Ref: Hal. 106', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-14', department: 'Brand and Communication', name: 'School & Parenting Workshops', category: 'Event', executionType: 'Recurring', frequency: 'Semesteran', customInterval: 6, objective: 'Bermitra dengan preschool dan TK melalui workshop guru/orang tua serta program skrining tumbuh kembang berkala di sekolah.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Q1–Q4 2027 (Per Semester) | Ref: Hal. 107', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-15', department: 'Brand and Communication', name: 'WM Performance Community Activations (Runcovery, Hybrid, Racket)', category: 'Marketing', executionType: 'Recurring', frequency: 'Mingguan', customInterval: 1, objective: 'Menggerakkan komunitas olahraga rutin (Runcovery bulanan, Racket Society mingguan, Hybrid Series) untuk memosisikan WM sebagai pusat pemulihan atlet.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mingguan & Bulanan (Q1 2027) | Ref: Hal. 54–57', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-16', department: 'Brand and Communication', name: 'Windy Mayang Personal & Employer Branding', category: 'Kampanye & Promosi', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memposisikan Windy Mayang sebagai pakar fisioterapi dan wajah employer brand melalui 30 konten/bulan serta partisipasi seminar, podcast, dan roadshow.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Bulanan (30 konten/bln) | Ref: Hal. 59–63', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-17', department: 'Brand and Communication', name: 'KOL Retain Strategy, Skuad \'WM Performers\' & Kampanye Tematik', category: 'Kampanye & Promosi', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun retensi KOL terstruktur dengan benefit terukur serta menerjunkan tim WM Performers di ajang lari, HYROX, dan padel.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Bulanan & Event 2027 | Ref: Hal. 65–72', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-18', department: 'Brand and Communication', name: 'WM Networking & Gala Dinner', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengadakan jamuan relasi eksklusif bersama KOL retain, penggerak komunitas, dan pimpinan untuk memperkuat advokasi dan loyalitas brand.', indicator: '-', startDate: '2027-01-01', endDate: '2027-03-31', timelineNote: 'Q1 2027 & Momen Kunci | Ref: Hal. 73', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-19', department: 'Brand and Communication', name: 'In-Store Staff & Clinic Rebranding (Seragam, POP, Spot Foto)', category: 'Brand', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengaplikasikan identitas visual baru pada seragam, ID card, paper cup, rak merchandise, dan stiker spot foto bed di seluruh cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 75–80, 85', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-20', department: 'Brand and Communication', name: 'At-Home Recovery Kits & Retail Merchandise', category: 'Brand', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Meluncurkan lini produk retail pemulihan di rumah (resistance band, kinesiology tape, pain relief gel, aksesori latihan) sebagai sumber pendapatan baru.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 81–84', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-21', department: 'Brand and Communication', name: 'Umrah Physical Readiness Campaign (Staging Arab Saudi)', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Bermitra dengan travel umrah melalui health talk manasik dan cek kesiapan fisik jamaah sebagai tahap awal pengenalan brand menjelang ekspansi ke Arab Saudi.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 5, 93', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-22', department: 'Brand and Communication', name: 'Video References & Instagram Clippers', category: 'Kampanye & Promosi', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memproduksi video promosi layanan berskala besar serta video pendek klinis yang bersih untuk menegaskan citra medical-adjacent WM Center.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 94–95', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-23', department: 'Brand and Communication', name: 'Sport Experiential Marketing & Sports Activation', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menghadirkan branding VIP court, running analysis booth, dan aktivasi pemulihan di fasilitas basket, panjat tebing, serta event olahraga.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 96–97', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-24', department: 'Brand and Communication', name: 'Jakarta International Marathon (JAKIM) & HUT ke-500 Jakarta', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memaksimalkan sponsorship di JAKIM & HUT Jakarta lewat booth, jersey, liputan KOL/PR, serta OOH TransJakarta/MRT untuk akuisisi leads.', indicator: '-', startDate: '2027-01-01', endDate: '2027-03-31', timelineNote: 'Q1 – Post-Event 2027 | Ref: Hal. 25, 98', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-25', department: 'Brand and Communication', name: 'Out-of-Home (OOH) Campaigns: Billboard, MRT & Truck Ads', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun awareness massal melalui billboard, naming rights stasiun & interior kereta MRT, serta iklan truk di area lalu lintas tinggi (target awal: Sunter).', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 98–101', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-26', department: 'Brand and Communication', name: 'WMC Kafe Keliling (\'We Made Coffee / We Move Closer\' Truck)', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengoperasikan truk minuman bertema atletik di acara Car Free Day, wellness, dan event lari untuk memperluas aktivasi brand secara langsung.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 103–104', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-27', department: 'Brand and Communication', name: 'Artist Collaboration (\'Human Lab\' Mall Exhibition)', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menggelar pameran konsep \'Human Lab\' berskala besar di pusat perbelanjaan bersama seniman terkemuka.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 111', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-28', department: 'Brand and Communication', name: 'Co-Branding WM Center x On', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Meluncurkan kapsul apparel edisi terbatas bersama On yang dibundel dengan Recovery Access pass untuk mengangkat positioning gaya hidup premium.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 112–113', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-29', department: 'Brand and Communication', name: 'Co-Branding WM Center x Grab (\'WM Mobility\')', category: 'Marketing', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyediakan armada Grab ramah kursi roda dengan pengemudi terlatih WM serta fitur \'WM Mobility\' di aplikasi untuk memudahkan akses lansia dan penyandang disabilitas.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 114', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-30', department: 'Brand and Communication', name: 'Cross-Industries Co-Branding (E-sports, Performing Arts, Equestrian)', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menjajaki kemitraan lintas industri di luar olahraga arus utama, meliputi e-sports, seni pertunjukan, dan berkuda.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 115', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BRD-31', department: 'Brand and Communication', name: 'Awards 2027 Submission (Marketing, Brand & Creative Awards)', category: 'Marketing', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Mengikutsertakan pencapaian dan kampanye WM Center ke berbagai ajang penghargaan industri nasional/kreatif sepanjang 2027 untuk memperkuat reputasi.', indicator: '-', startDate: '2027-02-01', endDate: '2027-12-31', timelineNote: 'Feb – Q4 2027 | Ref: Hal. 116', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-01', department: 'Business Development', name: 'Clinic Equipment Brand Ownership (Branding Alat Gym OEM)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan dan mengimpor alat gym berlogo WM Centre melalui produsen OEM luar negeri untuk menghadirkan pengalaman merek yang seragam di klinik.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Est. 6 Bulan | Ref: Hal. 3', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-02', department: 'Business Development', name: 'Physical Product: Analgesic Gel & Pendirian PBF (CDOB)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan Analgesic Gel bermerek WM hingga izin edar BPOM serta mendirikan Pedagang Besar Farmasi (PBF) bersertifikat CDOB untuk distribusi internal dan komersial.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Est. 2,5 Tahun | Ref: Hal. 4, 82', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-03', department: 'Business Development', name: 'Physical Product: Massage Cream (BPOM)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memproduksi Massage Cream bermerek WM melalui CMO dan menyelesaikan notifikasi BPOM untuk dijual di klinik, e-commerce, retail, dan B2B.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 5', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-04', department: 'Business Development', name: 'Physical Product: Alat Kesehatan Kelas A (IDAK/CDAKB/AKL)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memproduksi alkes berlogo WM (kinesio tape, massage gun, support, insole) via OEM luar negeri serta mengurus izin distributor (IDAK/CDAKB) dan izin edar AKL Kemenkes.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 6', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-05', department: 'Business Development', name: 'International Rehabilitation Excellence (Persiapan Akreditasi CARF)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyiapkan WM Center meraih akreditasi internasional CARF dengan mengadaptasi 2025 Medical Rehabilitation Standards pada 7 pilar kesiapan mutu.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Target 2027 | Ref: Hal. 7–8', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-06', department: 'Business Development', name: 'Article – The Perspective (Mini Magazine Bulanan)', category: 'Marketing', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menerbitkan artikel ilmiah ringan dan mini magazine setiap bulan untuk membangun kredibilitas serta thought leadership WM Center.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Bulanan | Ref: Hal. 14', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-07', department: 'Business Development', name: 'WM Best Practice Codification', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengkodifikasi teknik unggulan fisioterapis WM (manual therapy, assisted movement, patient handling) menjadi standar praktik dan panduan visual.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 16', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-08', department: 'Business Development', name: 'Training Module Standardization', category: 'Training', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menstandarkan modul pelatihan internal (klinis, kondisi spesifik, SOP layanan, teknologi, trainer) agar seragam di seluruh cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 18', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-09', department: 'Business Development', name: 'Musculoskeletal Module Training & Branch-Based Learning', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun kurikulum pendidikan muskuloskeletal per regio tubuh yang terintegrasi dengan praktik langsung dan penilaian kompetensi di cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 19–21', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-10', department: 'Business Development', name: 'Clinical Practice Guidelines (CPG)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyusun pedoman rehabilitasi berbasis bukti untuk kondisi utama (ACL, hamstring, ankle sprain, meniscus, dll.) agar progresi terapi konsisten.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 22', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-11', department: 'Business Development', name: 'Leadership Assessment & Development (Simulation Lab & Mission)', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun pipeline pemimpin klinis dan operasional melalui asesmen objektif, simulation lab, leadership mission, dan acting leader experience.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mission 4–8 Minggu | Ref: Hal. 23, 48', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-12', department: 'Business Development', name: 'Safety Training 2027 (External-Led & In-House)', category: 'Training', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun kompetensi keselamatan pasien, respons darurat, PPI, dan manajemen risiko sesuai standar Kemenkes dan kesiapan CARF.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: '2027 | Ref: Hal. 24, 47', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-13', department: 'Business Development', name: 'Internal Knowledge Standardization (WM Center Portal)', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengelola kursus SOP, kebijakan, dan pengetahuan produk berbasis peran dilengkapi kuis serta laporan progres karyawan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 25', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-14', department: 'Business Development', name: 'Product Ecosystem Governance, The Hub & AI \'ASK WM\'', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun tata kelola produk end-to-end (Stage-Gate, handover BD ke Ops, Quality Dashboard, dan asisten AI \'ASK WM\') agar cabang mandiri menjalankan produk.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Siklus Rilis 8–12 Minggu | Ref: Hal. 26–28', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-15', department: 'Business Development', name: 'Insurance Market Entry & Partnership (Asuransi, TPA, Bank)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membuka kemitraan strategis dengan asuransi, TPA (mis. AdMedika), broker, dan perbankan (termasuk rekrutmen tenaga ahli asuransi) untuk kanal pasien B2B.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 29–30', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-16', department: 'Business Development', name: 'WM Signature (Private, Doctor-Led Movement & Recovery)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan lini klinik premium privat yang dipimpin dokter (Signature Suite, Movement Studio, Women\'s Strength/Maternity/Pelvic Health) dengan standar klinisi senior.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 32–35', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-17', department: 'Business Development', name: 'Official Physiotherapy & Recovery Partner – BYON Combat', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menjadi mitra resmi fisioterapi pada ajang BYON Combat melalui sponsorship dan pendampingan pemulihan petarung untuk eksposur merek.', indicator: '-', startDate: '2026-12-12', endDate: '2027-12-31', timelineNote: '2027 (Event 12.12.2026) | Ref: Hal. 37', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-18', department: 'Business Development', name: 'WM Family Relay Championship (BD Concept)', category: 'Project', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menyelenggarakan kompetisi lari estafet orang tua dan anak secara berulang yang terintegrasi dengan edukasi gerak dan WM Kids Corner Experience.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Recurring | Ref: Hal. 38', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-19', department: 'Business Development', name: 'WM Living Catalogue 1.0 (Across the Clinic)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengubah area tunggu klinik menjadi interaktif dan edukatif dengan tampilan iPad (Explore & Showcase Mode) sebagai alat bantu penjualan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 39–40', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-20', department: 'Business Development', name: 'AI-Powered Clinical Scribe & Automated Recovery Roadmap', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun AI lokal untuk mentranskrip konsultasi, mengisi RME otomatis (target efisiensi ≥50%), dan menyusun draf recovery roadmap dengan validasi terapis.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 41', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-21', department: 'Business Development', name: 'WM Clinical AI, Patient Privacy & Data Governance', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menyusun tata kelola keamanan data dan AI berbasis private cloud Indonesia agar patuh terhadap UU PDP, UU Kesehatan, Permenkes RME, dan standar CARF.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Review Tahunan | Ref: Hal. 42, 80', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-22', department: 'Business Development', name: 'AI-Powered Postural Screening & Movement Analysis', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan asesmen postur dan gerak dinamis berbasis kamera iPad yang terintegrasi dengan analisis biomekanik dan laporan klinis digital.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 43', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-23', department: 'Business Development', name: 'Interactive Movement Therapy & Rehabilitation Gamification', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengubah latihan rehabilitasi menjadi permainan gerak interaktif dalam 3 fase (TV pilot, pose estimation kamera, dan sensor IMU) untuk meningkatkan partisipasi pasien.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 44', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-24', department: 'Business Development', name: 'Race Running Assessment (Ochy x WM Centre)', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengintegrasikan AI Running Assessment Ochy dengan LED billboard otomatis pada event lari sebagai aktivasi interaktif peserta.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 45', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-25', department: 'Business Development', name: 'Diagnosa Clustering & Clinical Intelligence Dashboard', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengklasifikasikan data diagnosis RME secara bertingkat pada dashboard analitik klinis untuk memetakan tren kasus dan pengembangan layanan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 51', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-26', department: 'Business Development', name: 'WM Family Festival', category: 'Project', executionType: 'Recurring', frequency: 'Tahunan', customInterval: 12, objective: 'Menyelenggarakan festival tahunan keluarga dan komunitas yang menggabungkan lari keluarga, turnamen futsal, serta edukasi gaya hidup sehat.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Tahunan | Ref: Hal. 53', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-27', department: 'Business Development', name: 'Flagging System (Evaluasi Kasus & Retensi Pasien)', category: 'Pengembangan Sistem / IT', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mendeteksi kelompok diagnosis dengan retensi rendah atau hasil terapi tidak konsisten sebagai dasar pelatihan dan perbaikan evaluasi klinis.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 54', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-28', department: 'Business Development', name: 'Digital Product Catalogue Revamp', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memperbarui katalog digital menjadi alat penjualan interaktif ramah pasien dilengkapi video visual dan panduan komunikasi standar FO.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 62', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-29', department: 'Business Development', name: 'Hyrox Ecosystem Partnership', category: 'Project', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menjangkau komunitas dan pelatih HYROX secara berkala lewat aktivitas Move Check dan Try & Learn untuk akuisisi pasien baru.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 66', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-30', department: 'Business Development', name: 'WM Performance Gym', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun lini bisnis performance gym berbasis bukti yang memadukan strength training, personal training, dan fisioterapi sebagai sumber pendapatan baru.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 68, 70', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-31', department: 'Business Development', name: 'WM Senior Next Move Plan (WM Senior Connect)', category: 'Project', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menghubungkan komunitas lansia dan keluarga dengan layanan fisioterapi WM melalui rencana gerak personal dan pendampingan pemulihan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 69', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-32', department: 'Business Development', name: 'Women\'s Health Physiotherapy (Pelvic Health & Mama Move)', category: 'Project', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan layanan spesialisasi kesehatan perempuan (Pelvic Health dan Mama Move) berupa paket terapi, kelas kelompok, workshop, dan kemitraan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 73', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-33', department: 'Business Development', name: 'Community Engagement & Activation (Tap in Community)', category: 'Project', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun sistem kemitraan komunitas yang terukur bersama Community Leaders dan mitra venue untuk mendorong konversi kunjungan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 75', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-34', department: 'Business Development', name: 'Podcast Tap In / Podcast Tap In Partners', category: 'Campaign & Event', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan program podcast kolaboratif bersama mitra dalam rangka pengembangan bisnis dan penguatan reputasi merek.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 71, 76', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-35', department: 'Business Development', name: 'Clinical Reasoning Training', category: 'Training', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menerapkan pelatihan dan pengujian keputusan klinis berbasis kasus agar setiap fisioterapis mampu mempertanggungjawabkan alasan terapi yang dipilih.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 78', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'BD-36', department: 'Business Development', name: 'Clinical Competency Assessment', category: 'Training', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Mengukur kompetensi klinis fisioterapis secara berkala pada 6 area inti (Assessment, Treatment, Exercise, Patient Safety, Education, Documentation).', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 84', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-01', department: 'HR', name: 'Strategic Workforce Planning', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Meramalkan kebutuhan SDM berbasis data permintaan pasien, utilisasi slot, rencana ekspansi cabang, dan tren turnover.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 11', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-02', department: 'HR', name: 'Recruitment SLA 2.0 (Pemisahan BAU & Ekspansi)', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memisahkan SLA rekrutmen rutin (BAU) dan ekspansi (lead time 90 hari sebelum opening) agar akuntabilitas pemenuhan kandidat lebih realistis.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'SLA Opening 90 Hari | Ref: Hal. 12–13', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-03', department: 'HR', name: 'WM Mass Recruitment System & Candidate Pools', category: 'Pengembangan SDM', executionType: 'Recurring', frequency: 'Mingguan', customInterval: 1, objective: 'Mengganti rekrutmen sekali jalan menjadi perekrutan batch kecil mingguan serta menyiapkan candidate pool siap rekrut untuk posisi kritikal.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Mingguan (Weekly Batch) | Ref: Hal. 14–15', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-04', department: 'HR', name: 'Structured Selection & Integrated Candidate Evaluation', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mendigitalkan penilaian wawancara menjadi keputusan terstruktur dan terlacak dalam satu sistem terintegrasi (menggantikan catatan WA).', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 18', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-05', department: 'HR', name: 'Talent Sourcing Channel Expansion', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memperluas dan meningkatkan kualitas kanal pencarian kandidat untuk menjangkau talenta yang paling sesuai dengan kebutuhan klinik.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 19', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-06', department: 'HR', name: 'WM Frontline Talent Acceleration Program (Trainee)', category: 'Pengembangan SDM', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menarik lulusan baru potensial ke peran layanan garda depan melalui program trainee berbasis kohort dengan jalur karier yang jelas.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Per Kohort/Batch | Ref: Hal. 20', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-07', department: 'HR', name: 'WM Career Page as Central Talent Hub', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun halaman karier resmi terpusat yang menyatukan informasi lowongan, pembaruan rekrutmen, dan aplikasi lamaran.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 21', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-08', department: 'HR', name: 'WM Physio Campus Partnership', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menjalin kemitraan formal dengan kampus fisioterapi di setiap wilayah ekspansi guna menjaga pasokan talenta fisioterapis.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 24', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-09', department: 'HR', name: 'WM Physiotherapist Selection Revamp (Pre-Screening Video)', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menerapkan pre-screening studi kasus video daring agar tahap wawancara user lebih berfokus pada kompetensi klinis nyata.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 25', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-10', department: 'HR', name: 'WM Physio Community Building & \'Play & Treat\'', category: 'Kesejahteraan Karyawan', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun komunitas fisioterapis untuk belajar bersama dan menyelenggarakan 4 aktivitas olahraga \'Play & Treat\'.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 26–27', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-11', department: 'HR', name: 'WM Employee Value Proposition (EVP) 2.0', category: 'Kesejahteraan Karyawan', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyegarkan dan mendiferensiasikan janji pemberi kerja (EVP) yang mencerminkan pengalaman karyawan nyata di WM Center.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 85', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-12', department: 'HR', name: 'Role Clarity Kit (Jobdesc, Daily Task & Handover)', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyediakan dokumen kejelasan peran (deskripsi kerja, daftar tugas harian, dan panduan serah terima) untuk setiap posisi saat onboarding.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 30', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-13', department: 'HR', name: '30-60-90 Onboarding Milestone Check', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengevaluasi kesiapan, keselarasan, dan dampak awal setiap karyawan baru secara terstruktur pada hari ke-30, 60, dan 90.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Hari ke-30, 60, 90 | Ref: Hal. 31–32', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-14', department: 'HR', name: 'Clinical Competency Framework & Training 2.0', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menggeser orientasi pelatihan klinis dari sekadar kehadiran menjadi kesiapan peran (role readiness) demi konsistensi mutu.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 36', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-15', department: 'HR', name: 'Service and GRO Competency', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Meningkatkan kapabilitas frontliner dan GRO dari standar layanan dasar menuju Clinical Guest Experience.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 37', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-16', department: 'HR', name: 'WM Language and Communication Academy', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Meningkatkan kemampuan bahasa dan komunikasi karyawan guna membangun interaksi yang lebih kuat dengan pasien dan mitra.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 38', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-17', department: 'HR', name: 'We Fix It 2.0 (Tindak Lanjut Audit Mutu)', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengubah setiap temuan audit menjadi rencana perbaikan operasional nyata untuk menjaga konsistensi kualitas cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 39', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-18', department: 'HR', name: 'Daily Drill 2.0', category: 'Training', executionType: 'Recurring', frequency: 'Harian', customInterval: 1, objective: 'Menjadikan latihan dan pembelajaran singkat sebagai kebiasaan rutin harian di setiap cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Harian (Daily) | Ref: Hal. 40', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-19', department: 'HR', name: 'WM Learning Hub (Platform Belajar Mandiri)', category: 'Training', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyediakan platform pembelajaran digital di luar kelas agar akses pengembangan kompetensi lebih fleksibel.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 42', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-20', department: 'HR', name: 'Internal Trainer, Clinical Educators & Learning Champion', category: 'Training', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memperluas jaringan pengajar internal melalui pemberdayaan trainer, edukator klinis, dan learning champion di cabang.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 43', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-21', department: 'HR', name: 'Sharing Session 2.0', category: 'Training', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menumbuhkan budaya berbagi pengetahuan dan pembelajaran kolaboratif antar-karyawan secara berkala.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 44', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-22', department: 'HR', name: 'Career Ladder & Succession Planning', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menetapkan jalur karier dan rencana suksesi yang transparan untuk mendukung pertumbuhan jangka panjang karyawan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 46', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-23', department: 'HR', name: 'TNA & Individual Development Plan (IDP) 2.0', category: 'Pengembangan SDM', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Mengarahkan pengembangan kompetensi karyawan secara terstruktur melalui analisis kebutuhan pelatihan dan rencana pengembangan individu.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 47', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-24', department: 'HR', name: 'WE Mobile (Mobilitas & Rotasi Lintas Fungsi)', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mengembangkan kapabilitas karyawan melalui peluang penugasan dan rotasi lintas fungsi.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 48', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-25', department: 'HR', name: 'Leadership Development Academy', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Membekali talenta potensial saat ini dengan kurikulum kepemimpinan untuk menjadi pemimpin masa depan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 49', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-26', department: 'HR', name: 'Leadership Connect', category: 'Pengembangan SDM', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Menyelenggarakan forum berbagi pengalaman dan mentoring antar-pemimpin untuk menumbuhkan kader pemimpin baru.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 50', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-27', department: 'HR', name: '360° Leadership Feedback', category: 'Pengembangan SDM', executionType: 'Recurring', frequency: 'Bulanan', customInterval: 1, objective: 'Mengevaluasi pemimpin melalui umpan balik 360 derajat sebagai dasar rencana pengembangan kepemimpinan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 51', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-28', department: 'HR', name: 'WE Care 2.0 & WE Grow 2.0 (Engagement & Retensi)', category: 'Kesejahteraan Karyawan', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menerjemahkan aspirasi karyawan menjadi aksi retensi nyata serta mendampingi pertumbuhan karyawan di setiap fase kerja.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 53–54', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-29', department: 'HR', name: 'Sign On Bonus (Retensi Talenta Klinis)', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Mempertahankan talenta klinis berkinerja tinggi melalui skema komitmen jangka panjang dan penghargaan finansial.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 55', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-30', department: 'HR', name: 'HRIS / Talenta Optimization', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengoptimalkan HRIS/Talenta sebagai satu basis data kepegawaian terpusat yang akurat dan mudah diakses.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 61', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-31', department: 'HR', name: 'People Alert System', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Membangun sistem peringatan dini untuk memberikan visibilitas proaktif terhadap isu-isu kritikal karyawan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 62', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-32', department: 'HR', name: 'WMPeeps Guide 2.0 & Onboarding AI Chatbot', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memperbarui buku panduan karyawan serta mengintegrasikan AI chatbot pada proses onboarding agar informasi HR mudah diakses.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 63', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-33', department: 'HR', name: 'HR Policy and SOP Refresh', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Memperbarui kebijakan dan SOP HR secara terstruktur guna membangun budaya kerja yang adil dan konsisten.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 64', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-34', department: 'HR', name: 'AI for HR (Operasional & Kepatuhan Berbantuan AI)', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengimplementasikan asisten AI untuk mempercepat operasional administrasi dan kepatuhan HR.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 65', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-35', department: 'HR', name: 'KPI Scorecard Cascade 2.0', category: 'Pengembangan SDM', executionType: 'Recurring', frequency: 'Tahunan', customInterval: 12, objective: 'Menyempurnakan penurunan KPI dari tingkat organisasi hingga individu agar selaras dengan target bisnis 2027.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Tahunan | Ref: Hal. 70', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-36', department: 'HR', name: 'Clinical Productivity Metrics', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menetapkan pengukuran produktivitas klinis yang seragam dan akuntabel berbasis data operasional.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 71', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-37', department: 'HR', name: 'Workforce Capacity & Workdesign', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Merancang ulang beban kerja dan kapasitas tenaga kerja agar cakupan layanan cabang seimbang dan andal.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 72', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-38', department: 'HR', name: 'Job Architecture & Salary Grading', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Menyusun struktur jabatan dan tingkatan gaji (salary grading) yang adil dan konsisten untuk setiap peran dan level.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 73', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-39', department: 'HR', name: 'WEServe – Clear HR SLA for Service', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menetapkan standar waktu layanan (SLA) HR yang jelas sehingga dukungan kepada karyawan lebih terukur.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 74', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-40', department: 'HR', name: 'Credentialing & Privileging Klinis', category: 'Pengembangan SDM', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Memastikan seluruh kredensial tenaga klinis terverifikasi dan ruang lingkup praktik (scope of practice) terdefinisi jelas.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 75', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-41', department: 'HR', name: 'HR Audit & CARF-Readiness', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Melakukan audit kepatuhan HR dan kelengkapan kredensial klinis sebagai syarat kesiapan akreditasi internasional CARF.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 76', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-42', department: 'HR', name: 'Outcome-Linked Incentive', category: 'Pengembangan SDM', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Merancang skema insentif yang terhubung langsung dengan hasil kinerja klinis dan kepuasan pengalaman pasien.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 77', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-43', department: 'HR', name: 'Turnover Live Dashboard', category: 'Pengembangan Sistem / IT', executionType: 'One-off', frequency: 'Bulanan', customInterval: 1, objective: 'Mengubah data exit interview menjadi dashboard real-time untuk memantau dan menekan angka turnover karyawan.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 80', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
  { code: 'HR-44', department: 'HR', name: 'Employer Branding & Culture Pillars (WM Way, Listen, Action)', category: 'Kesejahteraan Karyawan', executionType: 'Continuous', frequency: 'Bulanan', customInterval: 1, objective: 'Menghidupkan budaya \'The WM Way\', mekanisme mendengar aspirasi karyawan, serta memperkuat citra WM Center sebagai employer of choice.', indicator: '-', startDate: '2027-01-01', endDate: '2027-12-31', timelineNote: 'Ref: Hal. 83–91', status: 'Draft', rabCategory: 'Operasional', picName: '', submittedDate: '', lastRevisionNote: '', lastRevisionBy: '', lastRevisionRole: '' },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ value: masterCount }] = await db.select({ value: count() }).from(masterOptions);
  if (masterCount === 0) {
    const rows: Array<{ kind: string; name: string; sortOrder: number }> = [
      ...INITIAL_DEPTS.map((name, idx) => ({ kind: 'dept', name, sortOrder: idx })),
      ...INITIAL_PROGRAM_CATS.map((name, idx) => ({ kind: 'program_cat', name, sortOrder: idx })),
      ...INITIAL_BUDGET_CATS.map((name, idx) => ({ kind: 'budget_cat', name, sortOrder: idx })),
      ...INITIAL_ITEM_CATS.map((name, idx) => ({ kind: 'item_cat', name, sortOrder: idx })),
    ];
    await db.insert(masterOptions).values(rows).onConflictDoNothing();
  }

  const [{ value: employeeCount }] = await db.select({ value: count() }).from(employees);
  if (employeeCount === 0) {
    await db
      .insert(employees)
      .values(
        INITIAL_EMPLOYEES.map((e) => ({
          name: e.name,
          department: e.department,
          position: e.position,
          active: true,
        })),
      )
      .onConflictDoNothing();
  }

  const [{ value: userCount }] = await db.select({ value: count() }).from(users);
  if (userCount === 0) {
    await db
      .insert(users)
      .values([
        // Superadmin
        {
          email: 'agungndbusiness@gmail.com',
          displayName: 'Agung (Superadmin)',
          role: 'Superadmin',
          department: null,
          isAdmin: true,
          active: true,
        },
        // BoD
        {
          email: 'muhammad@wmcenter.id',
          displayName: 'Muhammad (BoD)',
          role: 'BOD',
          department: null,
          isAdmin: false,
          active: true,
        },
        {
          email: 'naufal@wmcenter.id',
          displayName: 'Naufal (BoD)',
          role: 'BOD',
          department: null,
          isAdmin: false,
          active: true,
        },
        // Finance
        {
          email: 'finance@wmcenter.id',
          displayName: 'Finance WM Center',
          role: 'Finance',
          department: null,
          isAdmin: false,
          active: true,
        },
        {
          email: 'akbar@wmcenter.id',
          displayName: 'Akbar (Finance & Data)',
          role: 'Finance',
          department: null,
          isAdmin: false,
          active: true,
        },
        // Business Development
        {
          email: 'businessdevelopment@wmcenter.id',
          displayName: 'Business Development',
          role: 'Divisi',
          department: 'Business Development',
          isAdmin: false,
          active: true,
        },
        // Tim Creative Brand & Marketing
        {
          email: 'nanakuinra@gmail.com',
          displayName: 'Nana (Creative)',
          role: 'Divisi',
          department: 'Creative',
          isAdmin: false,
          active: true,
        },
        {
          email: 'creative@wmcenter.id',
          displayName: 'Brand & Communication',
          role: 'Divisi',
          department: 'Brand and Communication',
          isAdmin: false,
          active: true,
        },
        // Tim Data Analyst
        {
          email: 'dataanalystwmcenter@gmail.com',
          displayName: 'Data Analyst WM Center',
          role: 'Divisi',
          department: 'Finance & Data Analyst',
          isAdmin: false,
          active: true,
        },
        // Tim Fisioterapi Head Office
        {
          email: 'physio@wmcenter.id',
          displayName: 'Fisioterapi Head Office',
          role: 'Divisi',
          department: 'Physiotherapist',
          isAdmin: false,
          active: true,
        },
        // Tim HRGA & Legal
        {
          email: 'mia@wmcenter.id',
          displayName: 'Mia (HR-GA / Purchasing)',
          role: 'Divisi',
          department: 'HR-GA / Purchasing',
          isAdmin: false,
          active: true,
        },
        {
          email: 'hr@wmcenter.id',
          displayName: 'HR WM Center',
          role: 'Divisi',
          department: 'HR',
          isAdmin: false,
          active: true,
        },
        {
          email: 'legal@wmcenter.id',
          displayName: 'Legal & Compliance',
          role: 'Divisi',
          department: 'Legal and Compliance',
          isAdmin: false,
          active: true,
        },
        // Tim Operational
        {
          email: 'bella.indaini@gmail.com',
          displayName: 'Bella Indaini (Expansion)',
          role: 'Divisi',
          department: 'Project Expansion',
          isAdmin: false,
          active: true,
        },
        {
          email: 'operations@wmcenter.id',
          displayName: 'Operations WM Center',
          role: 'Divisi',
          department: 'Operation',
          isAdmin: false,
          active: true,
        },
        {
          email: 'hello@wmcenter.id',
          displayName: 'Customer Care & Operations',
          role: 'Divisi',
          department: 'Operation',
          isAdmin: false,
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: programCount }] = await db.select({ value: count() }).from(programs);
  if (programCount === 0) {
    for (const p of SEED_PROGRAMS) {
      const creatorEmail = resolveCreatorEmail(p.code, p.department);
      const [inserted] = await db
        .insert(programs)
        .values({
          code: p.code,
          department: p.department,
          name: p.name,
          category: p.category,
          executionType: p.executionType,
          frequency: p.frequency,
          customInterval: p.customInterval,
          objective: p.objective,
          indicator: p.indicator,
          startDate: p.startDate,
          endDate: p.endDate,
          timelineNote: p.timelineNote,
          status: p.status,
          rabCategory: p.rabCategory,
          picName: p.picName,
          submittedDate: p.submittedDate,
          lastRevisionNote: p.lastRevisionNote,
          lastRevisionBy: p.lastRevisionBy,
          lastRevisionRole: p.lastRevisionRole,
          createdByEmail: creatorEmail,
        })
        .returning();

      const items = p.items ?? [];
      const logs = p.logs ?? [];

      if (inserted && items.length > 0) {
        await db.insert(rabItems).values(
          items.map((item, idx) => ({
            programId: inserted.id,
            name: item.name,
            category: item.category,
            allocation: item.allocation,
            month: item.month,
            qty: item.qty,
            unit: item.unit,
            unitPrice: item.unitPrice,
            note: item.note,
            sortOrder: idx,
          })),
        );
      }

      if (inserted && logs.length > 0) {
        await db.insert(programLogs).values(
          logs.map((l) => ({
            programId: inserted.id,
            actorEmail: l.actorEmail,
            actorName: l.actorName,
            actorRole: l.actorRole,
            action: l.action,
            note: l.note,
          })),
        );
      }

      if (inserted && p.status === 'Finance_Review') {
        await db.insert(notifications).values({
          targetRole: 'Finance',
          targetDepartment: null,
          programId: inserted.id,
          programCode: inserted.code,
          title: `Permintaan Revisi BOD · ${inserted.name}`,
          message: p.lastRevisionNote,
          kind: 'finance_review',
        });
      } else if (inserted && p.status === 'Revision') {
        await db.insert(notifications).values({
          targetRole: 'Divisi',
          targetDepartment: inserted.department,
          programId: inserted.id,
          programCode: inserted.code,
          title: `Revisi Diminta BOD · ${inserted.name}`,
          message: p.lastRevisionNote,
          kind: 'revision',
        });
      } else if (inserted && p.status === 'Finance_Revised') {
        await db.insert(notifications).values({
          targetRole: 'BOD',
          targetDepartment: null,
          programId: inserted.id,
          programCode: inserted.code,
          title: `Hasil Revisi Finance · ${inserted.name}`,
          message: p.lastRevisionNote,
          kind: 'finance_revised',
        });
      }
    }
  }
}