import 'dotenv/config';
import express, { type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import {
  employees,
  masterOptions,
  notifications,
  programLogs,
  programs,
  rabItems,
  users,
} from './db/schema.js';
import { ensureSeeded } from './db/seed.js';
import { requireAuth, type AuthRequest } from './middleware/auth.js';
import { getSupportFilesStorage } from './lib/support-files.js';
import {
  MONTHS_2027,
  periodMonths,
  shiftDateByMonths,
  type AppUser,
  type EmployeeRecord,
  type MasterDataMap,
  type ProgramRecord,
  type ProgramStatus,
  type RabItem,
  type UserRole,
} from './shared/planning.js';

const VALID_ROLES: UserRole[] = ['Divisi', 'BOD', 'Finance', 'Superadmin'];
const VALID_EXEC_TYPES = ['One-off', 'Recurring', 'Continuous'] as const;
const VALID_FREQS = ['Bulanan', 'Setiap 2 bulan', 'Kuartalan', 'Semesteran', 'Custom'] as const;
const VALID_ALLOCS = ['Sekali saja', 'Setiap pelaksanaan', 'Bulan tertentu'] as const;
const VALID_MASTER_KINDS = ['dept', 'program_cat', 'budget_cat', 'item_cat'] as const;
const MAX_SUPPORT_FILE_BYTES = 10 * 1024 * 1024;
const SUPPORT_FILE_MIME_TYPES: Record<string, string[]> = {
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  xls: ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
};
const supportFileBodyParser = express.raw({
  type: () => true,
  limit: MAX_SUPPORT_FILE_BYTES,
});

interface RegisteredRequest extends AuthRequest {
  appUser?: AppUser;
}

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`[DB Error] ${context}:`, error);
  return new Error('Terjadi gangguan saat mengakses database. Silakan coba lagi.', {
    cause: error,
  });
}

function formatWibDate(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function toAppUser(row: typeof users.$inferSelect): AppUser {
  const departments = row.departments?.length
    ? row.departments
    : row.department
      ? [row.department]
      : [];
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    role: row.role as UserRole,
    department: row.department ?? departments[0] ?? null,
    departmentId: row.departmentId,
    departments,
    departmentIds: row.departmentIds ?? [],
    isAdmin: row.isAdmin,
    active: row.active,
    createdAt: row.createdAt?.toISOString(),
  };
}

async function resolveRegisteredUser(
  uid: string,
  rawEmail: string | undefined,
  rawName: string | undefined,
): Promise<AppUser | null> {
  try {
    await ensureSeeded();
    const email = (rawEmail || '').trim().toLowerCase();
    if (!email) return null;

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length === 0) {
      return null;
    }

    const found = existing[0];
    if (!found.active) {
      return null;
    }

    const nextDisplayName =
      found.displayName || rawName?.trim() || email.split('@')[0] || 'Pengguna WM Center';

    if (found.uid !== uid) {
      const [updated] = await db
        .update(users)
        .set({
          uid,
          displayName: nextDisplayName,
          updatedAt: new Date(),
        })
        .where(eq(users.id, found.id))
        .returning();
      return toAppUser(updated || found);
    }

    return toAppUser(found);
  } catch (error) {
    throw sanitizeDbError('resolveRegisteredUser', error);
  }
}

async function loadMasters(): Promise<MasterDataMap> {
  try {
    const [rows, employeeRows] = await Promise.all([
      db
        .select()
        .from(masterOptions)
        .orderBy(asc(masterOptions.sortOrder), asc(masterOptions.name)),
      db
        .select()
        .from(employees)
        .where(eq(employees.active, true))
        .orderBy(asc(employees.department), asc(employees.name)),
    ]);

    const map: MasterDataMap = {
      depts: [],
      deptOptions: [],
      programCats: [],
      budgetCats: [],
      itemCats: [],
      employees: employeeRows.map(
        (e): EmployeeRecord => ({
          id: e.id,
          name: e.name,
          department: e.department,
          departmentId: e.departmentId,
          position: e.position,
          active: e.active,
        }),
      ),
    };

    for (const r of rows) {
      if (r.kind === 'dept') {
        map.depts.push(r.name);
        map.deptOptions.push({ id: r.id, name: r.name });
      }
      else if (r.kind === 'program_cat') map.programCats.push(r.name);
      else if (r.kind === 'budget_cat') map.budgetCats.push(r.name);
      else if (r.kind === 'item_cat') map.itemCats.push(r.name);
    }
    return map;
  } catch (error) {
    throw sanitizeDbError('loadMasters', error);
  }
}

async function loadProgramsForUser(user: AppUser): Promise<ProgramRecord[]> {
  try {
    let programRows: Array<typeof programs.$inferSelect>;
    if (user.role === 'Divisi') {
      if (user.departments.length === 0) return [];
      programRows = await db
        .select()
        .from(programs)
        .where(inArray(programs.department, user.departments))
        .orderBy(desc(programs.updatedAt), desc(programs.id));
    } else if (user.role === 'Superadmin') {
      programRows = await db
        .select()
        .from(programs)
        .orderBy(desc(programs.updatedAt), desc(programs.id));
    } else if (user.role === 'BOD') {
      programRows = await db
        .select()
        .from(programs)
        .orderBy(desc(programs.updatedAt), desc(programs.id));
    } else {
      programRows = await db
        .select()
        .from(programs)
        .where(ne(programs.status, 'Draft'))
        .orderBy(desc(programs.updatedAt), desc(programs.id));
    }

    if (programRows.length === 0) return [];

    const ids = programRows.map((p) => p.id);
    const [itemRows, logRows] = await Promise.all([
      db
        .select()
        .from(rabItems)
        .where(inArray(rabItems.programId, ids))
        .orderBy(asc(rabItems.sortOrder), asc(rabItems.id)),
      db
        .select()
        .from(programLogs)
        .where(inArray(programLogs.programId, ids))
        .orderBy(desc(programLogs.createdAt), desc(programLogs.id)),
    ]);

    const itemsByProgram = new Map<number, RabItem[]>();
    for (const item of itemRows) {
      const list = itemsByProgram.get(item.programId) ?? [];
      list.push({
        id: item.id,
        programId: item.programId,
        name: item.name,
        category: item.category,
        allocation: item.allocation as RabItem['allocation'],
        month: item.month,
        qty: Number(item.qty),
        unit: item.unit,
        unitPrice: Number(item.unitPrice),
        note: item.note,
        sortOrder: item.sortOrder,
      });
      itemsByProgram.set(item.programId, list);
    }

    const programMetaMap = new Map(programRows.map((p) => [p.id, p]));
    const logsByProgram = new Map<number, ProgramRecord['logs']>();
    for (const l of logRows) {
      const meta = programMetaMap.get(l.programId);
      const list = logsByProgram.get(l.programId) ?? [];
      list.push({
        id: l.id,
        programId: l.programId,
        programCode: meta?.code,
        programName: meta?.name,
        department: meta?.department,
        actorEmail: l.actorEmail,
        actorName: l.actorName,
        actorRole: l.actorRole,
        action: l.action,
        note: l.note,
        createdAt: l.createdAt.toISOString(),
      });
      logsByProgram.set(l.programId, list);
    }

    return programRows.map((p) => ({
      id: p.id,
      code: p.code,
      department: p.department,
      departmentId: p.departmentId,
      name: p.name,
      category: p.category,
      executionType: p.executionType as ProgramRecord['executionType'],
      frequency: p.frequency as ProgramRecord['frequency'],
      customInterval: p.customInterval,
      objective: p.objective,
      indicator: p.indicator,
      startDate: p.startDate,
      endDate: p.endDate,
      timelineNote: p.timelineNote,
      status: p.status as ProgramStatus,
      rabCategory: p.rabCategory,
      picName: p.picName,
      submittedDate: p.submittedDate,
      lastRevisionNote: p.lastRevisionNote,
      lastRevisionBy: p.lastRevisionBy,
      lastRevisionRole: p.lastRevisionRole,
      createdByEmail: p.createdByEmail,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      items: itemsByProgram.get(p.id) ?? [],
      logs: logsByProgram.get(p.id) ?? [],
    }));
  } catch (error) {
    throw sanitizeDbError('loadProgramsForUser', error);
  }
}

