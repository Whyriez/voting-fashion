import { z } from "zod";

export function isValidPhotoUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/uploads/")) {
    return !trimmed.includes("..") && !trimmed.includes("\\");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      return val.length > 0 ? val : null;
    });

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi").max(64),
  password: z.string().min(1, "Password wajib diisi").max(128),
});

export const eventSettingsUpdateSchema = z
  .object({
    eventName: z
      .string()
      .trim()
      .min(2, "Nama acara minimal 2 karakter")
      .max(120, "Nama acara maksimal 120 karakter")
      .optional(),
    eventSubtitle: z
      .string()
      .trim()
      .min(1, "Subjudul acara tidak boleh kosong")
      .max(200, "Subjudul acara maksimal 200 karakter")
      .optional(),
    votingOpen: z.boolean().optional(),
    allowEditVote: z.boolean().optional(),
    maxRating: z.coerce.number().int().min(2).max(10).optional(),
    pointBudget: z.coerce
      .number()
      .int("Saldo poin harus berupa bilangan bulat")
      .min(1, "Saldo poin minimal 1")
      .max(1_000_000, "Saldo poin terlalu besar")
      .optional(),
    registrationOpen: z.boolean().optional(),
    registrationStartAt: z
      .string()
      .datetime({ message: "Format waktu mulai registrasi tidak valid" })
      .nullable()
      .optional(),
    registrationEndAt: z
      .string()
      .datetime({ message: "Format batas akhir registrasi tidak valid" })
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (data.registrationStartAt && data.registrationEndAt) {
        return new Date(data.registrationEndAt) > new Date(data.registrationStartAt);
      }
      return true;
    },
    {
      message: "Batas akhir registrasi harus lebih lambat dari waktu mulai registrasi.",
      path: ["registrationEndAt"],
    }
  );

export const satkerCreateSchema = z.object({
  code: optionalTrimmedString(20),
  name: z
    .string()
    .trim()
    .min(2, "Nama satuan kerja minimal 2 karakter")
    .max(120, "Nama satuan kerja maksimal 120 karakter"),
  isActive: z.boolean().optional().default(true),
});

export const satkerUpdateSchema = z.object({
  code: optionalTrimmedString(20),
  name: z
    .string()
    .trim()
    .min(2, "Nama satuan kerja minimal 2 karakter")
    .max(120, "Nama satuan kerja maksimal 120 karakter")
    .optional(),
  isActive: z.boolean().optional(),
});

export const voterRegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(100, "Nama lengkap maksimal 100 karakter"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username minimal 3 karakter")
    .max(32, "Username maksimal 32 karakter")
    .regex(
      /^[a-z0-9._-]+$/,
      "Username hanya boleh huruf kecil, angka, titik (.), underscore (_), atau strip (-)"
    ),
  satkerId: z.string().trim().min(1, "Satuan kerja wajib dipilih"),
  password: z
    .string()
    .min(6, "Password minimal 6 karakter")
    .max(128, "Password maksimal 128 karakter"),
});

export const voterLoginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Username wajib diisi").max(64),
  password: z.string().min(1, "Password wajib diisi").max(128),
});

export const resetVotesSchema = z.object({
  confirmation: z.literal("RESET VOTING", {
    errorMap: () => ({ message: 'Ketik persis "RESET VOTING" untuk konfirmasi.' }),
  }),
});

const photoUrlSchema = z
  .string()
  .trim()
  .max(500, "URL foto terlalu panjang")
  .optional()
  .nullable()
  .refine((val) => !val || isValidPhotoUrl(val), {
    message: "URL foto harus diawali http://, https://, atau path /uploads/ yang valid.",
  })
  .transform((val) => {
    if (!val || val.trim() === "") return null;
    return val.trim();
  });

export const participantCreateSchema = z.object({
  orderNo: z.coerce
    .number()
    .int("Nomor urut harus berupa bilangan bulat")
    .min(1, "Nomor urut minimal 1")
    .max(9999, "Nomor urut maksimal 9999"),
  name: z
    .string()
    .trim()
    .min(2, "Nama peserta minimal 2 karakter")
    .max(120, "Nama peserta maksimal 120 karakter"),
  category: optionalTrimmedString(80),
  outfitTitle: optionalTrimmedString(140),
  photoUrl: photoUrlSchema,
  isActive: z.boolean().optional().default(true),
  isOnStage: z.boolean().optional().default(false),
});

export const participantUpdateSchema = z.object({
  orderNo: z.coerce
    .number()
    .int("Nomor urut harus berupa bilangan bulat")
    .min(1, "Nomor urut minimal 1")
    .max(9999, "Nomor urut maksimal 9999")
    .optional(),
  name: z
    .string()
    .trim()
    .min(2, "Nama peserta minimal 2 karakter")
    .max(120, "Nama peserta maksimal 120 karakter")
    .optional(),
  category: optionalTrimmedString(80),
  outfitTitle: optionalTrimmedString(140),
  photoUrl: photoUrlSchema,
  isActive: z.boolean().optional(),
  isOnStage: z.boolean().optional(),
});

export const criterionCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama aspek minimal 2 karakter")
    .max(100, "Nama aspek maksimal 100 karakter"),
  description: optionalTrimmedString(240),
  weight: z.coerce
    .number()
    .positive("Bobot harus lebih besar dari 0")
    .max(1000, "Bobot terlalu besar"),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const criterionUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama aspek minimal 2 karakter")
    .max(100, "Nama aspek maksimal 100 karakter")
    .optional(),
  description: optionalTrimmedString(240),
  weight: z.coerce
    .number()
    .positive("Bobot harus lebih besar dari 0")
    .max(1000, "Bobot terlalu besar")
    .optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export function createVoteSubmitSchema(maxRating: number) {
  const safeMax = Number.isInteger(maxRating) && maxRating >= 2 ? maxRating : 10;
  return z.object({
    participantId: z.string().trim().min(1, "ID peserta wajib diisi"),
    ratings: z
      .array(
        z.object({
          criterionId: z.string().trim().min(1, "ID aspek wajib diisi"),
          rating: z
            .number()
            .int("Poin harus berupa bilangan bulat")
            .min(0, "Poin minimal 0")
            .max(safeMax, `Poin maksimal ${safeMax}`),
        })
      )
      .min(1, "Minimal 1 aspek harus dinilai"),
    deviceHash: z.string().trim().max(128).optional(),
  });
}

export const voteSubmitSchema = createVoteSubmitSchema(10);

export const operatorResetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(6, "Password baru minimal 6 karakter")
    .max(128, "Password baru maksimal 128 karakter"),
});
