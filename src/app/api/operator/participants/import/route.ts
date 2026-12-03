import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { parseCsvText } from "@/lib/csv";
import { parseParticipantsExcelBuffer } from "@/lib/excel";
import { prisma } from "@/lib/prisma";
import { participantCreateSchema } from "@/lib/validators";

const MAX_IMPORT_BYTES = 4 * 1024 * 1024; // 4MB

type HeaderKey =
  | "orderNo"
  | "name"
  | "category"
  | "outfitTitle"
  | "photoUrl"
  | "isActive";

const HEADER_ALIASES: Record<string, HeaderKey> = {
  "no urut": "orderNo",
  no: "orderNo",
  nomor: "orderNo",
  "nomor urut": "orderNo",
  orderno: "orderNo",
  order_no: "orderNo",
  "nama peserta": "name",
  nama: "name",
  peserta: "name",
  name: "name",
  kategori: "category",
  asal: "category",
  satker: "category",
  "satuan kerja": "category",
  category: "category",
  "nama busana": "outfitTitle",
  busana: "outfitTitle",
  tema: "outfitTitle",
  "tema busana": "outfitTitle",
  outfittitle: "outfitTitle",
  outfit_title: "outfitTitle",
  "url foto": "photoUrl",
  foto: "photoUrl",
  photo: "photoUrl",
  photourl: "photoUrl",
  photo_url: "photoUrl",
  aktif: "isActive",
  status: "isActive",
  isactive: "isActive",
  is_active: "isActive",
};

function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseBooleanCell(raw: string | undefined): boolean | null {
  if (!raw || raw.trim() === "") return true;
  const val = raw.trim().toLowerCase();
  if (["ya", "yes", "true", "1", "aktif", "active"].includes(val)) return true;
  if (["tidak", "no", "false", "0", "nonaktif", "inactive"].includes(val)) {
    return false;
  }
  return null;
}