async function loadNotificationsForUser(user: AppUser) {
  try {
    let rows: Array<typeof notifications.$inferSelect>;
    if (user.role === 'Superadmin') {
      rows = await db
        .select()
        .from(notifications)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(50);
    } else {
      const condition =
        user.role === 'Divisi'
          ? and(
              eq(notifications.targetRole, 'Divisi'),
              user.departments.length > 0
                ? inArray(notifications.targetDepartment, user.departments)
                : eq(notifications.targetDepartment, ''),
            )
          : eq(notifications.targetRole, user.role);

      rows = await db
        .select()
        .from(notifications)
        .where(condition)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(50);
    }

    return rows.map((n) => ({
      id: n.id,
      targetRole: n.targetRole as UserRole,
      targetDepartment: n.targetDepartment,
      programId: n.programId,
      programCode: n.programCode,
      title: n.title,
      message: n.message,
      kind: n.kind,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('loadNotificationsForUser', error);
  }
}

async function createNotification(payload: {
  targetRole: UserRole;
  targetDepartment?: string | null;
  programId: number;
  programCode: string;
  title: string;
  message: string;
  kind: string;
}) {
  try {
    await db.insert(notifications).values({
      targetRole: payload.targetRole,
      targetDepartment: payload.targetDepartment ?? null,
      programId: payload.programId,
      programCode: payload.programCode,
      title: payload.title,
      message: payload.message,
      kind: payload.kind,
    });
  } catch (error) {
    throw sanitizeDbError('createNotification', error);
  }
}

async function recordLog(
  programId: number,
  user: AppUser,
  action: string,
  note = '',
): Promise<void> {
  try {
    const roleLabel =
      user.role === 'Divisi' && user.departments.length > 0
        ? `Divisi (${user.departments.join(', ')})`
        : user.role;
    await db.insert(programLogs).values({
      programId,
      actorEmail: user.email,
      actorName: user.displayName,
      actorRole: roleLabel,
      action,
      note,
    });
  } catch (error) {
    throw sanitizeDbError('recordLog', error);
  }
}

function validateItems(rawItems: unknown, allowedMonths: string[]): { valid: boolean; items: RabItem[]; error?: string } {
  if (!Array.isArray(rawItems)) {
    return { valid: false, items: [], error: 'Format item RAB tidak valid.' };
  }
  const clean: RabItem[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const row = rawItems[i] as Record<string, unknown>;
    const name = String(row?.name ?? '').trim();
    const category = String(row?.category ?? '').trim();
    const allocation = String(row?.allocation ?? 'Sekali saja') as RabItem['allocation'];
    const month = String(row?.month ?? allowedMonths[0] ?? '2027-01').trim();
    const qty = Number(row?.qty ?? 0);
    const unit = String(row?.unit ?? '').trim();
    const unitPrice = Math.round(Number(row?.unitPrice ?? 0));
    const note = String(row?.note ?? '').trim();

    if (!VALID_ALLOCS.includes(allocation)) {
      return { valid: false, items: [], error: `Alokasi pada item ke-${i + 1} tidak valid.` };
    }
    if (!Number.isFinite(qty) || qty < 0) {
      return { valid: false, items: [], error: `Qty pada item ke-${i + 1} tidak valid.` };
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { valid: false, items: [], error: `Harga satuan pada item ke-${i + 1} tidak valid.` };
    }
    clean.push({
      name,
      category,
      allocation,
      month: MONTHS_2027.includes(month) ? month : allowedMonths[0] || '2027-01',
      qty,
      unit,
      unitPrice,
      note,
      sortOrder: i,
    });
  }
  return { valid: true, items: clean };
}

const requireRegistered = async (
  req: RegisteredRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveRegisteredUser(
      req.user!.uid,
      req.user!.email,
      req.user!.name,
    );
    if (!user) {
      res.status(403).json({
        error: 'Email Google Anda belum terdaftar atau nonaktif. Hubungi BOD untuk mendaftarkan akses.',
        code: 'USER_NOT_REGISTERED',
      });
      return;
    }
    req.appUser = user;
    next();
  } catch (error) {
    console.error('Auth registration check failed:', error);
    res.status(500).json({ error: 'Gagal memverifikasi akses pengguna.' });
  }
};

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 0. Public health & database connectivity check
  app.get('/api/health', async (_req, res) => {
    const dbMode = process.env['DATABASE_URL']?.trim()
      ? 'DATABASE_URL'
      : process.env['SQL_HOST']?.trim()
        ? 'SQL_HOST'
        : 'NONE';

    if (dbMode === 'NONE') {
      res.status(500).json({
        ok: false,
        db: 'missing_env',
        dbMode,
        error: 'Environment variable DATABASE_URL belum disetel di server.',
      });
      return;
    }

    try {
      await db.execute(sql`select 1 as ok`);
      res.json({
        ok: true,
        db: 'connected',
        dbMode,
        runtime: process.env['VERCEL'] ? 'vercel' : 'node',
      });
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
      const code = err?.code || err?.cause?.code || 'DB_ERROR';
      const rawMessage = err?.cause?.message || err?.message || 'Koneksi database gagal.';
      // Strip any accidental credentials from connection errors
      const safeMessage = rawMessage.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED_URL]');
      console.error('GET /api/health DB error:', error);
      res.status(500).json({
        ok: false,
        db: 'error',
        dbMode,
        code,
        error: safeMessage,
      });
    }
  });

  // 1. Identity & registration status
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const email = (req.user!.email || '').trim().toLowerCase();
      const user = await resolveRegisteredUser(req.user!.uid, email, req.user!.name);
      if (!user) {
        res.json({
          registered: false,
          email,
          displayName: req.user!.name || email.split('@')[0] || 'Pengguna Google',
        });
        return;
      }
      res.json({ registered: true, user });
    } catch (error) {
      console.error('GET /api/me error:', error);
      res.status(500).json({ error: 'Gagal memuat profil pengguna.' });
    }
  });

  // 2. Full workspace bootstrap (strictly role-scoped)
  app.get('/api/bootstrap', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      const [masters, programList, notifList] = await Promise.all([
        loadMasters(),
        loadProgramsForUser(user),
        loadNotificationsForUser(user),
      ]);

      let userList: AppUser[] = [];
      if (user.role === 'Superadmin' || user.role === 'BOD' || user.isAdmin) {
        const rows = await db
          .select()
          .from(users)
          .orderBy(asc(users.role), asc(users.department), asc(users.email));
        userList = rows.map(toAppUser);
      }

      res.json({
        user,
        masters,
        programs: programList,
        notifications: notifList,
        users: userList,
      });
    } catch (error) {
      console.error('GET /api/bootstrap error:', error);
      res.status(500).json({ error: 'Gagal memuat data perencanaan 2027.' });
    }
  });

  // 3. Create program (Divisi only)
  app.post('/api/programs', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (user.role !== 'Divisi' || user.departments.length === 0) {
        res.status(403).json({ error: 'Hanya peran Divisi yang dapat mengajukan program baru.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const submit = Boolean(body.submit);
      const requestedDepartmentId = Number(body.departmentId);
      const name = String(body.name ?? '').trim();
      const category = String(body.category ?? '').trim();
      const executionType = String(body.executionType ?? 'One-off') as ProgramRecord['executionType'];
      const frequency = String(body.frequency ?? 'Bulanan') as ProgramRecord['frequency'];
      const customInterval = Math.max(1, Math.min(12, Number(body.customInterval ?? 1) || 1));
      const objective = String(body.objective ?? '').trim();
      const indicator = String(body.indicator ?? '').trim();
      const startDate = String(body.startDate ?? '2027-01-01').trim();
      const endDate = String(body.endDate ?? '2027-01-31').trim();
      const timelineNote = String(body.timelineNote ?? '').trim();
      const rabCategory = String(body.rabCategory ?? 'Operasional').trim();
      const picName = String(body.picName ?? user.displayName).trim();
      const [departmentOption] = Number.isInteger(requestedDepartmentId) && requestedDepartmentId > 0
        ? await db.select({ id: masterOptions.id, name: masterOptions.name })
            .from(masterOptions)
            .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.id, requestedDepartmentId)))
            .limit(1)
        : [undefined];
      const department = departmentOption?.name
        ?? user.department
        ?? user.departments[0];
      if (!department || (user.departments.length > 0 && !user.departments.includes(department))) {
        res.status(403).json({ error: 'Divisi program tidak sesuai dengan akses akun.' });
        return;
      }

      if (!name) {
        res.status(400).json({ error: 'Nama program wajib diisi.' });
        return;
      }
      if (!VALID_EXEC_TYPES.includes(executionType) || !VALID_FREQS.includes(frequency)) {
        res.status(400).json({ error: 'Tipe pelaksanaan atau frekuensi tidak valid.' });
        return;
      }

      const months = periodMonths({ startDate, endDate });
      if (months.length === 0) {
        res.status(400).json({ error: 'Periode mulai dan selesai harus berada di tahun 2027.' });
        return;
      }

      const parsedItems = validateItems(body.items ?? [], months);
      if (!parsedItems.valid) {
        res.status(400).json({ error: parsedItems.error });
        return;
      }

      if (submit) {
        if (!objective || !indicator || !picName || !category) {
          res.status(400).json({ error: 'Lengkapi kategori, PIC, tujuan, dan indikator sebelum submit.' });
          return;
        }
        const hasInvalidItem = parsedItems.items.some(
            (i) =>
              !i.name ||
              !i.category ||
              !i.unit ||
              i.qty <= 0 ||
              (i.allocation !== 'Setiap pelaksanaan' && !months.includes(i.month)),
          );
        if (hasInvalidItem) {
          res.status(400).json({
            error: 'Lengkapi setiap item RAB yang ditambahkan dan pastikan bulan alokasi berada dalam periode program.',
          });
          return;
        }
      }

      const code = `PRG-2027-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const status: ProgramStatus = submit ? 'Submitted' : 'Draft';

      const [created] = await db
        .insert(programs)
        .values({
          code,
          department,
          departmentId: departmentOption?.id ?? user.departmentId ?? null,
          name,
          category: category || 'Operasional',
          executionType,
          frequency,
          customInterval,
          objective,
          indicator,
          startDate,
          endDate,
          timelineNote,
          status,
          rabCategory: rabCategory || 'Operasional',
          picName,
          submittedDate: submit ? formatWibDate() : '',
          createdByEmail: user.email,
        })
        .returning();

      if (parsedItems.items.length > 0) {
        await db.insert(rabItems).values(
          parsedItems.items.map((item, idx) => ({
            programId: created.id,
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

      await recordLog(
        created.id,
        user,
        submit ? 'Pengajuan program & RAB dikirim ke BOD' : 'Draft pengajuan disimpan',
      );

      if (submit) {
        await createNotification({
          targetRole: 'BOD',
          programId: created.id,
          programCode: created.code,
          title: `Pengajuan Baru · ${created.name}`,
          message: `Divisi ${created.department} mengajukan program baru untuk review BOD.`,
          kind: 'submitted',
        });
      }

      res.status(201).json({ id: created.id, code: created.code, status: created.status });
    } catch (error) {
      console.error('POST /api/programs error:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengajuan program.' });
    }
  });

  // 4. Update program (Divisi own Draft / Revision / Submitted)
  app.put('/api/programs/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID program tidak valid.' });
        return;
      }

      const [existing] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Program tidak ditemukan.' });
        return;
      }

      const isSuperadmin = user.role === 'Superadmin' || user.isAdmin;

      if (!isSuperadmin && (user.role !== 'Divisi' || !user.departments.includes(existing.department))) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah pengajuan divisi lain.' });
        return;
      }

      if (!isSuperadmin && !['Draft', 'Revision', 'Submitted'].includes(existing.status)) {
        res.status(400).json({ error: 'Hanya program Draft, Revisi, atau Submitted yang dapat diedit.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const submit = Boolean(body.submit);
      const requestedDepartmentId = Number(body.departmentId);
      const requestedDepartmentName = String(body.department ?? '').trim();
      let department = isSuperadmin
        ? requestedDepartmentName || existing.department
        : existing.department;
      const [departmentOption] = Number.isInteger(requestedDepartmentId) && requestedDepartmentId > 0
        ? await db.select({ id: masterOptions.id, name: masterOptions.name })
            .from(masterOptions)
            .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.id, requestedDepartmentId)))
            .limit(1)
        : await db.select({ id: masterOptions.id, name: masterOptions.name })
            .from(masterOptions)
            .where(and(
              eq(masterOptions.kind, 'dept'),
              eq(masterOptions.name, requestedDepartmentName || department),
            ))
            .limit(1);
      if ((requestedDepartmentId > 0 || requestedDepartmentName) && !departmentOption) {
        res.status(400).json({ error: 'Divisi program tidak ditemukan pada Master Data.' });
        return;
      }
      if (departmentOption?.name) department = departmentOption.name;
      if (!isSuperadmin && user.role === 'Divisi' && !user.departments.includes(department)) {
        res.status(403).json({ error: 'Divisi tujuan tidak termasuk cakupan akses akun Anda.' });
        return;
      }
      const name = String(body.name ?? existing.name).trim();
      const category = String(body.category ?? existing.category).trim();
      const executionType = String(body.executionType ?? existing.executionType) as ProgramRecord['executionType'];
      const frequency = String(body.frequency ?? existing.frequency) as ProgramRecord['frequency'];
      const customInterval = Math.max(1, Math.min(12, Number(body.customInterval ?? existing.customInterval) || 1));
      const objective = String(body.objective ?? existing.objective).trim();
      const indicator = String(body.indicator ?? existing.indicator).trim();
      const startDate = String(body.startDate ?? existing.startDate).trim();
      const endDate = String(body.endDate ?? existing.endDate).trim();
      const timelineNote = String(body.timelineNote ?? existing.timelineNote).trim();
      const rabCategory = String(body.rabCategory ?? existing.rabCategory).trim();
      const picName = String(body.picName ?? existing.picName).trim();

      if (!name) {
        res.status(400).json({ error: 'Nama program wajib diisi.' });
        return;
      }

      const months = periodMonths({ startDate, endDate });
      if (months.length === 0) {
        res.status(400).json({ error: 'Periode mulai dan selesai harus berada di tahun 2027.' });
        return;
      }

      const parsedItems = validateItems(body.items ?? [], months);
      if (!parsedItems.valid) {
        res.status(400).json({ error: parsedItems.error });
        return;
      }

      if (submit) {
        if (!objective || !indicator || !picName || !category) {
          res.status(400).json({ error: 'Lengkapi seluruh informasi program sebelum mengirim.' });
          return;
        }
        const hasInvalidItem = parsedItems.items.some(
            (i) =>
              !i.name ||
              !i.category ||
              !i.unit ||
              i.qty <= 0 ||
              (i.allocation !== 'Setiap pelaksanaan' && !months.includes(i.month)),
          );
        if (hasInvalidItem) {
          res.status(400).json({
            error: 'Lengkapi setiap item RAB yang ditambahkan dan pastikan bulan alokasi berada dalam periode program.',
          });
          return;
        }
      }

      const nextStatus: ProgramStatus =
        existing.status === 'Submitted'
          ? submit
            ? 'Submitted'
            : 'Draft'
          : isSuperadmin
            ? (existing.status as ProgramStatus)
            : submit
              ? 'Submitted'
              : (existing.status as ProgramStatus);
      const wasRevision = existing.status === 'Revision';
      const wasSubmitted = existing.status === 'Submitted';

      await db
        .update(programs)
        .set({
          department,
          departmentId: departmentOption?.id ?? existing.departmentId ?? null,
          name,
          category,
          executionType,
          frequency,
          customInterval,
          objective,
          indicator,
          startDate,
          endDate,
          timelineNote,
          status: nextStatus,
          rabCategory,
          picName,
          submittedDate: submit ? formatWibDate() : existing.submittedDate,
          updatedAt: new Date(),
        })
        .where(eq(programs.id, id));

      await db.delete(rabItems).where(eq(rabItems.programId, id));
      if (parsedItems.items.length > 0) {
        await db.insert(rabItems).values(
          parsedItems.items.map((item, idx) => ({
            programId: id,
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

      await recordLog(
        id,
        user,
        submit
          ? wasRevision
            ? 'Hasil revisi program & RAB diajukan ulang ke BOD'
            : wasSubmitted || existing.submittedDate
              ? 'Perubahan pengajuan dikirim ulang ke BOD'
              : 'Pengajuan program & RAB dikirim ke BOD'
          : wasSubmitted
            ? 'Pengajuan ditarik dari antrean BOD dan disimpan sebagai Draft'
            : isSuperadmin
              ? 'Superadmin memperbarui detail program & RAB'
              : 'Perubahan draft disimpan',
      );

      if (wasSubmitted && !submit) {
        await db
          .update(notifications)
          .set({ isRead: true })
          .where(and(eq(notifications.programId, id), eq(notifications.kind, 'submitted')));
      }

      if (submit) {
        const isResubmission = wasRevision || wasSubmitted || Boolean(existing.submittedDate);
        await createNotification({
          targetRole: 'BOD',
          programId: id,
          programCode: existing.code,
          title: isResubmission ? `Pengajuan Ulang · ${name}` : `Pengajuan Baru · ${name}`,
          message: `Divisi ${existing.department} telah mengirim ${isResubmission ? 'perubahan pengajuan' : 'pengajuan baru'} untuk ditinjau BOD.`,
          kind: 'submitted',
        });
      }

      res.json({ id, status: nextStatus });
    } catch (error) {
      console.error('PUT /api/programs/:id error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pengajuan program.' });
    }
  });

  app.get('/api/programs/:id/attachments', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID program tidak valid.' });
        return;
      }

      const [program] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!program) {
        res.status(404).json({ error: 'Program tidak ditemukan.' });
        return;
      }

      const canRead =
        user.role === 'Superadmin' ||
        user.role === 'BOD' ||
        (user.role === 'Finance' && program.status !== 'Draft') ||
        (user.role === 'Divisi' && user.departments.includes(program.department));
      if (!canRead) {
        res.status(403).json({ error: 'Anda tidak memiliki izin melihat lampiran program ini.' });
        return;
      }

      const storage = await getSupportFilesStorage();
      const { data: objects, error } = await storage.list(String(id), {
        limit: 100,
        sortBy: { column: 'created_at', order: 'asc' },
      });
      if (error) throw error;

      const files = await Promise.all(
        (objects || [])
          .filter((object) => object.id)
          .map(async (object) => {
            const objectPath = `${id}/${object.name}`;
            const name = String(object.metadata?.['originalName'] || object.name);
            const { data: download, error: downloadError } = await storage.createSignedUrl(
              objectPath,
              600,
              { download: name },
            );
            if (downloadError) throw downloadError;
            const isPdf = name.toLowerCase().endsWith('.pdf');
            const { data: preview, error: previewError } = isPdf
              ? await storage.createSignedUrl(objectPath, 600)
              : { data: null, error: null };
            if (previewError) throw previewError;
            return {
              name,
              size: Number(object.metadata?.['size']) || 0,
              createdAt: object.created_at,
              url: download.signedUrl,
              previewUrl: preview?.signedUrl ?? null,
            };
          }),
      );

      res.json({ files });
    } catch (error) {
      console.error('GET /api/programs/:id/attachments error:', error);
      const message =
        error instanceof Error && error.message.startsWith('Lampiran belum dikonfigurasi.')
          ? error.message
          : 'Gagal memuat lampiran program.';
      res.status(message.startsWith('Lampiran belum dikonfigurasi.') ? 503 : 500).json({ error: message });
    }
  });

  app.post(
    '/api/programs/:id/attachments',
    requireAuth,
    requireRegistered,
    (req, res, next) => {
      supportFileBodyParser(req, res, (error?: unknown) => {
        if (!error) {
          next();
          return;
        }
        const status = (error as { status?: number }).status;
        res.status(status === 413 ? 413 : 400).json({
          error: status === 413 ? 'Ukuran file maksimal 10 MB.' : 'File tidak dapat dibaca.',
        });
      });
    },
    async (req: RegisteredRequest, res) => {
      try {
        const user = req.appUser!;
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID program tidak valid.' });
          return;
        }

        const [program] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
        if (!program) {
          res.status(404).json({ error: 'Program tidak ditemukan.' });
          return;
        }

        const canUpload =
          user.role === 'Divisi' &&
          user.departments.includes(program.department) &&
          ['Draft', 'Revision', 'Submitted'].includes(program.status);
        if (!canUpload) {
          res.status(403).json({ error: 'Anda tidak memiliki izin menambah lampiran program ini.' });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'File kosong atau tidak terbaca.' });
          return;
        }

        let originalName: string;
        try {
          originalName = decodeURIComponent(req.get('x-file-name') || '').trim();
        } catch {
          res.status(400).json({ error: 'Nama file tidak valid.' });
          return;
        }
        if (
          !originalName ||
          originalName.length > 180 ||
          /[/\\\u0000-\u001f]/.test(originalName)
        ) {
          res.status(400).json({ error: 'Nama file tidak valid.' });
          return;
        }

        const extension = originalName.split('.').pop()?.toLowerCase() || '';
        const allowedMimeTypes = SUPPORT_FILE_MIME_TYPES[extension];
        const contentType = (req.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (
          !allowedMimeTypes ||
          (contentType &&
            contentType !== 'application/octet-stream' &&
            !allowedMimeTypes.includes(contentType))
        ) {
          res.status(400).json({
            error: 'Format lampiran harus PPT, PPTX, PDF, DOC, DOCX, XLS, atau XLSX.',
          });
          return;
        }

        const safeName = originalName.replace(/[^A-Za-z0-9._-]/g, '_');
        const objectPath = `${id}/${randomUUID()}-${safeName}`;
        const storage = await getSupportFilesStorage();
        const { data: existingFiles, error: listError } = await storage.list(String(id), {
          limit: 5,
        });
        if (listError) throw listError;
        if ((existingFiles || []).length >= 5) {
          res.status(400).json({ error: 'Maksimal 5 file pendukung untuk setiap program.' });
          return;
        }
        const { error } = await storage.upload(objectPath, req.body, {
          contentType: contentType || allowedMimeTypes[0],
          upsert: false,
          metadata: { originalName, uploadedBy: user.email },
        });
        if (error) throw error;

        res.status(201).json({ name: originalName });
      } catch (error) {
        console.error('POST /api/programs/:id/attachments error:', error);
        const message =
          error instanceof Error && error.message.startsWith('Lampiran belum dikonfigurasi.')
            ? error.message
            : 'Gagal mengunggah lampiran program.';
        res.status(message.startsWith('Lampiran belum dikonfigurasi.') ? 503 : 500).json({ error: message });
      }
    },
  );

  // 5. Delete draft program (Divisi only, Draft only)
  app.delete('/api/programs/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID program tidak valid.' });
        return;
      }

      const [existing] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Program tidak ditemukan.' });
        return;
      }

      if (user.role !== 'Divisi' || !user.departments.includes(existing.department)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menghapus program ini.' });
        return;
      }
      if (existing.status !== 'Draft') {
        res.status(400).json({ error: 'Hanya program berstatus Draft yang dapat dihapus.' });
        return;
      }

      await db.delete(programs).where(eq(programs.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/programs/:id error:', error);
      res.status(500).json({ error: 'Gagal menghapus draft program.' });
    }
  });

  // 6. Move timeline start month (Divisi own Draft / Revision only)
  app.patch('/api/programs/:id/timeline', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      const id = Number(req.params.id);
      const targetMonth = Number((req.body as { targetMonth?: number }).targetMonth);
      if (!Number.isInteger(id) || !Number.isInteger(targetMonth) || targetMonth < 1 || targetMonth > 12) {
        res.status(400).json({ error: 'Parameter bulan tujuan tidak valid.' });
        return;
      }

      const [existing] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Program tidak ditemukan.' });
        return;
      }
      if (user.role !== 'Divisi' || !user.departments.includes(existing.department) || !['Draft', 'Revision'].includes(existing.status)) {
        res.status(403).json({ error: 'Hanya draft atau program revisi milik divisi Anda yang dapat digeser.' });
        return;
      }

      const fromMonth = Number(existing.startDate.slice(5, 7));
      const delta = targetMonth - fromMonth;
      if (!delta) {
        res.json({ ok: true });
        return;
      }

      const nextStart = shiftDateByMonths(existing.startDate, delta);
      const nextEnd = shiftDateByMonths(existing.endDate, delta);
      if (!nextStart.startsWith('2027-') || !nextEnd.startsWith('2027-')) {
        res.status(400).json({ error: 'Pergeseran jadwal melewati batas tahun anggaran 2027.' });
        return;
      }

      await db
        .update(programs)
        .set({ startDate: nextStart, endDate: nextEnd, updatedAt: new Date() })
        .where(eq(programs.id, id));

      const items = await db.select().from(rabItems).where(eq(rabItems.programId, id));
      for (const item of items) {
        if (item.month) {
          const shiftedMonth = shiftDateByMonths(`${item.month}-01`, delta).slice(0, 7);
          if (MONTHS_2027.includes(shiftedMonth)) {
            await db.update(rabItems).set({ month: shiftedMonth }).where(eq(rabItems.id, item.id));
          }
        }
      }

      await recordLog(
        id,
        user,
        'Timeline program dipindahkan',
        `Jadwal digeser dari bulan ${fromMonth} ke bulan ${targetMonth} (2027).`,
      );

      res.json({ ok: true, startDate: nextStart, endDate: nextEnd });
    } catch (error) {
      console.error('PATCH /api/programs/:id/timeline error:', error);
      res.status(500).json({ error: 'Gagal memindahkan timeline program.' });
    }
  });

  // 7. BOD Decision Route: approve | revise_divisi | delegate_finance | reject
  app.post('/api/programs/:id/bod-action', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (user.role !== 'BOD') {
        res.status(403).json({ error: 'Hanya BOD yang dapat mengambil keputusan persetujuan.' });
        return;
      }

      const id = Number(req.params.id);
      const { action, note } = req.body as { action?: string; note?: string };
      const cleanNote = String(note ?? '').trim();

      const [existing] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!existing || existing.status === 'Draft') {
        res.status(404).json({ error: 'Pengajuan program tidak ditemukan.' });
        return;
      }

      if (action === 'approve') {
        if (!['Submitted', 'Finance_Revised', 'Finance_Review'].includes(existing.status)) {
          res.status(400).json({ error: 'Status program saat ini tidak dapat langsung di-approve.' });
          return;
        }
        await db
          .update(programs)
          .set({
            status: 'Approved',
            lastRevisionNote: cleanNote,
            lastRevisionBy: user.displayName,
            lastRevisionRole: 'BOD',
            updatedAt: new Date(),
          })
          .where(eq(programs.id, id));

        await recordLog(id, user, 'Disetujui langsung oleh BOD', cleanNote || 'Program dan RAB disetujui.');
        await createNotification({
          targetRole: 'Divisi',
          targetDepartment: existing.department,
          programId: id,
          programCode: existing.code,
          title: `Pengajuan Disetujui BOD · ${existing.name}`,
          message: cleanNote || 'Program kerja dan RAB Anda telah disetujui penuh oleh BOD.',
          kind: 'approved',
        });
        res.json({ id, status: 'Approved' });
        return;
      }

      if (action === 'revise_divisi') {
        if (!cleanNote) {
          res.status(400).json({ error: 'Catatan revisi untuk Divisi wajib diisi.' });
          return;
        }
        await db
          .update(programs)
          .set({
            status: 'Revision',
            lastRevisionNote: cleanNote,
            lastRevisionBy: user.displayName,
            lastRevisionRole: 'BOD',
            updatedAt: new Date(),
          })
          .where(eq(programs.id, id));

        await recordLog(id, user, 'BOD meminta revisi langsung ke Divisi', cleanNote);
        await createNotification({
          targetRole: 'Divisi',
          targetDepartment: existing.department,
          programId: id,
          programCode: existing.code,
          title: `Revisi Diminta BOD · ${existing.name}`,
          message: cleanNote,
          kind: 'revision',
        });
        res.json({ id, status: 'Revision' });
        return;
      }

      if (action === 'delegate_finance') {
        if (!cleanNote) {
          res.status(400).json({ error: 'Instruksi revisi untuk tim Finance wajib diisi.' });
          return;
        }
        await db
          .update(programs)
          .set({
            status: 'Finance_Review',
            lastRevisionNote: cleanNote,
            lastRevisionBy: user.displayName,
            lastRevisionRole: 'BOD',
            updatedAt: new Date(),
          })
          .where(eq(programs.id, id));

        await recordLog(id, user, 'BOD meminta Finance merevisi pengajuan', cleanNote);
        await Promise.all([
          createNotification({
            targetRole: 'Finance',
            programId: id,
            programCode: existing.code,
            title: `Instruksi Revisi BOD · ${existing.name}`,
            message: `${existing.department}: ${cleanNote}`,
            kind: 'finance_review',
          }),
          createNotification({
            targetRole: 'Divisi',
            targetDepartment: existing.department,
            programId: id,
            programCode: existing.code,
            title: `Pengajuan Diteruskan ke Finance · ${existing.name}`,
            message: `BOD meminta tim Finance meninjau dan merevisi RAB: ${cleanNote}`,
            kind: 'finance_review',
          }),
        ]);
        res.json({ id, status: 'Finance_Review' });
        return;
      }

      if (action === 'reject') {
        if (!cleanNote) {
          res.status(400).json({ error: 'Alasan penolakan wajib diisi.' });
          return;
        }
        await db
          .update(programs)
          .set({
            status: 'Rejected',
            lastRevisionNote: cleanNote,
            lastRevisionBy: user.displayName,
            lastRevisionRole: 'BOD',
            updatedAt: new Date(),
          })
          .where(eq(programs.id, id));

        await recordLog(id, user, 'Ditolak langsung oleh BOD', cleanNote);
        await createNotification({
          targetRole: 'Divisi',
          targetDepartment: existing.department,
          programId: id,
          programCode: existing.code,
          title: `Pengajuan Ditolak BOD · ${existing.name}`,
          message: cleanNote,
          kind: 'rejected',
        });
        res.json({ id, status: 'Rejected' });
        return;
      }

      res.status(400).json({ error: 'Jenis tindakan BOD tidak dikenali.' });
    } catch (error) {
      console.error('POST /api/programs/:id/bod-action error:', error);
      res.status(500).json({ error: 'Gagal memproses keputusan BOD.' });
    }
  });

  // 7b. BOD Direct Full Revision (BOD directly edits all program details & RAB items)
  app.post('/api/programs/:id/bod-direct-revise', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (user.role !== 'BOD') {
        res.status(403).json({ error: 'Hanya BOD yang dapat melakukan revisi langsung BOD.' });
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID program tidak valid.' });
        return;
      }

      const [existing] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!existing || existing.status === 'Draft') {
        res.status(404).json({ error: 'Pengajuan program tidak ditemukan.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const cleanNote = String(body.note ?? '').trim();
      if (!cleanNote) {
        res.status(400).json({ error: 'Catatan revisi langsung BOD wajib diisi.' });
        return;
      }

      const approveAfter = Boolean(body.approveAfter);
      const name = String(body.name ?? existing.name).trim();
      const department = String(body.department ?? existing.department).trim() || existing.department;
      const category = String(body.category ?? existing.category).trim();
      const executionType = String(body.executionType ?? existing.executionType) as ProgramRecord['executionType'];
      const frequency = String(body.frequency ?? existing.frequency) as ProgramRecord['frequency'];
      const customInterval = Math.max(1, Math.min(12, Number(body.customInterval ?? existing.customInterval) || 1));
      const objective = String(body.objective ?? existing.objective).trim();
      const indicator = String(body.indicator ?? existing.indicator).trim();
      const startDate = String(body.startDate ?? existing.startDate).trim();
      const endDate = String(body.endDate ?? existing.endDate).trim();
      const timelineNote = String(body.timelineNote ?? existing.timelineNote).trim();
      const rabCategory = String(body.rabCategory ?? existing.rabCategory).trim() || existing.rabCategory;
      const picName = String(body.picName ?? existing.picName).trim();

      if (!name || !category || !picName || !objective || !indicator) {
        res.status(400).json({ error: 'Nama program, kategori, PIC, tujuan, dan indikator wajib diisi.' });
        return;
      }
      if (!VALID_EXEC_TYPES.includes(executionType) || !VALID_FREQS.includes(frequency)) {
        res.status(400).json({ error: 'Tipe pelaksanaan atau frekuensi tidak valid.' });
        return;
      }

      const months = periodMonths({ startDate, endDate });
      if (months.length === 0) {
        res.status(400).json({ error: 'Periode mulai dan selesai harus berada di tahun 2027.' });
        return;
      }

      const parsedItems = validateItems(body.items ?? [], months);
      if (!parsedItems.valid) {
        res.status(400).json({ error: parsedItems.error });
        return;
      }
      const hasInvalidItem = parsedItems.items.some(
        (i) =>
          !i.name ||
          !i.category ||
          !i.unit ||
          i.qty <= 0 ||
          (i.allocation !== 'Setiap pelaksanaan' && !months.includes(i.month)),
      );
      if (hasInvalidItem) {
        res.status(400).json({
          error: 'Pastikan seluruh item RAB lengkap dan bulan alokasi berada dalam periode program.',
        });
        return;
      }

      const nextStatus: ProgramStatus = approveAfter
        ? 'Approved'
        : existing.status === 'Rejected'
          ? 'Submitted'
          : (existing.status as ProgramStatus);

      await db
        .update(programs)
        .set({
          name,
          department,
          category,
          executionType,
          frequency,
          customInterval,
          objective,
          indicator,
          startDate,
          endDate,
          timelineNote,
          status: nextStatus,
          rabCategory,
          picName,
          lastRevisionNote: cleanNote,
          lastRevisionBy: user.displayName,
          lastRevisionRole: 'BOD',
          updatedAt: new Date(),
        })
        .where(eq(programs.id, id));

      await db.delete(rabItems).where(eq(rabItems.programId, id));
      if (parsedItems.items.length > 0) {
        await db.insert(rabItems).values(
          parsedItems.items.map((item, idx) => ({
            programId: id,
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

      await recordLog(
        id,
        user,
        approveAfter
          ? 'BOD merevisi langsung detail & RAB lalu menyetujui program'
          : 'BOD merevisi langsung detail program & RAB',
        cleanNote,
      );

      await createNotification({
        targetRole: 'Divisi',
        targetDepartment: department,
        programId: id,
        programCode: existing.code,
        title: approveAfter
          ? `Direvisi Langsung & Disetujui BOD · ${name}`
          : `Direvisi Langsung oleh BOD · ${name}`,
        message: cleanNote,
        kind: approveAfter ? 'approved' : 'revision',
      });

      res.json({ id, status: nextStatus });
    } catch (error) {
      console.error('POST /api/programs/:id/bod-direct-revise error:', error);
      res.status(500).json({ error: 'Gagal menyimpan revisi langsung BOD.' });
    }
  });

  // 8. BOD Bulk Approve
  app.post('/api/programs/bulk-approve', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (user.role !== 'BOD') {
        res.status(403).json({ error: 'Hanya BOD yang dapat melakukan bulk approval.' });
        return;
      }
      const ids = Array.isArray((req.body as { ids?: unknown }).ids)
        ? (req.body as { ids: unknown[] }).ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
        : [];
      if (ids.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu pengajuan.' });
        return;
      }

      const targets = await db
        .select()
        .from(programs)
        .where(inArray(programs.id, ids));

      const eligible = targets.filter((p) =>
        ['Submitted', 'Finance_Revised', 'Finance_Review'].includes(p.status),
      );
      if (eligible.length === 0) {
        res.status(400).json({ error: 'Tidak ada pengajuan terpilih yang siap disetujui.' });
        return;
      }

      for (const p of eligible) {
        await db
          .update(programs)
          .set({
            status: 'Approved',
            lastRevisionBy: user.displayName,
            lastRevisionRole: 'BOD',
            updatedAt: new Date(),
          })
          .where(eq(programs.id, p.id));
        await recordLog(p.id, user, 'Bulk Approved oleh BOD', 'Disetujui melalui persetujuan massal.');
        await createNotification({
          targetRole: 'Divisi',
          targetDepartment: p.department,
          programId: p.id,
          programCode: p.code,
          title: `Pengajuan Disetujui BOD · ${p.name}`,
          message: 'Program kerja dan RAB Anda telah disetujui oleh BOD.',
          kind: 'approved',
        });
      }

      res.json({ approvedCount: eligible.length });
    } catch (error) {
      console.error('POST /api/programs/bulk-approve error:', error);
      res.status(500).json({ error: 'Gagal melakukan persetujuan massal.' });
    }
  });

  // 9. Finance Revision Route (only for programs requested by BOD -> Finance_Review)
  app.post('/api/programs/:id/finance-revise', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (user.role !== 'Finance') {
        res.status(403).json({ error: 'Hanya peran Finance yang dapat merevisi pengajuan di antrean Finance.' });
        return;
      }

      const id = Number(req.params.id);
      const [existing] = await db.select().from(programs).where(eq(programs.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Pengajuan program tidak ditemukan.' });
        return;
      }
      if (existing.status !== 'Finance_Review') {
        res.status(400).json({
          error: 'Finance hanya dapat merevisi pengajuan yang sedang diminta revisinya oleh BOD.',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const outcome = (body.outcome as 'submit_to_bod' | 'return_to_divisi') || 'submit_to_bod';
      const cleanNote = String(body.note ?? '').trim();
      if (!cleanNote) {
        res.status(400).json({ error: 'Catatan hasil revisi Finance wajib diisi.' });
        return;
      }

      const name = String(body.name ?? existing.name).trim();
      const category = String(body.category ?? existing.category).trim() || existing.category;
      const executionType = String(body.executionType ?? existing.executionType) as ProgramRecord['executionType'];
      const frequency = String(body.frequency ?? existing.frequency) as ProgramRecord['frequency'];
      const customInterval = Math.max(1, Math.min(12, Number(body.customInterval ?? existing.customInterval) || 1));
      const objective = String(body.objective ?? existing.objective).trim();
      const indicator = String(body.indicator ?? existing.indicator).trim();
      const startDate = String(body.startDate ?? existing.startDate).trim();
      const endDate = String(body.endDate ?? existing.endDate).trim();
      const timelineNote = String(body.timelineNote ?? existing.timelineNote).trim();
      const rabCategory = String(body.rabCategory ?? existing.rabCategory).trim() || existing.rabCategory;
      const picName = String(body.picName ?? existing.picName).trim();

      if (!name || !picName || !objective || !indicator) {
        res.status(400).json({ error: 'Nama program, PIC, tujuan, dan indikator wajib diisi.' });
        return;
      }
      if (!VALID_EXEC_TYPES.includes(executionType) || !VALID_FREQS.includes(frequency)) {
        res.status(400).json({ error: 'Tipe pelaksanaan atau frekuensi tidak valid.' });
        return;
      }

      const months = periodMonths({ startDate, endDate });
      if (months.length === 0) {
        res.status(400).json({ error: 'Periode mulai dan selesai harus berada di tahun 2027.' });
        return;
      }

      if (Array.isArray(body.items)) {
        const parsed = validateItems(body.items, months);
        if (!parsed.valid) {
          res.status(400).json({ error: parsed.error });
          return;
        }
        const hasInvalidItem = parsed.items.some(
          (i) =>
            !i.name ||
            !i.category ||
            !i.unit ||
            i.qty <= 0 ||
            (i.allocation !== 'Setiap pelaksanaan' && !months.includes(i.month)),
        );
        if (hasInvalidItem) {
          res.status(400).json({
            error: 'Pastikan seluruh item RAB lengkap dan bulan alokasi berada dalam periode program.',
          });
          return;
        }
        await db.delete(rabItems).where(eq(rabItems.programId, id));
        if (parsed.items.length > 0) {
          await db.insert(rabItems).values(
            parsed.items.map((item, idx) => ({
              programId: id,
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
      }

      const nextStatus: ProgramStatus = outcome === 'return_to_divisi' ? 'Revision' : 'Finance_Revised';

      await db
        .update(programs)
        .set({
          name,
          category,
          executionType,
          frequency,
          customInterval,
          objective,
          indicator,
          startDate,
          endDate,
          timelineNote,
          status: nextStatus,
          rabCategory,
          picName,
          lastRevisionNote: cleanNote,
          lastRevisionBy: user.displayName,
          lastRevisionRole: 'Finance',
          updatedAt: new Date(),
        })
        .where(eq(programs.id, id));

      if (outcome === 'return_to_divisi') {
        await recordLog(id, user, 'Finance merevisi & mengembalikan pengajuan untuk diperbaiki Divisi', cleanNote);
        await createNotification({
          targetRole: 'Divisi',
          targetDepartment: existing.department,
          programId: id,
          programCode: existing.code,
          title: `Revisi Diminta Finance · ${name}`,
          message: cleanNote,
          kind: 'revision',
        });
      } else {
        await recordLog(id, user, 'Finance menyelesaikan revisi detail program & RAB lalu mengirim ke BOD', cleanNote);
        await Promise.all([
          createNotification({
            targetRole: 'BOD',
            programId: id,
            programCode: existing.code,
            title: `Revisi Finance Selesai · ${name}`,
            message: `${existing.department}: ${cleanNote}`,
            kind: 'finance_revised',
          }),
          createNotification({
            targetRole: 'Divisi',
            targetDepartment: existing.department,
            programId: id,
            programCode: existing.code,
            title: `Program & RAB Direvisi Finance · ${name}`,
            message: `Finance telah merevisi detail program & RAB lalu meneruskan kembali ke BOD: ${cleanNote}`,
            kind: 'finance_revised',
          }),
        ]);
      }

      res.json({ id, status: nextStatus });
    } catch (error) {
      console.error('POST /api/programs/:id/finance-revise error:', error);
      res.status(500).json({ error: 'Gagal menyimpan revisi Finance.' });
    }
  });

  // 10. Mark notifications read
  app.post('/api/notifications/read', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      const { id, all } = req.body as { id?: number; all?: boolean };
      if (user.role === 'Superadmin') {
        if (all) {
          await db.update(notifications).set({ isRead: true });
        } else if (Number.isInteger(id) && (id as number) > 0) {
          await db
            .update(notifications)
            .set({ isRead: true })
            .where(eq(notifications.id, id as number));
        }
      } else {
        const scope =
          user.role === 'Divisi'
            ? and(
                eq(notifications.targetRole, 'Divisi'),
                user.departments.length > 0
                  ? inArray(notifications.targetDepartment, user.departments)
                  : eq(notifications.targetDepartment, ''),
              )
            : eq(notifications.targetRole, user.role);

        if (all) {
          await db.update(notifications).set({ isRead: true }).where(scope);
        } else if (Number.isInteger(id) && (id as number) > 0) {
          await db
            .update(notifications)
            .set({ isRead: true })
            .where(and(scope, eq(notifications.id, id as number)));
        }
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/notifications/read error:', error);
      res.status(500).json({ error: 'Gagal memperbarui status notifikasi.' });
    }
  });

  // 11. Master Data management (BOD & Finance)
  app.post('/api/masters', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (!['Superadmin', 'BOD', 'Finance'].includes(user.role)) {
        res.status(403).json({ error: 'Hanya Superadmin, BOD, atau Finance yang dapat menambah Master Data.' });
        return;
      }

      const kind = String((req.body as { kind?: string }).kind ?? '');
      const name = String((req.body as { name?: string }).name ?? '').trim();
      if (!VALID_MASTER_KINDS.includes(kind as (typeof VALID_MASTER_KINDS)[number]) || !name) {
        res.status(400).json({ error: 'Jenis dan nama master data wajib valid.' });
        return;
      }

      await db
        .insert(masterOptions)
        .values({ kind, name, sortOrder: 999 })
        .onConflictDoNothing();

      res.status(201).json({ ok: true });
    } catch (error) {
      console.error('POST /api/masters error:', error);
      res.status(500).json({ error: 'Gagal menambahkan master data.' });
    }
  });

  app.patch('/api/masters', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (!['Superadmin', 'BOD', 'Finance'].includes(user.role)) {
        res.status(403).json({
          error: 'Hanya Superadmin, BOD, atau Finance yang dapat mengubah Master Data.',
        });
        return;
      }

      const body = req.body as { kind?: string; currentName?: string; name?: string };
      const kind = String(body.kind ?? '');
      const currentName = String(body.currentName ?? '').trim();
      const name = String(body.name ?? '').trim();
      if (
        !VALID_MASTER_KINDS.includes(kind as (typeof VALID_MASTER_KINDS)[number]) ||
        !currentName ||
        !name
      ) {
        res.status(400).json({ error: 'Jenis dan nama master data wajib valid.' });
        return;
      }

      const [existing] = await db
        .select({ id: masterOptions.id })
        .from(masterOptions)
        .where(and(eq(masterOptions.kind, kind), eq(masterOptions.name, currentName)))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Item master data tidak ditemukan.' });
        return;
      }

      const [duplicate] = await db
        .select({ id: masterOptions.id })
        .from(masterOptions)
        .where(and(eq(masterOptions.kind, kind), eq(masterOptions.name, name)))
        .limit(1);
      if (duplicate && duplicate.id !== existing.id) {
        res.status(409).json({ error: 'Nama master data tersebut sudah digunakan.' });
        return;
      }

      await db
        .update(masterOptions)
        .set({ name })
        .where(eq(masterOptions.id, existing.id));

      if (kind === 'dept') {
        const allUsers = await db.select().from(users);
        const affectedUsers = allUsers.filter((affected) =>
          affected.departmentId === existing.id ||
          affected.departmentIds?.includes(existing.id) ||
          affected.department === currentName ||
          affected.departments?.includes(currentName),
        );
        await Promise.all(affectedUsers.map((affected) =>
          db.update(users).set({
            department: affected.department === currentName ? name : affected.department,
            departmentId: affected.departmentId === existing.id
              ? existing.id
              : affected.departmentId,
            departments: (() => {
              const departments = [...new Set(affected.departments.map((department) =>
                department === currentName ? name : department,
              ))];
              const isScopedById =
                affected.departmentId === existing.id ||
                affected.departmentIds?.includes(existing.id);
              if (isScopedById && affected.department === currentName && !departments.includes(name)) {
                departments.push(name);
              }
              return [...new Set(departments)];
            })(),
            departmentIds: affected.departmentIds?.includes(existing.id)
              ? affected.departmentIds
              : affected.departmentId === existing.id
                ? [...new Set([...(affected.departmentIds ?? []), existing.id])]
                : affected.departmentIds ?? [],
          }).where(eq(users.id, affected.id)),
        ));
        await Promise.all([
          db.update(employees).set({
            department: name,
          }).where(
            sql`${employees.departmentId} = ${existing.id} OR ${employees.department} = ${currentName}`,
          ),
          db.update(programs).set({
            department: name,
          }).where(
            sql`${programs.departmentId} = ${existing.id} OR ${programs.department} = ${currentName}`,
          ),
          db.update(notifications).set({
            targetDepartment: name,
          }).where(eq(notifications.targetDepartment, currentName)),
        ]);
      }

      res.json({ ok: true });
    } catch (error: unknown) {
      const pgCode =
        (error as { code?: string; cause?: { code?: string } })?.code ||
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(409).json({ error: 'Nama master data tersebut sudah digunakan.' });
        return;
      }
      console.error('PATCH /api/masters error:', error);
      res.status(500).json({ error: 'Gagal memperbarui master data.' });
    }
  });

  app.delete('/api/masters', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const user = req.appUser!;
      if (!['Superadmin', 'BOD', 'Finance'].includes(user.role)) {
        res.status(403).json({
          error: 'Hanya Superadmin, BOD, atau Finance yang dapat menghapus Master Data.',
        });
        return;
      }

      const body = req.body as { kind?: string; name?: string };
      const kind = String(body.kind ?? '');
      const name = String(body.name ?? '').trim();
      if (!VALID_MASTER_KINDS.includes(kind as (typeof VALID_MASTER_KINDS)[number]) || !name) {
        res.status(400).json({ error: 'Jenis dan nama master data wajib valid.' });
        return;
      }

      if (kind === 'dept') {
        const [dept] = await db.select({ id: masterOptions.id })
          .from(masterOptions)
          .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.name, name)))
          .limit(1);
        if (dept) {
          const [programUse, employeeUse, userUse] = await Promise.all([
            db.select({ id: programs.id }).from(programs).where(eq(programs.departmentId, dept.id)).limit(1),
            db.select({ id: employees.id }).from(employees).where(eq(employees.departmentId, dept.id)).limit(1),
            db.select({ id: users.id }).from(users).where(eq(users.departmentId, dept.id)).limit(1),
          ]);
          if (programUse.length || employeeUse.length || userUse.length) {
            res.status(409).json({
              error: 'Divisi tidak dapat dihapus karena masih digunakan oleh program, karyawan, atau akun pengguna.',
            });
            return;
          }
        }
      }

      const deleted = await db
        .delete(masterOptions)
        .where(and(eq(masterOptions.kind, kind), eq(masterOptions.name, name)))
        .returning({ id: masterOptions.id });

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Item master data tidak ditemukan.' });
        return;
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/masters error:', error);
      res.status(500).json({ error: 'Gagal menghapus master data.' });
    }
  });

  // 11b. Employee Directory (PIC per Divisi & Jabatan)
  app.post('/api/employees', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      const body = req.body as { name?: string; department?: string; position?: string };
      const name = String(body.name ?? '').trim();
      const department = String(body.department ?? '').trim();
      const position = String(body.position ?? '').trim();

      if (!name || !department || !position) {
        res.status(400).json({
          error: 'Nama karyawan, divisi, dan jabatan wajib diisi.',
        });
        return;
      }
      const [departmentOption] = await db.select({ id: masterOptions.id })
        .from(masterOptions)
        .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.name, department)))
        .limit(1);
      if (!departmentOption) {
        res.status(400).json({ error: 'Divisi tidak ditemukan pada Master Data.' });
        return;
      }

      const canManageAllEmployees = ['Superadmin', 'BOD', 'Finance'].includes(actor.role);
      const canManageOwnDivision = actor.role === 'Divisi' && actor.departments.includes(department);
      if (!canManageAllEmployees && !canManageOwnDivision) {
        res.status(403).json({
          error: 'Anda hanya dapat mendaftarkan PIC untuk divisi yang menjadi cakupan akses Anda.',
        });
        return;
      }

      const [created] = await db
        .insert(employees)
        .values({
          name,
          department,
          departmentId: departmentOption?.id ?? null,
          position,
          active: true,
        })
        .onConflictDoUpdate({
          target: [employees.name, employees.department],
          set: {
            departmentId: departmentOption.id,
            position,
            active: true,
            updatedAt: new Date(),
          },
        })
        .returning();

      res.status(201).json({
        employee: {
          id: created.id,
          name: created.name,
          department: created.department,
          position: created.position,
          active: created.active,
        },
      });
    } catch (error) {
      console.error('POST /api/employees error:', error);
      res.status(500).json({ error: 'Gagal mendaftarkan karyawan.' });
    }
  });

  app.patch('/api/employees/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (!['Superadmin', 'BOD', 'Finance'].includes(actor.role)) {
        res.status(403).json({
          error: 'Hanya Superadmin, BOD, atau Finance yang dapat mengubah data karyawan.',
        });
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID karyawan tidak valid.' });
        return;
      }

      const [existing] = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Data karyawan tidak ditemukan.' });
        return;
      }

      const body = req.body as {
        name?: string;
        department?: string;
        position?: string;
        active?: boolean;
      };
      const nextName = String(body.name ?? existing.name).trim();
      const nextDept = String(body.department ?? existing.department).trim();
      const nextPos = String(body.position ?? existing.position).trim();
      const nextActive = typeof body.active === 'boolean' ? body.active : existing.active;

      if (!nextName || !nextDept || !nextPos) {
        res.status(400).json({ error: 'Nama karyawan, divisi, dan jabatan wajib diisi.' });
        return;
      }
      const [departmentOption] = await db.select({ id: masterOptions.id })
        .from(masterOptions)
        .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.name, nextDept)))
        .limit(1);

      const [updated] = await db
        .update(employees)
        .set({
          name: nextName,
          department: nextDept,
          departmentId: departmentOption?.id ?? null,
          position: nextPos,
          active: nextActive,
          updatedAt: new Date(),
        })
        .where(eq(employees.id, id))
        .returning();

      res.json({
        employee: {
          id: updated.id,
          name: updated.name,
          department: updated.department,
          position: updated.position,
          active: updated.active,
        },
      });
    } catch (error: unknown) {
      const pgCode =
        (error as { code?: string; cause?: { code?: string } })?.code ||
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(400).json({
          error: 'Karyawan dengan nama yang sama sudah terdaftar di divisi tersebut.',
        });
        return;
      }
      console.error('PATCH /api/employees/:id error:', error);
      res.status(500).json({ error: 'Gagal memperbarui data karyawan.' });
    }
  });

  app.delete('/api/employees/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (!['Superadmin', 'BOD', 'Finance'].includes(actor.role)) {
        res.status(403).json({
          error: 'Hanya Superadmin, BOD, atau Finance yang dapat menghapus data karyawan.',
        });
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID karyawan tidak valid.' });
        return;
      }

      const deleted = await db
        .delete(employees)
        .where(eq(employees.id, id))
        .returning({ id: employees.id });

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Data karyawan tidak ditemukan.' });
        return;
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/employees/:id error:', error);
      res.status(500).json({ error: 'Gagal menghapus data karyawan.' });
    }
  });

  // 12. Registered Users & Role Mapping (Superadmin, BOD, or Admin)
  app.post('/api/users', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin' && actor.role !== 'BOD' && !actor.isAdmin) {
        res.status(403).json({ error: 'Hanya Superadmin atau BOD yang dapat mendaftarkan email dan role pengguna.' });
        return;
      }

      const body = req.body as {
        email?: string;
        displayName?: string;
        role?: UserRole;
        department?: string | null;
        departments?: string[];
      };
      const email = String(body.email ?? '').trim().toLowerCase();
      const displayName = String(body.displayName ?? '').trim();
      const role = body.role as UserRole;
      const department = role === 'Divisi' ? String(body.department ?? '').trim() : null;
      const departments = role === 'Divisi' && department ? [department] : [];

      if (!email || !email.includes('@')) {
        res.status(400).json({ error: 'Masukkan alamat email Google yang valid.' });
        return;
      }
      if (!VALID_ROLES.includes(role)) {
        res.status(400).json({ error: 'Role harus Divisi, BOD, Finance, atau Superadmin.' });
        return;
      }
      if (role === 'Superadmin' && actor.role !== 'Superadmin' && !actor.isAdmin) {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat menetapkan role Superadmin.' });
        return;
      }
      if (role === 'Divisi' && !department) {
        res.status(400).json({ error: 'Pilih divisi untuk pengguna dengan role Divisi.' });
        return;
      }
      const [departmentOption] = role === 'Divisi'
        ? await db.select({ id: masterOptions.id })
            .from(masterOptions)
            .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.name, department ?? '')))
            .limit(1)
        : [undefined];
      if (role === 'Divisi' && !departmentOption) {
        res.status(400).json({ error: 'Divisi tidak ditemukan pada Master Data.' });
        return;
      }

      const [existingByEmail] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existingByEmail?.role === 'Superadmin' && actor.role !== 'Superadmin' && !actor.isAdmin) {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat mengubah akun Superadmin.' });
        return;
      }

      const [created] = await db
        .insert(users)
        .values({
          email,
          displayName: displayName || email.split('@')[0],
          role,
          department,
          departmentId: departmentOption?.id ?? null,
          departments,
          departmentIds: departmentOption?.id ? [departmentOption.id] : [],
          isAdmin: role === 'Superadmin',
          active: true,
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            displayName: displayName || email.split('@')[0],
            role,
            department,
            departments,
            departmentId: departmentOption?.id ?? null,
            departmentIds: departmentOption?.id ? [departmentOption.id] : [],
            isAdmin: role === 'Superadmin' ? true : existingByEmail?.isAdmin ?? false,
            active: true,
            updatedAt: new Date(),
          },
        })
        .returning();

      res.status(201).json({ user: toAppUser(created) });
    } catch (error) {
      console.error('POST /api/users error:', error);
      res.status(500).json({ error: 'Gagal mendaftarkan pengguna.' });
    }
  });

  app.patch('/api/users/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin' && actor.role !== 'BOD' && !actor.isAdmin) {
        res.status(403).json({ error: 'Hanya Superadmin, BOD, atau Admin yang dapat mengubah akses pengguna.' });
        return;
      }

      const id = Number(req.params.id);
      const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (!target) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }

      const body = req.body as {
        displayName?: string;
        role?: UserRole;
        department?: string | null;
        departments?: string[];
        departmentIds?: number[];
        active?: boolean;
      };

      const nextRole = (body.role ?? target.role) as UserRole;
      if (!VALID_ROLES.includes(nextRole)) {
        res.status(400).json({ error: 'Role tidak valid.' });
        return;
      }
      if (
        (nextRole === 'Superadmin' || target.role === 'Superadmin') &&
        actor.role !== 'Superadmin' &&
        !actor.isAdmin
      ) {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat mengelola role Superadmin.' });
        return;
      }
      const departmentOptions =
        nextRole === 'Divisi'
          ? await db.select({ id: masterOptions.id, name: masterOptions.name })
              .from(masterOptions)
              .where(eq(masterOptions.kind, 'dept'))
          : [];
      const requestedDepartmentIds = nextRole === 'Divisi' && Array.isArray(body.departmentIds)
        ? [...new Set(body.departmentIds.filter((id): id is number => Number.isInteger(id) && id > 0))]
        : [];
      const normalizedOptions =
        requestedDepartmentIds.length > 0
          ? departmentOptions.filter((option) => requestedDepartmentIds.includes(option.id))
          : departmentOptions.filter((option) =>
              Array.isArray(body.departments) && body.departments.includes(option.name),
            );
      const normalizedDepartments = [...new Set(
        normalizedOptions.map((option) => option.name),
      )];
      const normalizedDepartmentIds = normalizedOptions.map((option) => option.id);
      if (nextRole === 'Divisi' && normalizedDepartments.length === 0) {
        res.status(400).json({ error: 'Divisi yang dipilih tidak ditemukan pada Master Data.' });
        return;
      }
      const nextDept =
        nextRole === 'Divisi'
          ? target.department && normalizedDepartments.includes(target.department)
            ? target.department
            : normalizedDepartments[0]
          : null;
      const [nextDepartmentOption] = nextDept
        ? await db.select({ id: masterOptions.id })
            .from(masterOptions)
            .where(and(eq(masterOptions.kind, 'dept'), eq(masterOptions.name, nextDept)))
            .limit(1)
        : [undefined];
      const nextActive = typeof body.active === 'boolean' ? body.active : target.active;
      if (target.id === actor.id && !nextActive) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
        return;
      }

      const [updated] = await db
        .update(users)
        .set({
          displayName: String(body.displayName ?? target.displayName).trim() || target.displayName,
          role: nextRole,
          department: nextDept,
          departmentId: nextDepartmentOption?.id ?? null,
          departments: normalizedDepartments,
          departmentIds: normalizedDepartmentIds,
          isAdmin: nextRole === 'Superadmin' ? true : target.isAdmin,
          active: nextActive,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id))
        .returning();

      res.json({ user: toAppUser(updated) });
    } catch (error) {
      console.error('PATCH /api/users/:id error:', error);
      res.status(500).json({ error: 'Gagal memperbarui data pengguna.' });
    }
  });

  app.delete('/api/users/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin' && actor.role !== 'BOD' && !actor.isAdmin) {
        res.status(403).json({ error: 'Hanya Superadmin, BOD, atau Admin yang dapat menghapus akses pengguna.' });
        return;
      }
      const id = Number(req.params.id);
      if (id === actor.id) {
        res.status(400).json({ error: 'Anda tidak dapat menghapus akun Anda sendiri.' });
        return;
      }
      const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (!target) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }
      if (target.role === 'Superadmin' && actor.role !== 'Superadmin' && !actor.isAdmin) {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat menghapus akun Superadmin.' });
        return;
      }
      await db.delete(users).where(eq(users.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/users/:id error:', error);
      res.status(500).json({ error: 'Gagal menghapus pengguna.' });
    }
  });

  // 13. Superadmin-only Database Viewer & Editor (strictly allowlisted Drizzle tables & columns)
  type DbColumnMeta = {
    name: string;
    editable: boolean;
    inputType: 'text' | 'textarea' | 'number' | 'integer' | 'boolean' | 'select';
    nullable?: boolean;
    options?: readonly string[];
  };

  const VALID_PROGRAM_STATUSES = [
    'Draft',
    'Submitted',
    'Finance_Review',
    'Finance_Revised',
    'Revision',
    'Approved',
    'Rejected',
  ] as const;

  const DB_TABLE_REGISTRY = {
    programs: {
      name: 'programs',
      description: 'Daftar pengajuan program kerja tahun anggaran 2027',
      hasUpdatedAt: true,
      drizzleTable: programs,
      idCol: programs.id,
      fetchRows: () => db.select().from(programs).orderBy(desc(programs.id)),
      countRows: () => db.select({ value: count() }).from(programs),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'code', editable: true, inputType: 'text' },
        { name: 'department', editable: true, inputType: 'text' },
        { name: 'name', editable: true, inputType: 'text' },
        { name: 'category', editable: true, inputType: 'text' },
        { name: 'executionType', editable: true, inputType: 'select', options: VALID_EXEC_TYPES },
        { name: 'frequency', editable: true, inputType: 'select', options: VALID_FREQS },
        { name: 'customInterval', editable: true, inputType: 'integer' },
        { name: 'objective', editable: true, inputType: 'textarea' },
        { name: 'indicator', editable: true, inputType: 'textarea' },
        { name: 'startDate', editable: true, inputType: 'text' },
        { name: 'endDate', editable: true, inputType: 'text' },
        { name: 'timelineNote', editable: true, inputType: 'text' },
        { name: 'status', editable: true, inputType: 'select', options: VALID_PROGRAM_STATUSES },
        { name: 'rabCategory', editable: true, inputType: 'text' },
        { name: 'picName', editable: true, inputType: 'text' },
        { name: 'submittedDate', editable: true, inputType: 'text' },
        { name: 'lastRevisionNote', editable: true, inputType: 'textarea' },
        { name: 'lastRevisionBy', editable: true, inputType: 'text' },
        { name: 'lastRevisionRole', editable: true, inputType: 'text' },
        { name: 'createdByEmail', editable: true, inputType: 'text' },
        { name: 'createdAt', editable: false, inputType: 'text' },
        { name: 'updatedAt', editable: false, inputType: 'text' },
      ] as readonly DbColumnMeta[],
    },
    rab_items: {
      name: 'rab_items',
      description: 'Rincian item anggaran (RAB) untuk setiap program',
      hasUpdatedAt: false,
      drizzleTable: rabItems,
      idCol: rabItems.id,
      fetchRows: () => db.select().from(rabItems).orderBy(desc(rabItems.id)),
      countRows: () => db.select({ value: count() }).from(rabItems),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'programId', editable: false, inputType: 'integer' },
        { name: 'name', editable: true, inputType: 'text' },
        { name: 'category', editable: true, inputType: 'text' },
        { name: 'allocation', editable: true, inputType: 'select', options: VALID_ALLOCS },
        { name: 'month', editable: true, inputType: 'select', options: MONTHS_2027 },
        { name: 'qty', editable: true, inputType: 'number' },
        { name: 'unit', editable: true, inputType: 'text' },
        { name: 'unitPrice', editable: true, inputType: 'integer' },
        { name: 'note', editable: true, inputType: 'textarea' },
        { name: 'sortOrder', editable: true, inputType: 'integer' },
      ] as readonly DbColumnMeta[],
    },
    users: {
      name: 'users',
      description: 'Daftar akun Google Email, role, dan pemetaan divisi',
      hasUpdatedAt: true,
      drizzleTable: users,
      idCol: users.id,
      fetchRows: () => db.select().from(users).orderBy(asc(users.id)),
      countRows: () => db.select({ value: count() }).from(users),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'uid', editable: false, inputType: 'text', nullable: true },
        { name: 'email', editable: true, inputType: 'text' },
        { name: 'displayName', editable: true, inputType: 'text' },
        { name: 'role', editable: true, inputType: 'select', options: VALID_ROLES },
        { name: 'department', editable: true, inputType: 'text', nullable: true },
        { name: 'isAdmin', editable: true, inputType: 'boolean' },
        { name: 'active', editable: true, inputType: 'boolean' },
        { name: 'createdAt', editable: false, inputType: 'text' },
        { name: 'updatedAt', editable: false, inputType: 'text' },
      ] as readonly DbColumnMeta[],
    },
    master_options: {
      name: 'master_options',
      description: 'Master data divisi, kategori program, anggaran, dan item RAB',
      hasUpdatedAt: false,
      drizzleTable: masterOptions,
      idCol: masterOptions.id,
      fetchRows: () => db.select().from(masterOptions).orderBy(asc(masterOptions.id)),
      countRows: () => db.select({ value: count() }).from(masterOptions),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'kind', editable: true, inputType: 'select', options: VALID_MASTER_KINDS },
        { name: 'name', editable: true, inputType: 'text' },
        { name: 'sortOrder', editable: true, inputType: 'integer' },
        { name: 'createdAt', editable: false, inputType: 'text' },
      ] as readonly DbColumnMeta[],
    },
    employees: {
      name: 'employees',
      description: 'Daftar karyawan terdaftar per divisi beserta jabatannya (sumber PIC)',
      hasUpdatedAt: true,
      drizzleTable: employees,
      idCol: employees.id,
      fetchRows: () =>
        db.select().from(employees).orderBy(asc(employees.department), asc(employees.name)),
      countRows: () => db.select({ value: count() }).from(employees),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'name', editable: true, inputType: 'text' },
        { name: 'department', editable: true, inputType: 'text' },
        { name: 'position', editable: true, inputType: 'text' },
        { name: 'active', editable: true, inputType: 'boolean' },
        { name: 'createdAt', editable: false, inputType: 'text' },
        { name: 'updatedAt', editable: false, inputType: 'text' },
      ] as readonly DbColumnMeta[],
    },
    program_logs: {
      name: 'program_logs',
      description: 'Riwayat pengajuan, catatan revisi BOD/Finance, dan persetujuan',
      hasUpdatedAt: false,
      drizzleTable: programLogs,
      idCol: programLogs.id,
      fetchRows: () => db.select().from(programLogs).orderBy(desc(programLogs.id)),
      countRows: () => db.select({ value: count() }).from(programLogs),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'programId', editable: false, inputType: 'integer' },
        { name: 'actorEmail', editable: true, inputType: 'text' },
        { name: 'actorName', editable: true, inputType: 'text' },
        { name: 'actorRole', editable: true, inputType: 'text' },
        { name: 'action', editable: true, inputType: 'text' },
        { name: 'note', editable: true, inputType: 'textarea' },
        { name: 'createdAt', editable: false, inputType: 'text' },
      ] as readonly DbColumnMeta[],
    },
    notifications: {
      name: 'notifications',
      description: 'Antrean notifikasi untuk Divisi, BOD, dan Finance',
      hasUpdatedAt: false,
      drizzleTable: notifications,
      idCol: notifications.id,
      fetchRows: () => db.select().from(notifications).orderBy(desc(notifications.id)),
      countRows: () => db.select({ value: count() }).from(notifications),
      columnMeta: [
        { name: 'id', editable: false, inputType: 'integer' },
        { name: 'targetRole', editable: true, inputType: 'select', options: VALID_ROLES },
        { name: 'targetDepartment', editable: true, inputType: 'text', nullable: true },
        { name: 'programId', editable: false, inputType: 'integer', nullable: true },
        { name: 'programCode', editable: true, inputType: 'text' },
        { name: 'title', editable: true, inputType: 'text' },
        { name: 'message', editable: true, inputType: 'textarea' },
        { name: 'kind', editable: true, inputType: 'text' },
        { name: 'isRead', editable: true, inputType: 'boolean' },
        { name: 'createdAt', editable: false, inputType: 'text' },
      ] as readonly DbColumnMeta[],
    },
  } as const;

  type AllowedDbTable = keyof typeof DB_TABLE_REGISTRY;

  function serializeDbRow(row: Record<string, unknown>): Record<string, string | number | boolean | null> {
    const out: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(row)) {
      if (v instanceof Date) {
        out[k] = v.toISOString();
      } else if (v === null || v === undefined) {
        out[k] = null;
      } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        out[k] = v;
      } else {
        out[k] = String(v);
      }
    }
    return out;
  }

  app.get('/api/admin/db-tables', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin') {
        res.status(403).json({ error: 'Akses Database Viewer hanya diizinkan untuk role Superadmin.' });
        return;
      }

      const entries = Object.values(DB_TABLE_REGISTRY);
      const counts = await Promise.all(entries.map((e) => e.countRows()));
      const tables = entries.map((e, idx) => ({
        name: e.name,
        description: e.description,
        rowCount: Number(counts[idx]?.[0]?.value ?? 0),
      }));

      res.json({ tables });
    } catch (error) {
      console.error('GET /api/admin/db-tables error:', error);
      res.status(500).json({ error: 'Gagal memuat daftar tabel database.' });
    }
  });

  app.get('/api/admin/db-tables/:tableName', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin') {
        res.status(403).json({ error: 'Akses Database Viewer hanya diizinkan untuk role Superadmin.' });
        return;
      }

      const rawName = String(req.params.tableName ?? '');
      if (!Object.prototype.hasOwnProperty.call(DB_TABLE_REGISTRY, rawName)) {
        res.status(404).json({ error: 'Tabel database tidak ditemukan.' });
        return;
      }

      const entry = DB_TABLE_REGISTRY[rawName as AllowedDbTable];
      const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 50));
      const offset = Math.max(0, Number(req.query.offset) || 0);
      const q = String(req.query.q ?? '').trim().toLowerCase();

      const allRows = (await entry.fetchRows()) as Array<Record<string, unknown>>;
      const serialized = allRows.map(serializeDbRow);

      const filtered = q
        ? serialized.filter((row) =>
            Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q)),
          )
        : serialized;

      const columns = entry.columnMeta.map((c) => c.name);
      const pageRows = filtered.slice(offset, offset + limit);

      res.json({
        table: entry.name,
        description: entry.description,
        columns,
        columnMeta: entry.columnMeta,
        totalCount: serialized.length,
        filteredCount: filtered.length,
        limit,
        offset,
        rows: pageRows,
      });
    } catch (error) {
      console.error('GET /api/admin/db-tables/:tableName error:', error);
      res.status(500).json({ error: 'Gagal memuat isi tabel database.' });
    }
  });

  app.patch('/api/admin/db-tables/:tableName/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin') {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat mengubah data di Database Viewer.' });
        return;
      }

      const rawName = String(req.params.tableName ?? '');
      if (!Object.prototype.hasOwnProperty.call(DB_TABLE_REGISTRY, rawName)) {
        res.status(404).json({ error: 'Tabel database tidak ditemukan.' });
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID baris tidak valid.' });
        return;
      }

      const entry = DB_TABLE_REGISTRY[rawName as AllowedDbTable];
      const payload = (req.body as { values?: Record<string, unknown> })?.values;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        res.status(400).json({ error: 'Data perubahan tidak valid.' });
        return;
      }

      const updateValues: Record<string, unknown> = {};
      for (const col of entry.columnMeta) {
        if (!col.editable) continue;
        if (!Object.prototype.hasOwnProperty.call(payload, col.name)) continue;

        const rawVal = payload[col.name];
        if (col.nullable && (rawVal === null || rawVal === '')) {
          updateValues[col.name] = null;
          continue;
        }

        if (col.inputType === 'boolean') {
          if (typeof rawVal === 'boolean') {
            updateValues[col.name] = rawVal;
          } else if (rawVal === 'true' || rawVal === 'false') {
            updateValues[col.name] = rawVal === 'true';
          } else {
            res.status(400).json({ error: `Kolom ${col.name} harus berupa nilai boolean.` });
            return;
          }
        } else if (col.inputType === 'integer') {
          const parsed = Number(rawVal);
          if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
            res.status(400).json({ error: `Kolom ${col.name} harus berupa bilangan bulat.` });
            return;
          }
          if ((col.name === 'unitPrice' || col.name === 'sortOrder') && parsed < 0) {
            res.status(400).json({ error: `Kolom ${col.name} tidak boleh bernilai negatif.` });
            return;
          }
          if (col.name === 'customInterval' && (parsed < 1 || parsed > 12)) {
            res.status(400).json({ error: 'customInterval harus di antara 1 sampai 12.' });
            return;
          }
          updateValues[col.name] = parsed;
        } else if (col.inputType === 'number') {
          const parsed = Number(rawVal);
          if (!Number.isFinite(parsed) || parsed < 0) {
            res.status(400).json({ error: `Kolom ${col.name} harus berupa angka valid (>= 0).` });
            return;
          }
          updateValues[col.name] = parsed;
        } else if (col.inputType === 'select') {
          const strVal = String(rawVal ?? '').trim();
          if (col.options && !col.options.includes(strVal)) {
            res.status(400).json({ error: `Nilai "${strVal}" tidak valid untuk kolom ${col.name}.` });
            return;
          }
          updateValues[col.name] = strVal;
        } else {
          const strVal = String(rawVal ?? '').trim();
          if (col.name === 'email') {
            const lowerEmail = strVal.toLowerCase();
            if (!lowerEmail.includes('@')) {
              res.status(400).json({ error: 'Format email pada kolom email tidak valid.' });
              return;
            }
            updateValues[col.name] = lowerEmail;
          } else {
            updateValues[col.name] = strVal;
          }
        }
      }

      if (Object.keys(updateValues).length === 0) {
        res.status(400).json({ error: 'Tidak ada kolom yang dapat diperbarui.' });
        return;
      }

      if (entry.name === 'users' && id === actor.id) {
        if (updateValues.active === false) {
          res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Superadmin Anda sendiri.' });
          return;
        }
      }

      if (entry.hasUpdatedAt) {
        updateValues.updatedAt = new Date();
      }

      let updatedRows: Array<Record<string, unknown>> = [];
      if (entry.name === 'programs') {
        updatedRows = await db.update(programs).set(updateValues).where(eq(programs.id, id)).returning();
      } else if (entry.name === 'rab_items') {
        updatedRows = await db.update(rabItems).set(updateValues).where(eq(rabItems.id, id)).returning();
      } else if (entry.name === 'users') {
        updatedRows = await db.update(users).set(updateValues).where(eq(users.id, id)).returning();
      } else if (entry.name === 'master_options') {
        updatedRows = await db.update(masterOptions).set(updateValues).where(eq(masterOptions.id, id)).returning();
      } else if (entry.name === 'employees') {
        updatedRows = await db.update(employees).set(updateValues).where(eq(employees.id, id)).returning();
      } else if (entry.name === 'program_logs') {
        updatedRows = await db.update(programLogs).set(updateValues).where(eq(programLogs.id, id)).returning();
      } else if (entry.name === 'notifications') {
        updatedRows = await db.update(notifications).set(updateValues).where(eq(notifications.id, id)).returning();
      }

      if (updatedRows.length === 0) {
        res.status(404).json({ error: 'Baris data tidak ditemukan.' });
        return;
      }

      res.json({ row: serializeDbRow(updatedRows[0]) });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ||
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(400).json({ error: 'Nilai duplikat melanggar aturan unik pada tabel ini.' });
        return;
      }
      if (pgCode === '23503') {
        res.status(400).json({ error: 'Perubahan melanggar relasi foreign key antar tabel.' });
        return;
      }
      console.error('PATCH /api/admin/db-tables/:tableName/:id error:', error);
      res.status(500).json({ error: 'Gagal menyimpan perubahan baris database.' });
    }
  });

  app.delete('/api/admin/db-tables/:tableName/:id', requireAuth, requireRegistered, async (req: RegisteredRequest, res) => {
    try {
      const actor = req.appUser!;
      if (actor.role !== 'Superadmin') {
        res.status(403).json({ error: 'Hanya Superadmin yang dapat menghapus baris di Database Viewer.' });
        return;
      }

      const rawName = String(req.params.tableName ?? '');
      if (!Object.prototype.hasOwnProperty.call(DB_TABLE_REGISTRY, rawName)) {
        res.status(404).json({ error: 'Tabel database tidak ditemukan.' });
        return;
      }

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID baris tidak valid.' });
        return;
      }

      if (rawName === 'users' && id === actor.id) {
        res.status(400).json({ error: 'Anda tidak dapat menghapus akun Superadmin yang sedang digunakan.' });
        return;
      }

      let deletedRows: Array<{ id: number }> = [];
      if (rawName === 'programs') {
        deletedRows = await db.delete(programs).where(eq(programs.id, id)).returning({ id: programs.id });
      } else if (rawName === 'rab_items') {
        deletedRows = await db.delete(rabItems).where(eq(rabItems.id, id)).returning({ id: rabItems.id });
      } else if (rawName === 'users') {
        deletedRows = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
      } else if (rawName === 'master_options') {
        deletedRows = await db.delete(masterOptions).where(eq(masterOptions.id, id)).returning({ id: masterOptions.id });
      } else if (rawName === 'employees') {
        deletedRows = await db.delete(employees).where(eq(employees.id, id)).returning({ id: employees.id });
      } else if (rawName === 'program_logs') {
        deletedRows = await db.delete(programLogs).where(eq(programLogs.id, id)).returning({ id: programLogs.id });
      } else if (rawName === 'notifications') {
        deletedRows = await db.delete(notifications).where(eq(notifications.id, id)).returning({ id: notifications.id });
      }

      if (deletedRows.length === 0) {
        res.status(404).json({ error: 'Baris data tidak ditemukan.' });
        return;
      }

      res.json({ ok: true, id });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ||
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23503') {
        res.status(400).json({ error: 'Baris tidak dapat dihapus karena masih direferensikan oleh tabel lain.' });
        return;
      }
      console.error('DELETE /api/admin/db-tables/:tableName/:id error:', error);
      res.status(500).json({ error: 'Gagal menghapus baris database.' });
    }
  });

  return app;
}
