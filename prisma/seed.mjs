import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_EVENT_NAME, LEGACY_EVENT_NAMES } from "../src/lib/event-brand.mjs";

function loadEnvIfPresent() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvIfPresent();

const prisma = new PrismaClient();

async function main() {
  const operatorUsername = process.env.OPERATOR_USERNAME?.trim() || "operator";
  const operatorPassword = process.env.OPERATOR_PASSWORD || "password123";
  const operatorName = process.env.OPERATOR_NAME?.trim() || "Operator Acara";

  const passwordHash = await bcrypt.hash(operatorPassword, 10);

  await prisma.operator.upsert({
    where: { username: operatorUsername },
    update: {
      name: operatorName,
      passwordHash,
    },
    create: {
      username: operatorUsername,
      name: operatorName,
      passwordHash,
    },
  });

  await prisma.eventSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      eventName: DEFAULT_EVENT_NAME,
      eventSubtitle: "Berikan penilaian Anda untuk setiap peserta",
      votingOpen: false,
      allowEditVote: true,
      maxRating: 10,
      pointBudget: 200,
      registrationOpen: true,
    },
  });

  await prisma.eventSetting.updateMany({
    where: { id: 1, eventName: { in: LEGACY_EVENT_NAMES } },
    data: { eventName: DEFAULT_EVENT_NAME },
  });

  const defaultCriteria = [
    {
      id: "crit_tema_kostum",
      name: "Kesesuaian Tema & Kostum",
      description:
        "Keserasian konsep busana, detail material, dan kesesuaian dengan tema acara",
      weight: 35,
      sortOrder: 1,
      isActive: true,
    },
    {
      id: "crit_catwalk",
      name: "Catwalk & Penguasaan Panggung",
      description: "Ketepatan langkah, postur tubuh, serta penguasaan runway",
      weight: 30,
      sortOrder: 2,
      isActive: true,
    },
    {
      id: "crit_ekspresi",
      name: "Ekspresi & Percaya Diri",
      description:
        "Karisma, tatapan, dan pembawaan diri saat tampil di hadapan penonton",
      weight: 20,
      sortOrder: 3,
      isActive: true,
    },
    {
      id: "crit_kreativitas",
      name: "Kreativitas & Kerapian",
      description:
        "Keunikan rancangan, styling aksesoris, serta kerapian keseluruhan tampilan",
      weight: 15,
      sortOrder: 4,
      isActive: true,
    },
  ];

  for (const criterion of defaultCriteria) {
    await prisma.criterion.upsert({
      where: { id: criterion.id },
      update: {},
      create: criterion,
    });
  }

  const defaultSatkers = [
    {
      id: "satker_bps_prov",
      code: "7500",
      name: "BPS Provinsi",
      isActive: true,
    },
    {
      id: "satker_bps_kota",
      code: "7571",
      name: "BPS Kabupaten/Kota",
      isActive: true,
    },
    {
      id: "satker_tamu",
      code: "UMUM",
      name: "Tamu Undangan / Umum",
      isActive: true,
    },
  ];

  for (const satker of defaultSatkers) {
    await prisma.satker.upsert({
      where: { id: satker.id },
      update: {},
      create: satker,
    });
  }

  if (process.env.SEED_DEMO === "true") {
    const demoParticipants = [
      {
        orderNo: 1,
        name: "Alya Putri",
        category: "Kategori Umum",
        outfitTitle: "Kain Karawo Kontemporer",
        photoUrl: null,
        isActive: true,
        isOnStage: true,
      },
      {
        orderNo: 2,
        name: "Raka Pratama",
        category: "Kategori Umum",
        outfitTitle: "Tenun Modern Monokrom",
        photoUrl: null,
        isActive: true,
        isOnStage: false,
      },
      {
        orderNo: 3,
        name: "Nadia Kusuma",
        category: "Desainer Muda",
        outfitTitle: "Siluet Senja Nusantara",
        photoUrl: null,
        isActive: true,
        isOnStage: false,
      },
    ];

    for (const participant of demoParticipants) {
      await prisma.participant.upsert({
        where: { orderNo: participant.orderNo },
        update: {},
        create: participant,
      });
    }
  }

  console.log("Seed selesai: Operator, EventSetting, Aspek Penilaian, dan Satker siap.");
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
