export type TicketXlsxRow = {
  id: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  createdByFullName: string;
  createdAt: Date;
  updatedAt: Date;
};

type TicketXlsxColumn = {
  key: keyof TicketXlsxRow;
  header: string;
  width: number;
};

type ZipEntry = {
  path: string;
  content: string | Buffer;
};

const BODY_STYLE_ID = 2;
const DATE_STYLE_ID = 3;
const STATUS_NEW_STYLE_ID = 4;
const STATUS_IN_PROGRESS_STYLE_ID = 5;
const STATUS_RESOLVED_STYLE_ID = 6;
const PRIORITY_HIGH_STYLE_ID = 7;
const PRIORITY_URGENT_STYLE_ID = 8;
const EXCEL_EPOCH_OFFSET = 25569;
const MILLISECONDS_PER_DAY = 86_400_000;
const REPORT_TIME_ZONE = 'America/Bogota';

const COLUMNS: TicketXlsxColumn[] = [
  { key: 'id', header: 'ID', width: 38 },
  { key: 'subject', header: 'Asunto', width: 30 },
  { key: 'description', header: 'Descripci\u00f3n', width: 64 },
  { key: 'category', header: 'Categor\u00eda', width: 16 },
  { key: 'priority', header: 'Prioridad', width: 14 },
  { key: 'status', header: 'Estado', width: 16 },
  { key: 'createdByFullName', header: 'Creador', width: 24 },
  { key: 'createdAt', header: 'Creado', width: 20 },
  { key: 'updatedAt', header: 'Actualizado', width: 20 },
];

const DATE_PART_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: REPORT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const CRC32_TABLE = createCrc32Table();

export function createTicketsXlsxWorkbook(rows: TicketXlsxRow[]): Buffer {
  const createdAt = new Date();

  return createZip([
    {
      path: '[Content_Types].xml',
      content: buildContentTypesXml(),
    },
    {
      path: '_rels/.rels',
      content: buildRootRelationshipsXml(),
    },
    {
      path: 'docProps/app.xml',
      content: buildAppPropertiesXml(),
    },
    {
      path: 'docProps/core.xml',
      content: buildCorePropertiesXml(createdAt),
    },
    {
      path: 'xl/workbook.xml',
      content: buildWorkbookXml(),
    },
    {
      path: 'xl/_rels/workbook.xml.rels',
      content: buildWorkbookRelationshipsXml(),
    },
    {
      path: 'xl/styles.xml',
      content: buildStylesXml(),
    },
    {
      path: 'xl/worksheets/sheet1.xml',
      content: buildWorksheetXml(rows),
    },
  ]);
}

function buildWorksheetXml(rows: TicketXlsxRow[]): string {
  const lastColumn = columnName(COLUMNS.length);
  const lastRow = Math.max(rows.length + 1, 1);
  const range = `A1:${lastColumn}${lastRow}`;
  const headerRow = buildHeaderRow();
  const dataRows = rows
    .map((row, index) => buildDataRow(row, index + 2))
    .join('');

  return [
    xmlDeclaration(),
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`,
    `<dimension ref="${range}"/>`,
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews>`,
    buildColumnsXml(),
    `<sheetData>${headerRow}${dataRows}</sheetData>`,
    `<autoFilter ref="${range}"/>`,
    `<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>`,
    `</worksheet>`,
  ].join('');
}

function buildHeaderRow(): string {
  const cells = COLUMNS.map((column, index) =>
    buildTextCell(`${columnName(index + 1)}1`, column.header, 1),
  ).join('');

  return `<row r="1" ht="24" customHeight="1">${cells}</row>`;
}

function buildDataRow(row: TicketXlsxRow, rowIndex: number): string {
  const cells = COLUMNS.map((column, index) => {
    const cellReference = `${columnName(index + 1)}${rowIndex}`;
    const value = row[column.key];

    if (value instanceof Date) {
      return buildDateCell(cellReference, value);
    }

    return buildTextCell(
      cellReference,
      value,
      getTextCellStyleId(column.key, value),
    );
  }).join('');

  return `<row r="${rowIndex}">${cells}</row>`;
}

