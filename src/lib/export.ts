import {
  MONTHS_2027,
  calcQuarter,
  departmentGroup,
  isBudgetIncludedStatus,
  itemAllocationMonths,
  monthLabel,
  type ProgramRecord,
  type RabItem,
} from '../shared/planning.ts';
import * as XLSX from 'xlsx';

function escapeXml(s: unknown): string {
  return String(s ?? '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c),
    );
}

export function buildExportRows(
  programs: ProgramRecord[],
  scope: 'Diajukan' | 'Semua status' | 'Draft',
): Array<Array<string | number>> {
  const head = [
    'ID',
    'Divisi',
    'Grup',
    'Program',
    'Kategori Program',
    'Kategori Anggaran',
    'Bulan',
    'Kuartal',
    'PIC',
    'Status',
    'Tanggal Pengajuan',
    'Kategori Kebutuhan',
    'Uraian',
    'Qty',
    'Satuan',
    'Harga Satuan (Rp)',
    'Subtotal (Rp)',
    'Catatan',
  ];

  const filtered = programs.filter((p) => {
    if (scope === 'Semua status') return true;
    if (scope === 'Draft') return p.status === 'Draft';
    return isBudgetIncludedStatus(p.status);
  });

  const rows: Array<Array<string | number>> = [head];
  for (const p of filtered) {
    const base = [p.code, p.department, departmentGroup(p.department), p.name, p.category, p.rabCategory];
    const statusCols = [p.picName, p.status, p.submittedDate];
    let added = 0;

    for (const item of p.items) {
      const months = [...new Set(itemAllocationMonths(p, item))].filter((m) =>
        MONTHS_2027.includes(m),
      );
      for (const m of months) {
        added++;
        rows.push([
          ...base,
          m,
          `Q${Math.ceil(Number(m.slice(5)) / 3)}`,
          ...statusCols,
          item.category,
          item.name,
          Number(item.qty) || 0,
          item.unit,
          Number(item.unitPrice) || 0,
          (Number(item.qty) || 0) * (Number(item.unitPrice) || 0),
          item.note || '',
        ]);
      }
    }

    if (added === 0) {
      rows.push([...base, '', calcQuarter(p), ...statusCols, '', '', 0, '', 0, 0, '']);
    }
  }
  return rows;
}