function isZipMagicHeader(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

export async function POST(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const modeRaw = formData.get("mode");
    const mode = modeRaw === "skip" ? "skip" : "upsert";

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx) atau CSV tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_IMPORT_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 4 MB dan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const lowerName = file.name.toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());
    const isExcel =
      lowerName.endsWith(".xlsx") ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
      isZipMagicHeader(buffer);
    const isCsv =
      lowerName.endsWith(".csv") ||
      file.type === "text/csv" ||
      file.type === "application/csv" ||
      file.type === "text/plain";

    if (!isExcel && !isCsv) {
      return NextResponse.json(
        { error: "Format file harus berupa Excel (.xlsx) atau CSV (.csv)." },
        { status: 400 }
      );
    }

    const rows = isExcel
      ? await parseParticipantsExcelBuffer(buffer)
      : parseCsvText(buffer.toString("utf8"));

    if (rows.length < 2) {
      return NextResponse.json(
        {
          error:
            "File harus memiliki baris header dan minimal 1 baris data peserta.",
        },
        { status: 400 }
      );
    }

    const headerRow = rows[0];
    const colIndex: Partial<Record<HeaderKey, number>> = {};

    headerRow.forEach((cell, idx) => {
      const mapped = HEADER_ALIASES[normalizeHeader(cell)];
      if (mapped && colIndex[mapped] === undefined) {
        colIndex[mapped] = idx;
      }
    });

    if (colIndex.orderNo === undefined || colIndex.name === undefined) {
      return NextResponse.json(
        {
          error:
            'Header tabel wajib memiliki kolom "No Urut" dan "Nama Peserta". Unduh template Excel (.xlsx) untuk format yang sesuai.',
        },
        { status: 400 }
      );
    }

    const rowErrors: Array<{ row: number; message: string }> = [];
    const seenOrderNos = new Set<number>();
    const validParticipants: Array<{
      orderNo: number;
      name: string;
      category: string | null;
      outfitTitle: string | null;
      photoUrl: string | null;
      isActive: boolean;
    }> = [];

    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i];
      const rowNumber = i + 1;

      const rawOrderNo = cells[colIndex.orderNo] ?? "";
      const rawName = cells[colIndex.name] ?? "";
      const rawCategory =
        colIndex.category !== undefined ? cells[colIndex.category] ?? "" : "";
      const rawOutfitTitle =
        colIndex.outfitTitle !== undefined
          ? cells[colIndex.outfitTitle] ?? ""
          : "";
      const rawPhotoUrl =
        colIndex.photoUrl !== undefined ? cells[colIndex.photoUrl] ?? "" : "";
      const rawIsActive =
        colIndex.isActive !== undefined ? cells[colIndex.isActive] : undefined;

      const parsedActive = parseBooleanCell(rawIsActive);
      if (parsedActive === null) {
        rowErrors.push({
          row: rowNumber,
          message: `Nilai kolom Aktif "${rawIsActive}" tidak dikenali (gunakan Ya atau Tidak).`,
        });
        continue;
      }

      const parsed = participantCreateSchema.safeParse({
        orderNo: rawOrderNo,
        name: rawName,
        category: rawCategory,
        outfitTitle: rawOutfitTitle,
        photoUrl: rawPhotoUrl,
        isActive: parsedActive,
        isOnStage: false,
      });

      if (!parsed.success) {
        rowErrors.push({
          row: rowNumber,
          message: parsed.error.issues[0]?.message || "Data baris tidak valid.",
        });
        continue;
      }

      if (seenOrderNos.has(parsed.data.orderNo)) {
        rowErrors.push({
          row: rowNumber,
          message: `Nomor urut #${parsed.data.orderNo} duplikat di dalam file.`,
        });
        continue;
      }

      seenOrderNos.add(parsed.data.orderNo);
      validParticipants.push({
        orderNo: parsed.data.orderNo,
        name: parsed.data.name,
        category: parsed.data.category,
        outfitTitle: parsed.data.outfitTitle,
        photoUrl: parsed.data.photoUrl,
        isActive: parsed.data.isActive,
      });
    }

    if (rowErrors.length > 0) {
      return NextResponse.json(
        {
          error: `Terdapat ${rowErrors.length} baris yang gagal validasi. Tidak ada data yang disimpan.`,
          rowErrors: rowErrors.slice(0, 20),
        },
        { status: 400 }
      );
    }

    const summary = await prisma.$transaction(async (tx) => {
      const existingRows = await tx.participant.findMany({
        where: {
          orderNo: { in: validParticipants.map((p) => p.orderNo) },
        },
        select: { orderNo: true },
      });
      const existingSet = new Set(existingRows.map((r) => r.orderNo));

      let created = 0;
      let updated = 0;
      let skipped = 0;

      for (const item of validParticipants) {
        const exists = existingSet.has(item.orderNo);
        if (exists) {
          if (mode === "skip") {
            skipped += 1;
            continue;
          }
          await tx.participant.update({
            where: { orderNo: item.orderNo },
            data: {
              name: item.name,
              category: item.category,
              outfitTitle: item.outfitTitle,
              photoUrl: colIndex.photoUrl === undefined ? undefined : item.photoUrl,
              isActive: item.isActive,
            },
          });
          updated += 1;
        } else {
          await tx.participant.create({
            data: {
              orderNo: item.orderNo,
              name: item.name,
              category: item.category,
              outfitTitle: item.outfitTitle,
              photoUrl: item.photoUrl,
              isActive: item.isActive,
              isOnStage: false,
            },
          });
          created += 1;
        }
      }

      return {
        totalRows: validParticipants.length,
        created,
        updated,
        skipped,
      };
    });

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error("Import participants error:", error);
    return NextResponse.json(
      { error: "Gagal mengimpor file peserta. Pastikan file .xlsx tidak rusak." },
      { status: 500 }
    );
  }
}
