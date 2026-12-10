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
  'HR-PD',
  'HR-EB',
  'HR-TA',
  'HR-GA / Purchasing',
  'HR-OPS',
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
  { name: 'Rina Wijaya', department: 'HR-PD', position: 'Head of People Development' },
  { name: 'Nadia Putri', department: 'HR-PD', position: 'Learning & Development Specialist' },
  { name: 'Dewi Kusuma', department: 'HR-EB', position: 'Employer Branding Lead' },
  { name: 'Lestari Wulandari', department: 'HR-EB', position: 'Employee Engagement Officer' },
  { name: 'Siti Rahmawati', department: 'HR-TA', position: 'Talent Acquisition Lead' },
  { name: 'Fajar Nugroho', department: 'HR-TA', position: 'Senior Recruiter' },
  { name: 'Teguh Wibowo', department: 'HR-GA / Purchasing', position: 'GA & Purchasing Manager' },
  { name: 'Dimas Saputra', department: 'HR-GA / Purchasing', position: 'Procurement Officer' },
  { name: 'Eka Putri Rahayu', department: 'HR-OPS', position: 'HR Operations Supervisor' },
  { name: 'Maya Sari', department: 'HR-OPS', position: 'People Operations Specialist' },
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

const SEED_PROGRAMS = [
  {
    code: 'PRG-2027-001',
    department: 'HR-PD',
    name: 'Employee Development Program',
    category: 'Pengembangan SDM',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Meningkatkan kompetensi klinis dan manajerial karyawan lintas cabang.',
    indicator: '90% peserta lulus asesmen akhir pelatihan dengan skor minimal 80.',
    startDate: '2027-01-01',
    endDate: '2027-03-31',
    timelineNote: 'Q1 2027 · Batch 1',
    status: 'Submitted',
    rabCategory: 'Training',
    picName: 'PIC HR-PD',
    submittedDate: '2026-12-08',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Honor Trainer Eksternal',
        category: 'Training',
        allocation: 'Sekali saja',
        month: '2027-02',
        qty: 2,
        unit: 'sesi',
        unitPrice: 3000000,
        note: 'Fasilitator bersertifikasi nasional',
      },
      {
        name: 'Training Kit & Modul Peserta',
        category: 'Training',
        allocation: 'Sekali saja',
        month: '2027-02',
        qty: 30,
        unit: 'pcs',
        unitPrice: 100000,
        note: '',
      },
    ],
    logs: [
      {
        actorEmail: 'pic.hrpd@wmcenter.id',
        actorName: 'PIC HR-PD',
        actorRole: 'Divisi (HR-PD)',
        action: 'Pengajuan program & RAB dikirim ke BOD',
        note: 'Siap direview untuk pelaksanaan Q1 2027.',
      },
    ],
  },
  {
    code: 'PRG-2027-002',
    department: 'HR-PD',
    name: 'Internal Knowledge Sharing',
    category: 'Pengembangan SDM',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Meningkatkan kolaborasi dan pertukaran praktik terbaik antar unit kerja.',
    indicator: 'Skor survei kolaborasi tim meningkat minimal 15% di akhir Q2.',
    startDate: '2027-04-01',
    endDate: '2027-06-30',
    timelineNote: 'Rencana awal Q2',
    status: 'Draft',
    rabCategory: 'Operasional',
    picName: 'PIC HR-PD',
    submittedDate: '',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Konsumsi Sesi Sharing',
        category: 'Konsumsi',
        allocation: 'Sekali saja',
        month: '2027-04',
        qty: 40,
        unit: 'pax',
        unitPrice: 75000,
        note: 'Draft awal kebutuhan',
      },
    ],
    logs: [
      {
        actorEmail: 'pic.hrpd@wmcenter.id',
        actorName: 'PIC HR-PD',
        actorRole: 'Divisi (HR-PD)',
        action: 'Draft pengajuan disimpan',
        note: '',
      },
    ],
  },
  {
    code: 'PRG-2027-003',
    department: 'Operation',
    name: 'Service Quality Improvement',
    category: 'Operasional',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Standardisasi prosedur layanan pasien dan audit mutu seluruh klinik.',
    indicator: 'SOP baru diterapkan di seluruh klinik dengan tingkat kepatuhan > 95%.',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    timelineNote: 'Implementasi bertahap sepanjang tahun',
    status: 'Finance_Review',
    rabCategory: 'Operasional',
    picName: 'PIC Operation',
    submittedDate: '2026-12-07',
    lastRevisionNote:
      'Mohon Finance verifikasi kembali tarif workshop SOP per sesi agar sesuai standar vendor 2027.',
    lastRevisionBy: 'Board of Directors',
    lastRevisionRole: 'BOD',
    items: [
      {
        name: 'Workshop Standardisasi SOP Klinik',
        category: 'Operasional',
        allocation: 'Sekali saja',
        month: '2027-03',
        qty: 4,
        unit: 'sesi',
        unitPrice: 2500000,
        note: 'Termasuk modul cetak seluruh cabang',
      },
      {
        name: 'Audit Mutu Eksternal',
        category: 'Jasa Profesional',
        allocation: 'Sekali saja',
        month: '2027-09',
        qty: 1,
        unit: 'paket',
        unitPrice: 14500000,
        note: 'Evaluasi kepatuhan tahunan',
      },
    ],
    logs: [
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'BOD meminta Finance merevisi pengajuan',
        note: 'Mohon Finance verifikasi kembali tarif workshop SOP per sesi agar sesuai standar vendor 2027.',
      },
      {
        actorEmail: 'pic.operation@wmcenter.id',
        actorName: 'PIC Operation',
        actorRole: 'Divisi (Operation)',
        action: 'Pengajuan program & RAB dikirim ke BOD',
        note: '',
      },
    ],
  },
  {
    code: 'PRG-2027-004',
    department: 'Creative',
    name: 'Brand Campaign 2027',
    category: 'Brand',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Memperkuat brand awareness layanan rehabilitasi dan wellness terintegrasi.',
    indicator: 'Jangkauan kampanye digital naik 30% dibanding baseline 2026.',
    startDate: '2027-02-01',
    endDate: '2027-05-31',
    timelineNote: 'Peluncuran kuartal pertama',
    status: 'Revision',
    rabCategory: 'Marketing',
    picName: 'PIC Creative',
    submittedDate: '2026-12-06',
    lastRevisionNote:
      'Rincikan breakdown biaya produksi per video dan sertakan target konversi pasien per channel.',
    lastRevisionBy: 'Board of Directors',
    lastRevisionRole: 'BOD',
    items: [
      {
        name: 'Produksi Video Kampanye Utama',
        category: 'Marketing',
        allocation: 'Sekali saja',
        month: '2027-02',
        qty: 3,
        unit: 'video',
        unitPrice: 5000000,
        note: '',
      },
    ],
    logs: [
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'BOD meminta revisi langsung ke Divisi',
        note: 'Rincikan breakdown biaya produksi per video dan sertakan target konversi pasien per channel.',
      },
    ],
  },
  {
    code: 'PRG-2027-005',
    department: 'HR-EB',
    name: 'Program Kesejahteraan Tim',
    category: 'Kesejahteraan Karyawan',
    executionType: 'Recurring',
    frequency: 'Kuartalan',
    customInterval: 3,
    objective: 'Menjaga retensi dan kesehatan mental seluruh tim operasional dan klinis.',
    indicator: 'Tingkat partisipasi kegiatan kesejahteraan minimal 85% setiap kuartal.',
    startDate: '2027-01-01',
    endDate: '2027-10-31',
    timelineNote: 'Setiap awal kuartal',
    status: 'Approved',
    rabCategory: 'Operasional',
    picName: 'PIC HR-EB',
    submittedDate: '2026-12-04',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Konsumsi & Wellness Activity',
        category: 'Konsumsi',
        allocation: 'Setiap pelaksanaan',
        month: '2027-01',
        qty: 1,
        unit: 'paket',
        unitPrice: 7200000,
        note: 'Alokasi 4 kuartal',
      },
    ],
    logs: [
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'Disetujui oleh BOD',
        note: 'Program dan anggaran disetujui penuh.',
      },
    ],
  },
  {
    code: 'PRG-2027-006',
    department: 'Operation',
    name: 'Peningkatan Fasilitas Rehabilitasi',
    category: 'Pengadaan Barang & Aset',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Pembaruan alat fisioterapi modern untuk meningkatkan kapasitas layanan pasien.',
    indicator: 'Kapasitas sesi terapi meningkat 25% dengan waktu tunggu di bawah 15 menit.',
    startDate: '2027-04-01',
    endDate: '2027-04-30',
    timelineNote: 'Pengadaan awal Q2',
    status: 'Finance_Revised',
    rabCategory: 'Project',
    picName: 'PIC Operation',
    submittedDate: '2026-12-05',
    lastRevisionNote:
      'RAB telah direvisi Finance sesuai penawaran vendor terbaik (hemat Rp 4.500.000). Siap diputuskan BOD.',
    lastRevisionBy: 'Finance Reviewer',
    lastRevisionRole: 'Finance',
    items: [
      {
        name: 'Peralatan Rehabilitasi Medis',
        category: 'Peralatan',
        allocation: 'Sekali saja',
        month: '2027-04',
        qty: 1,
        unit: 'paket',
        unitPrice: 62500000,
        note: 'Harga terkoreksi hasil negosiasi Finance',
      },
    ],
    logs: [
      {
        actorEmail: 'finance@wmcenter.id',
        actorName: 'Finance Reviewer',
        actorRole: 'Finance',
        action: 'Finance menyelesaikan revisi RAB & mengirim ke BOD',
        note: 'RAB telah direvisi Finance sesuai penawaran vendor terbaik (hemat Rp 4.500.000). Siap diputuskan BOD.',
      },
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'BOD meminta Finance merevisi pengajuan',
        note: 'Cek ulang komparasi harga 3 vendor untuk peralatan rehabilitasi.',
      },
    ],
  },
  {
    code: 'PRG-2027-007',
    department: 'Brand and Communication',
    name: 'Seminar Kesehatan Bersama',
    category: 'Event',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Edukasi kesehatan preventif untuk mitra korporat dan komunitas pasien.',
    indicator: 'Minimal 250 peserta hadir dan 40 prospek kemitraan korporat baru.',
    startDate: '2027-09-01',
    endDate: '2027-09-30',
    timelineNote: 'Q3 2027',
    status: 'Approved',
    rabCategory: 'Marketing',
    picName: 'PIC Brand & Comm',
    submittedDate: '2026-12-03',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Sewa Ballroom & Audio Visual',
        category: 'Sewa',
        allocation: 'Sekali saja',
        month: '2027-09',
        qty: 1,
        unit: 'paket',
        unitPrice: 24000000,
        note: '',
      },
    ],
    logs: [
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'Disetujui oleh BOD',
        note: 'Disetujui untuk pelaksanaan September 2027.',
      },
    ],
  },
  {
    code: 'PRG-2027-008',
    department: 'Project Expansion',
    name: 'Persiapan Cabang Percontohan',
    category: 'Pengadaan Barang & Aset',
    executionType: 'Recurring',
    frequency: 'Kuartalan',
    customInterval: 3,
    objective: 'Menyiapkan infrastruktur dan peralatan klinik untuk pembukaan cabang baru.',
    indicator: 'Cabang siap operasional 100% sesuai jadwal Q4 2027.',
    startDate: '2027-03-01',
    endDate: '2027-12-31',
    timelineNote: 'Pencairan bertahap per kuartal',
    status: 'Submitted',
    rabCategory: 'Project',
    picName: 'PIC Project Expansion',
    submittedDate: '2026-12-08',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Paket Fasilitas Interior & Medis',
        category: 'Peralatan',
        allocation: 'Setiap pelaksanaan',
        month: '2027-03',
        qty: 1,
        unit: 'paket',
        unitPrice: 33500000,
        note: 'Pembayaran per termin kuartalan',
      },
    ],
    logs: [
      {
        actorEmail: 'pic.expansion@wmcenter.id',
        actorName: 'PIC Project Expansion',
        actorRole: 'Divisi (Project Expansion)',
        action: 'Pengajuan program & RAB dikirim ke BOD',
        note: '',
      },
    ],
  },
  {
    code: 'PRG-2027-009',
    department: 'Finance & Data Analyst',
    name: 'Otomasi Pelaporan Bulanan',
    category: 'Pengembangan Sistem / IT',
    executionType: 'Recurring',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Mempercepat konsolidasi laporan keuangan dan KPI operasional harian.',
    indicator: 'Closing laporan bulanan selesai paling lambat H+3 setiap bulan.',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    timelineNote: 'Berjalan rutin setiap bulan',
    status: 'Approved',
    rabCategory: 'Operasional',
    picName: 'PIC Finance & Data',
    submittedDate: '2026-12-02',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Lisensi Cloud & BI Platform',
        category: 'Software',
        allocation: 'Setiap pelaksanaan',
        month: '2027-01',
        qty: 1,
        unit: 'paket',
        unitPrice: 2950000,
        note: 'Langganan bulanan korporat',
      },
    ],
    logs: [
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'Disetujui oleh BOD',
        note: 'Prioritas efisiensi operasional 2027.',
      },
    ],
  },
  {
    code: 'PRG-2027-010',
    department: 'Physiotherapist',
    name: 'Pelatihan Klinis Kuartalan',
    category: 'Training',
    executionType: 'Recurring',
    frequency: 'Kuartalan',
    customInterval: 3,
    objective: 'Pemutakhiran metode terapi muskuloskeletal bagi seluruh fisioterapis.',
    indicator: '100% fisioterapis aktif mendapatkan sertifikasi kompetensi internal.',
    startDate: '2027-02-01',
    endDate: '2027-12-31',
    timelineNote: 'Batch Feb, Mei, Agu, Nov',
    status: 'Finance_Review',
    rabCategory: 'Training',
    picName: 'PIC Physiotherapist',
    submittedDate: '2026-12-07',
    lastRevisionNote: 'Sesuaikan komponen biaya akomodasi pengajar dengan pagu perjalanan dinas 2027.',
    lastRevisionBy: 'Board of Directors',
    lastRevisionRole: 'BOD',
    items: [
      {
        name: 'Materi & Narasumber Klinis',
        category: 'Training',
        allocation: 'Setiap pelaksanaan',
        month: '2027-02',
        qty: 1,
        unit: 'paket',
        unitPrice: 5200000,
        note: '',
      },
    ],
    logs: [
      {
        actorEmail: 'bod@wmcenter.id',
        actorName: 'Board of Directors',
        actorRole: 'BOD',
        action: 'BOD meminta Finance merevisi pengajuan',
        note: 'Sesuaikan komponen biaya akomodasi pengajar dengan pagu perjalanan dinas 2027.',
      },
    ],
  },
  {
    code: 'PRG-2027-011',
    department: 'Legal and Compliance',
    name: 'Pembaruan Dokumen Kepatuhan Klinik',
    category: 'Perizinan, Legal & Kepatuhan',
    executionType: 'One-off',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Memastikan seluruh izin operasional dan kontrak layanan sesuai regulasi terbaru.',
    indicator: '100% dokumen izin diperbarui tepat waktu tanpa temuan audit.',
    startDate: '2027-11-01',
    endDate: '2027-11-30',
    timelineNote: 'Q4 2027',
    status: 'Submitted',
    rabCategory: 'Operasional',
    picName: 'PIC Legal',
    submittedDate: '2026-12-08',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Konsultasi & Legal Review',
        category: 'Jasa',
        allocation: 'Sekali saja',
        month: '2027-11',
        qty: 1,
        unit: 'paket',
        unitPrice: 17500000,
        note: '',
      },
    ],
    logs: [
      {
        actorEmail: 'pic.legal@wmcenter.id',
        actorName: 'PIC Legal',
        actorRole: 'Divisi (Legal and Compliance)',
        action: 'Pengajuan program & RAB dikirim ke BOD',
        note: '',
      },
    ],
  },
  {
    code: 'PRG-2027-012',
    department: 'Creative',
    name: 'Kampanye Edukasi Kesehatan Digital',
    category: 'Kampanye & Promosi',
    executionType: 'Continuous',
    frequency: 'Bulanan',
    customInterval: 1,
    objective: 'Publikasi konten edukatif berkelanjutan untuk kanal media sosial WM Center.',
    indicator: 'Engagement rate rata-rata 4.5% setiap bulan selama periode kampanye.',
    startDate: '2027-03-01',
    endDate: '2027-10-31',
    timelineNote: 'Berjalan rutin Mar–Okt 2027',
    status: 'Submitted',
    rabCategory: 'Marketing',
    picName: 'PIC Creative',
    submittedDate: '2026-12-08',
    lastRevisionNote: '',
    lastRevisionBy: '',
    lastRevisionRole: '',
    items: [
      {
        name: 'Produksi Konten & Media Placement',
        category: 'Marketing',
        allocation: 'Setiap pelaksanaan',
        month: '2027-03',
        qty: 1,
        unit: 'paket',
        unitPrice: 4400000,
        note: 'Alokasi bulanan',
      },
    ],
    logs: [
      {
        actorEmail: 'pic.creative@wmcenter.id',
        actorName: 'PIC Creative',
        actorRole: 'Divisi (Creative)',
        action: 'Pengajuan program & RAB dikirim ke BOD',
        note: '',
      },
    ],
  },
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
        {
          email: 'agungndbusiness@gmail.com',
          displayName: 'Agung (Superadmin)',
          role: 'Superadmin',
          department: null,
          isAdmin: true,
          active: true,
        },
        {
          email: 'finance@wmcenter.id',
          displayName: 'Finance Controller',
          role: 'Finance',
          department: null,
          isAdmin: false,
          active: true,
        },
        {
          email: 'pic.hrpd@wmcenter.id',
          displayName: 'PIC Divisi HR-PD',
          role: 'Divisi',
          department: 'HR-PD',
          isAdmin: false,
          active: true,
        },
        {
          email: 'pic.operation@wmcenter.id',
          displayName: 'PIC Divisi Operation',
          role: 'Divisi',
          department: 'Operation',
          isAdmin: false,
          active: true,
        },
        {
          email: 'pic.creative@wmcenter.id',
          displayName: 'PIC Divisi Creative',
          role: 'Divisi',
          department: 'Creative',
          isAdmin: false,
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: programCount }] = await db.select({ value: count() }).from(programs);
  if (programCount === 0) {
    for (const p of SEED_PROGRAMS) {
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
          createdByEmail: `pic.${p.department.toLowerCase().replace(/[^a-z0-9]+/g, '')}@wmcenter.id`,
        })
        .returning();

      if (inserted && p.items.length > 0) {
        await db.insert(rabItems).values(
          p.items.map((item, idx) => ({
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

      if (inserted && p.logs.length > 0) {
        await db.insert(programLogs).values(
          p.logs.map((l) => ({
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
