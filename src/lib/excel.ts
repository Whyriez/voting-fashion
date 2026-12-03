import ExcelJS from "exceljs";

export interface ExcelParticipantRow {
  orderNo: number;
  name: string;
  category: string;
  outfitTitle: string;
  photoUrl: string;
  isActiveLabel: "Ya" | "Tidak";
}

function extractCellString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText
        .map((segment) => segment.text ?? "")
        .join("")
        .trim();
    }
    if ("hyperlink" in value && "text" in value) {
      return String(value.text ?? value.hyperlink ?? "").trim();
    }
    if ("result" in value) {
      return extractCellString(value.result as ExcelJS.CellValue);
    }
    if ("text" in value && value.text !== undefined) {
      return String(value.text).trim();
    }
  }
  return String(value).trim();
}

/**
 * Builds a styled .xlsx workbook buffer for participant templates and exports.
 */
export async function buildParticipantsExcelBuffer(
  rows: ExcelParticipantRow[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Fashion Show Voting BPS";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Daftar Peserta", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "No Urut", key: "orderNo", width: 12 },
    { header: "Nama Peserta", key: "name", width: 30 },
    { header: "Satuan Kerja", key: "category", width: 28 },
    { header: "Nama Busana", key: "outfitTitle", width: 32 },
    { header: "URL Foto", key: "photoUrl", width: 44 },
    { header: "Aktif", key: "isActiveLabel", width: 12 },
  ];

  sheet.autoFilter = `A1:F${Math.max(2, rows.length + 1)}`;

  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF36543E" },
    };
    cell.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      size: 11,
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "left",
    };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FFB8934A" } },
    };
  });

  for (const row of rows) {
    const added = sheet.addRow({
      orderNo: row.orderNo,
      name: row.name,
      category: row.category,
      outfitTitle: row.outfitTitle,
      photoUrl: row.photoUrl,
      isActiveLabel: row.isActiveLabel,
    });
    added.height = 22;
    added.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber === 1 || colNumber === 6 ? "center" : "left",
      };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE6E3DC" } },
      };
    });
  }

  // Excel applies the dropdown to new rows in this range.
  const maxValidationRow = Math.max(500, rows.length + 100);
  for (let rowIdx = 2; rowIdx <= maxValidationRow; rowIdx++) {
    sheet.getCell(`F${rowIdx}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"Ya,Tidak"'],
    };
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Parses an .xlsx buffer into string rows (preserving column positions).
 */
export async function parseParticipantsExcelBuffer(
  buffer: Buffer
): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  const ab = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  );
  await workbook.xlsx.load(ab as unknown as ExcelJS.Buffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const parsedRows: string[][] = [];
  const maxCols = Math.max(sheet.columnCount, 6);

  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let col = 1; col <= maxCols; col++) {
      cells.push(extractCellString(row.getCell(col).value));
    }
    if (cells.some((c) => c.length > 0)) {
      parsedRows.push(cells);
    }
  });

  return parsedRows;
}
