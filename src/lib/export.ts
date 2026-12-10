import {
  MONTHS_2027,
  calcQuarter,
  departmentGroup,
  isBudgetIncludedStatus,
  itemAllocationMonths,
  type ProgramRecord,
  type RabItem,
} from '../shared/planning.ts';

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

function buildXlsxBlob(rows: Array<Array<string | number>>): Blob {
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

  const entries: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${ct}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${doc}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${ss}" xmlns:r="${doc}"><sheets><sheet name="Anggaran 2027" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${doc}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${ss}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="18" width="22" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:R${rows.length}"/></worksheet>`,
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

export function downloadRabCsvTemplate(): void {
  const csv = 'Uraian,Kategori,Qty,Satuan,Harga,Catatan\nHonor Narasumber,Training,2,sesi,2500000,Contoh item RAB';
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.href = url;
  a.download = 'template-rab-wmcenter-2027.csv';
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
  const text = await file.text();
  const lines = text.replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1);
  return lines
    .map((line) => {
      const cols = (line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g) || []).map((v) =>
        v.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"').trim(),
      );
      return {
        name: cols[0] || '',
        category: allowedCategories.includes(cols[1]) ? cols[1] : allowedCategories[0] || 'Operasional',
        allocation: 'Sekali saja' as const,
        month: defaultMonth || '2027-01',
        qty: Math.max(1, Number(cols[2]) || 1),
        unit: cols[3] || 'paket',
        unitPrice: Math.max(0, Number(cols[4]) || 0),
        note: cols[5] || '',
      };
    })
    .filter((i) => i.name.length > 0);
}