function buildXlsxBlob(
  rows: Array<Array<string | number>>,
  validations: Array<{ sqref: string; formula: string }> = [],
): Blob {
  const ct = 'http://schemas.openxmlformats.org/package/2006/content-types';
  const rel = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const doc = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const ss = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const xhead = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

  const sheetRows = rows
    .map(
      (r, k) =>
        `<row r="${k + 1}">${r
          .map((v, i) => {
            const ref = String.fromCharCode(65 + i) + (k + 1);
            return typeof v === 'number'
              ? `<c r="${ref}"><v>${v}</v></c>`
              : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(v)}</t></is></c>`;
          })
          .join('')}</row>`,
    )
    .join('');

  const validationXml =
    validations.length > 0
      ? `<dataValidations count="${validations.length}">${validations
          .map(
            (validation, idx) =>
              `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="${validation.sqref}" dataValidationId="${idx + 1}"><formula1>&quot;${escapeXml(validation.formula)}&quot;</formula1></dataValidation>`,
          )
          .join('')}</dataValidations>`
      : '';

  const entries: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${ct}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${doc}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${ss}" xmlns:r="${doc}"><sheets><sheet name="Anggaran 2027" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${doc}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${ss}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="18" width="22" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:${String.fromCharCode(64 + rows[0].length)}${rows.length}"/>${validationXml}</worksheet>`,
  };

  const enc = new TextEncoder();
  const local: BlobPart[] = [];
  const central: BlobPart[] = [];
  let offset = 0;
  let csize = 0;

  for (const [name, xml] of Object.entries(entries)) {
    const bytes = new Uint8Array(enc.encode(xhead + xml));
    const nb = new Uint8Array(enc.encode(name));
    let crc = -1;
    for (const b of bytes) {
      crc ^= b;
      for (let k = 0; k < 8; k++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    crc = (crc ^ -1) >>> 0;

    const lh = new Uint8Array(30);
    const ld = new DataView(lh.buffer);
    const ch = new Uint8Array(46);
    const cd = new DataView(ch.buffer);

    ld.setUint32(0, 0x04034b50, true);
    ld.setUint16(4, 20, true);
    ld.setUint16(12, 33, true);
    ld.setUint32(14, crc, true);
    ld.setUint32(18, bytes.length, true);
    ld.setUint32(22, bytes.length, true);
    ld.setUint16(26, nb.length, true);

    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(14, 33, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, bytes.length, true);
    cd.setUint32(24, bytes.length, true);
    cd.setUint16(28, nb.length, true);
    cd.setUint32(42, offset, true);

    local.push(lh, nb, bytes);
    central.push(ch, nb);
    offset += lh.length + nb.length + bytes.length;
    csize += ch.length + nb.length;
  }

  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  const count = Object.keys(entries).length;
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, count, true);
  view.setUint16(10, count, true);
  view.setUint32(12, csize, true);
  view.setUint32(16, offset, true);

  return new Blob([...local, ...central, end], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function downloadExport(
  programs: ProgramRecord[],
  scope: 'Diajukan' | 'Semua status' | 'Draft',
  ext: 'csv' | 'xlsx',
): void {
  const rows = buildExportRows(programs, scope);
  const blob =
    ext === 'xlsx'
      ? buildXlsxBlob(rows)
      : new Blob(
          [
            '\ufeff' +
              rows
                .map((r) =>
                  r
                    .map((v) => {
                      const s = String(v ?? '');
                      const safe =
                        typeof v === 'string' && /^[\t\r\n ]*[=+@-]/.test(s) ? "'" + s : s;
                      return '"' + safe.replace(/"/g, '""') + '"';
                    })
                    .join(','),
                )
                .join('\r\n'),
          ],
          { type: 'text/csv;charset=utf-8' },
        );

  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = `WM-Planning-Anggaran-2027-${scope.toLowerCase().replace(/\s+/g, '-')}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadRabCsvTemplate(
  allowedCategories: string[] = [],
  defaultMonth = '2027-01',
): void {
  const category = allowedCategories[0] || 'Operasional';
  const rows: Array<Array<string | number>> = [
    [
      'Uraian Kebutuhan',
      'Kategori Kebutuhan',
      'Alokasi Waktu',
      'Bulan Pembebanan',
      'Qty',
      'Satuan',
      'Harga Satuan (Rp)',
      'Catatan Item',
    ],
    [
      'Honor Narasumber',
      category,
      'Sekali saja',
      defaultMonth,
      '2',
      'sesi',
      '2500000',
      'Contoh item RAB',
    ],
  ];

  const blob = buildXlsxBlob(rows, [
    {
      sqref: 'B2:B1000',
      formula: allowedCategories.length > 0
        ? allowedCategories.join(',')
        : 'Operasional',
    },
    {
      sqref: 'C2:C1000',
      formula: 'Sekali saja,Setiap pelaksanaan,Bulan tertentu',
    },
    {
      sqref: 'D2:D1000',
      formula: MONTHS_2027.join(','),
    },
  ]);
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = 'template-rab-wmcenter-2027.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseRabCsvFile(
  file: File,
  allowedCategories: string[],
  defaultMonth: string,
): Promise<RabItem[]> {
  let lines: string[];
  if (file.name.toLowerCase().endsWith('.xlsx')) {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
      header: 1,
      defval: '',
    });
    lines = rows
      .map((row) =>
        row
          .map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`)
          .join(','),
      )
      .filter((line) => line.replace(/[,"]/g, '').trim());
  } else {
    const text = await file.text();
    lines = text.replace(/^\ufeff/, '').trim().split(/\r?\n/).filter((line) => line.trim());
  }
  const parseCsvLine = (line: string): string[] => {
    const cols: string[] = [];
    let value = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' ) {
        if (quoted && line[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (char === ',' && !quoted) {
        cols.push(value.trim());
        value = '';
      } else {
        value += char;
      }
    }
    cols.push(value.trim());
    return cols;
  };

  const header = parseCsvLine(lines[0] || '');
  const normalizedHeader = header.map((value) => value.toLowerCase());
  const findIndex = (...names: string[]) =>
    normalizedHeader.findIndex((value) => names.some((name) => value.includes(name)));

  const nameIndex = findIndex('uraian');
  const categoryIndex = findIndex('kategori kebutuhan', 'kategori');
  const allocationIndex = findIndex('alokasi');
  const monthIndex = findIndex('bulan');
  const qtyIndex = findIndex('qty', 'quantity');
  const unitIndex = findIndex('satuan');
  const priceIndex = findIndex('harga');
  const noteIndex = findIndex('catatan');
  const hasStandardHeader =
    nameIndex >= 0 && categoryIndex >= 0 && qtyIndex >= 0 && unitIndex >= 0 && priceIndex >= 0;
  const dataLines = hasStandardHeader ? lines.slice(1) : lines;

  return dataLines
    .map((line) => {
      const cols = parseCsvLine(line);
      const get = (index: number, legacyIndex: number) => cols[index >= 0 ? index : legacyIndex] || '';
      const rawAllocation = get(allocationIndex, 2);
      const allocation = (
        ['Sekali saja', 'Setiap pelaksanaan', 'Bulan tertentu'].includes(rawAllocation)
          ? rawAllocation
          : 'Sekali saja'
      ) as RabItem['allocation'];
      const rawMonth = get(monthIndex, -1).trim();
      const normalizedRawMonth = rawMonth.toLowerCase();
      const monthMatch = MONTHS_2027.find(
        (month) =>
          month === rawMonth ||
          monthLabel(month).toLowerCase() === normalizedRawMonth,
      );
      return {
        name: get(nameIndex, 0),
        category: allowedCategories.includes(get(categoryIndex, 1))
          ? get(categoryIndex, 1)
          : allowedCategories[0] || 'Operasional',
        allocation,
        month: monthMatch || (MONTHS_2027.includes(rawMonth) ? rawMonth : defaultMonth || '2027-01'),
        qty: Math.max(1, Number(String(get(qtyIndex, 2)).replace(/[^\d.,]/g, '').replace(',', '.')) || 1),
        unit: get(unitIndex, 3) || 'paket',
        unitPrice: Math.max(
          0,
          Number(String(get(priceIndex, 4)).replace(/[^\d]/g, '')) || 0,
        ),
        note: get(noteIndex, 5),
      };
    })
    .filter((i) => i.name.length > 0);
}