function buildColumnsXml(): string {
  const columns = COLUMNS.map(
    (column, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${column.width}" customWidth="1"/>`,
  ).join('');

  return `<cols>${columns}</cols>`;
}

function getTextCellStyleId(key: keyof TicketXlsxRow, value: string): number {
  if (key === 'status') {
    if (value === 'Nuevo') {
      return STATUS_NEW_STYLE_ID;
    }

    if (value === 'En proceso') {
      return STATUS_IN_PROGRESS_STYLE_ID;
    }

    if (value === 'Resuelto') {
      return STATUS_RESOLVED_STYLE_ID;
    }
  }

  if (key === 'priority') {
    if (value === 'Alta') {
      return PRIORITY_HIGH_STYLE_ID;
    }

    if (value === 'Urgente') {
      return PRIORITY_URGENT_STYLE_ID;
    }
  }

  return BODY_STYLE_ID;
}

function buildTextCell(
  reference: string,
  value: string,
  styleId: number,
): string {
  const text = sanitizeXmlText(value);
  const preserveSpace = /^\s|\s$/.test(text) ? ' xml:space="preserve"' : '';

  return `<c r="${reference}" t="inlineStr" s="${styleId}"><is><t${preserveSpace}>${escapeXml(text)}</t></is></c>`;
}

function buildDateCell(reference: string, value: Date): string {
  return `<c r="${reference}" s="${DATE_STYLE_ID}"><v>${formatExcelDateSerial(value)}</v></c>`;
}

function formatExcelDateSerial(date: Date): string {
  return dateToExcelSerial(date)
    .toFixed(10)
    .replace(/0+$/, '')
    .replace(/\.$/, '');
}

function dateToExcelSerial(date: Date): number {
  const partsByType: Record<string, string> = {};

  for (const part of DATE_PART_FORMATTER.formatToParts(date)) {
    if (part.type !== 'literal') {
      partsByType[part.type] = part.value;
    }
  }

  const utcMilliseconds = Date.UTC(
    Number(partsByType.year),
    Number(partsByType.month) - 1,
    Number(partsByType.day),
    Number(partsByType.hour),
    Number(partsByType.minute),
    Number(partsByType.second),
  );

  return utcMilliseconds / MILLISECONDS_PER_DAY + EXCEL_EPOCH_OFFSET;
}

function buildStylesXml(): string {
  return [
    xmlDeclaration(),
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`,
    `<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts>`,
    `<fonts count="3">`,
    `<font><sz val="11"/><color theme="1"/><name val="Aptos Narrow"/><family val="2"/></font>`,
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/><family val="2"/></font>`,
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/><family val="2"/></font>`,
    `</fonts>`,
    `<fills count="8">`,
    `<fill><patternFill patternType="none"/></fill>`,
    `<fill><patternFill patternType="gray125"/></fill>`,
    solidFill('FF2563EB'),
    solidFill('FFEFF6FF'),
    solidFill('FFFFF7ED'),
    solidFill('FFECFDF5'),
    solidFill('FFFFF1F2'),
    solidFill('FFDC2626'),
    `</fills>`,
    `<borders count="2">`,
    `<border><left/><right/><top/><bottom/><diagonal/></border>`,
    `<border><left style="thin"><color rgb="FFE5E7EB"/></left><right style="thin"><color rgb="FFE5E7EB"/></right><top style="thin"><color rgb="FFE5E7EB"/></top><bottom style="thin"><color rgb="FFE5E7EB"/></bottom><diagonal/></border>`,
    `</borders>`,
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`,
    `<cellXfs count="9">`,
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`,
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>`,
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment vertical="top"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="2" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `</cellXfs>`,
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>`,
    `<dxfs count="0"/>`,
    `<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleMedium9"/>`,
    `</styleSheet>`,
  ].join('');
}

function solidFill(rgb: string): string {
  return `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
}

function buildContentTypesXml(): string {
  return [
    xmlDeclaration(),
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`,
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
    `<Default Extension="xml" ContentType="application/xml"/>`,
    `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>`,
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>`,
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
    `</Types>`,
  ].join('');
}

function buildRootRelationshipsXml(): string {
  return [
    xmlDeclaration(),
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>`,
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`,
    `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>`,
    `</Relationships>`,
  ].join('');
}

function buildWorkbookXml(): string {
  return [
    xmlDeclaration(),
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`,
    `<sheets><sheet name="Tickets" sheetId="1" r:id="rId1"/></sheets>`,
    `</workbook>`,
  ].join('');
}

function buildWorkbookRelationshipsXml(): string {
  return [
    xmlDeclaration(),
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>`,
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    `</Relationships>`,
  ].join('');
}

function buildAppPropertiesXml(): string {
  return [
    xmlDeclaration(),
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">`,
    `<Application>Mesa de Ayuda TI</Application>`,
    `</Properties>`,
  ].join('');
}

function buildCorePropertiesXml(createdAt: Date): string {
  const timestamp = createdAt.toISOString();

  return [
    xmlDeclaration(),
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`,
    `<dc:title>Tickets</dc:title>`,
    `<dc:creator>Mesa de Ayuda TI</dc:creator>`,
    `<cp:lastModifiedBy>Mesa de Ayuda TI</cp:lastModifiedBy>`,
    `<dcterms:created xsi:type="dcterms:W3CDTF">${timestamp}</dcterms:created>`,
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${timestamp}</dcterms:modified>`,
    `</cp:coreProperties>`,
  ].join('');
}

