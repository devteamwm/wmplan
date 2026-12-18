import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull(), // 'Divisi' | 'BOD' | 'Finance'
  department: text('department'), // Required when role === 'Divisi'
  departmentId: integer('department_id').references(() => masterOptions.id, { onDelete: 'set null' }),
  departments: text('departments').array().notNull().default([]),
  departmentIds: integer('department_ids').array().notNull().default([]),
  isAdmin: boolean('is_admin').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterOptions = pgTable(
  'master_options',
  {
    id: serial('id').primaryKey(),
    kind: text('kind').notNull(), // 'dept' | 'program_cat' | 'budget_cat' | 'item_cat'
    name: text('name').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('master_options_kind_name_idx').on(table.kind, table.name)],
);

export const employees = pgTable(
  'employees',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    department: text('department').notNull(),
    departmentId: integer('department_id').references(() => masterOptions.id, { onDelete: 'set null' }),
    position: text('position').notNull(), // Jabatan karyawan
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('employees_name_dept_idx').on(table.name, table.department)],
);

export const programs = pgTable('programs', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  department: text('department').notNull(),
  departmentId: integer('department_id').references(() => masterOptions.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  category: text('category').notNull(),
  executionType: text('execution_type').notNull().default('One-off'), // 'One-off' | 'Recurring' | 'Continuous'
  frequency: text('frequency').notNull().default('Bulanan'),
  customInterval: integer('custom_interval').notNull().default(1),
  objective: text('objective').notNull(),
  indicator: text('indicator').notNull(),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  timelineNote: text('timeline_note').notNull().default(''),
  status: text('status').notNull().default('Draft'), // 'Draft' | 'Submitted' | 'Finance_Review' | 'Finance_Revised' | 'Revision' | 'Approved' | 'Rejected'
  rabCategory: text('rab_category').notNull().default('Operasional'),
  picName: text('pic_name').notNull().default(''),
  submittedDate: text('submitted_date').notNull().default(''),
  lastRevisionNote: text('last_revision_note').notNull().default(''),
  lastRevisionBy: text('last_revision_by').notNull().default(''),
  lastRevisionRole: text('last_revision_role').notNull().default(''),
  createdByEmail: text('created_by_email').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const rabItems = pgTable('rab_items', {
  id: serial('id').primaryKey(),
  programId: integer('program_id')
    .references(() => programs.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  allocation: text('allocation').notNull().default('Sekali saja'), // 'Sekali saja' | 'Setiap pelaksanaan' | 'Bulan tertentu'
  month: text('month').notNull().default('2027-01'),
  qty: doublePrecision('qty').notNull().default(1),
  unit: text('unit').notNull().default('paket'),
  unitPrice: bigint('unit_price', { mode: 'number' }).notNull().default(0),
  note: text('note').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const programLogs = pgTable('program_logs', {
  id: serial('id').primaryKey(),
  programId: integer('program_id')
    .references(() => programs.id, { onDelete: 'cascade' })
    .notNull(),
  actorEmail: text('actor_email').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  targetRole: text('target_role').notNull(), // 'Divisi' | 'BOD' | 'Finance'
  targetDepartment: text('target_department'),
  programId: integer('program_id').references(() => programs.id, { onDelete: 'cascade' }),
  programCode: text('program_code').notNull().default(''),
  title: text('title').notNull(),
  message: text('message').notNull(),
  kind: text('kind').notNull().default('info'), // 'approved' | 'revision' | 'finance_review' | 'finance_revised' | 'rejected' | 'submitted'
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const programsRelations = relations(programs, ({ many }) => ({
  items: many(rabItems),
  logs: many(programLogs),
  notifications: many(notifications),
}));

export const rabItemsRelations = relations(rabItems, ({ one }) => ({
  program: one(programs, {
    fields: [rabItems.programId],
    references: [programs.id],
  }),
}));

export const programLogsRelations = relations(programLogs, ({ one }) => ({
  program: one(programs, {
    fields: [programLogs.programId],
    references: [programs.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  program: one(programs, {
    fields: [notifications.programId],
    references: [programs.id],
  }),
}));