function createZip(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralDirectoryParts: Buffer[] = [];
  let offset = 0;
  const dosDateTime = getDosDateTime(new Date());

  for (const entry of entries) {
    const nameBuffer = Buffer.from(entry.path, 'utf8');
    const dataBuffer = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, 'utf8');
    const checksum = crc32(dataBuffer);
    const localHeader = buildLocalFileHeader(
      nameBuffer,
      dataBuffer,
      checksum,
      dosDateTime,
    );
    const centralDirectoryHeader = buildCentralDirectoryHeader(
      nameBuffer,
      dataBuffer,
      checksum,
      dosDateTime,
      offset,
    );

    localParts.push(localHeader, nameBuffer, dataBuffer);
    centralDirectoryParts.push(centralDirectoryHeader, nameBuffer);
    offset += localHeader.length + nameBuffer.length + dataBuffer.length;
  }

  const centralDirectoryOffset = offset;
  const centralDirectory = Buffer.concat(centralDirectoryParts);
  const endRecord = buildEndOfCentralDirectoryRecord(
    entries.length,
    centralDirectory.length,
    centralDirectoryOffset,
  );

  return Buffer.concat([...localParts, centralDirectory, endRecord]);
}

function buildLocalFileHeader(
  nameBuffer: Buffer,
  dataBuffer: Buffer,
  checksum: number,
  dosDateTime: { date: number; time: number },
): Buffer {
  const header = Buffer.alloc(30);

  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(0, 8);
  header.writeUInt16LE(dosDateTime.time, 10);
  header.writeUInt16LE(dosDateTime.date, 12);
  header.writeUInt32LE(checksum, 14);
  header.writeUInt32LE(dataBuffer.length, 18);
  header.writeUInt32LE(dataBuffer.length, 22);
  header.writeUInt16LE(nameBuffer.length, 26);
  header.writeUInt16LE(0, 28);

  return header;
}

function buildCentralDirectoryHeader(
  nameBuffer: Buffer,
  dataBuffer: Buffer,
  checksum: number,
  dosDateTime: { date: number; time: number },
  localHeaderOffset: number,
): Buffer {
  const header = Buffer.alloc(46);

  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(20, 6);
  header.writeUInt16LE(0x0800, 8);
  header.writeUInt16LE(0, 10);
  header.writeUInt16LE(dosDateTime.time, 12);
  header.writeUInt16LE(dosDateTime.date, 14);
  header.writeUInt32LE(checksum, 16);
  header.writeUInt32LE(dataBuffer.length, 20);
  header.writeUInt32LE(dataBuffer.length, 24);
  header.writeUInt16LE(nameBuffer.length, 28);
  header.writeUInt16LE(0, 30);
  header.writeUInt16LE(0, 32);
  header.writeUInt16LE(0, 34);
  header.writeUInt16LE(0, 36);
  header.writeUInt32LE(0, 38);
  header.writeUInt32LE(localHeaderOffset, 42);

  return header;
}

function buildEndOfCentralDirectoryRecord(
  entryCount: number,
  centralDirectorySize: number,
  centralDirectoryOffset: number,
): Buffer {
  const record = Buffer.alloc(22);

  record.writeUInt32LE(0x06054b50, 0);
  record.writeUInt16LE(0, 4);
  record.writeUInt16LE(0, 6);
  record.writeUInt16LE(entryCount, 8);
  record.writeUInt16LE(entryCount, 10);
  record.writeUInt32LE(centralDirectorySize, 12);
  record.writeUInt32LE(centralDirectoryOffset, 16);
  record.writeUInt16LE(0, 20);

  return record;
}

function getDosDateTime(date: Date): { date: number; time: number } {
  const year = Math.max(date.getFullYear(), 1980);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  return {
    date: ((year - 1980) << 9) | (month << 5) | day,
    time: (hours << 11) | (minutes << 5) | seconds,
  };
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ byte) & 0xff];
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function createCrc32Table(): number[] {
  const table: number[] = [];

  for (let index = 0; index < 256; index += 1) {
    let value = index;

    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }

    table[index] = value >>> 0;
  }

  return table;
}

function columnName(index: number): string {
  let columnIndex = index;
  let name = '';

  while (columnIndex > 0) {
    const remainder = (columnIndex - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    columnIndex = Math.floor((columnIndex - 1) / 26);
  }

  return name;
}

function sanitizeXmlText(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);

      return code === 9 || code === 10 || code === 13 || code >= 32;
    })
    .join('');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xmlDeclaration(): string {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
}
