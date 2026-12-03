import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, Search, Star } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireOperatorOrRedirect } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 12;
const PAGE_PATH = "/operator/ratings";

export default async function OperatorRatingsPage({
  searchParams,
}: {
  searchParams: Promise<{ participant?: string; voter?: string; page?: string }>;
}) {
  await requireOperatorOrRedirect();

  const query = await searchParams;
  const voterQuery = typeof query.voter === "string" ? query.voter.trim().slice(0, 120) : "";
  const requestedPage = Number(query.page);
  const participants = await prisma.participant.findMany({
    orderBy: { orderNo: "asc" },
    select: { id: true, name: true, orderNo: true },
  });
  const selectedParticipant = participants.find(({ id }) => id === query.participant);
  const where: Prisma.FavoriteVoteWhereInput = {
    participantId: selectedParticipant?.id,
    ratings: { some: {} },
    voter: voterQuery
      ? {
          OR: [
            { name: { contains: voterQuery, mode: "insensitive" } },
            { username: { contains: voterQuery, mode: "insensitive" } },
            { satker: { name: { contains: voterQuery, mode: "insensitive" } } },
          ],
        }
      : undefined,
  };

  const { votes, total, page, pageCount } = await prisma.$transaction(async (tx) => {
    const total = await tx.favoriteVote.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Number.isSafeInteger(requestedPage) ? Math.min(Math.max(requestedPage, 1), pageCount) : 1;
    const votes = await tx.favoriteVote.findMany({
      where,
      orderBy: [{ participant: { orderNo: "asc" } }, { voter: { name: "asc" } }, { voterId: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        voterId: true,
        participantId: true,
        participant: { select: { orderNo: true, name: true } },
        voter: { select: { name: true, username: true, satker: { select: { name: true } } } },
        ratings: {
          orderBy: [{ criterion: { sortOrder: "asc" } }, { criterionId: "asc" }],
          select: {
            rating: true,
            criterion: { select: { id: true, name: true, isActive: true, weight: true } },
          },
        },
      },
    });
    return { votes, total, page, pageCount };
  }, { isolationLevel: "RepeatableRead" });

  function pageLink(targetPage: number) {
    const params = new URLSearchParams({ page: String(targetPage) });
    if (selectedParticipant) params.set("participant", selectedParticipant.id);
    if (voterQuery) params.set("voter", voterQuery);
    return `${PAGE_PATH}?${params}`;
  }

  const firstRow = (page - 1) * PAGE_SIZE + 1;

  return (
    <div className="space-y-5 sm:space-y-6">
      <header>
        <h1 className="page-title">Detail Penilaian</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Lihat bintang yang tersimpan untuk setiap aspek. Pilih peserta yang dinilai atau cari nama pemilih.
        </p>
      </header>

      <Card className="p-4 sm:p-5">
        <form action={PAGE_PATH} method="get" className="grid min-w-0 items-end gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
            Peserta yang dinilai
            <select
              name="participant"
              defaultValue={selectedParticipant?.id ?? ""}
              className="h-11 min-w-0 w-full rounded-xl border border-hairline bg-canvas px-3 text-base font-normal sm:text-sm"
            >
              <option value="">Semua peserta</option>
              {participants.map((participant) => (
                <option value={participant.id} key={participant.id}>
                  #{String(participant.orderNo).padStart(2, "0")} · {participant.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
            Cari pemilih
            <input
              type="search"
              name="voter"
              defaultValue={voterQuery}
              maxLength={120}
              placeholder="Nama, username, atau satuan kerja"
              className="h-11 min-w-0 w-full rounded-xl border border-hairline bg-canvas px-3 text-base font-normal placeholder:text-muted sm:text-sm"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" className="h-11">
              <Search className="size-4" aria-hidden="true" /> Tampilkan
            </Button>
            {(selectedParticipant || voterQuery) && (
              <ButtonLink variant="ghost" href={PAGE_PATH} className="h-11">Reset filter</ButtonLink>
            )}
          </div>
        </form>
      </Card>

      <section className="space-y-3" aria-labelledby="ratings-results">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ratings-results" className="section-title min-w-0">
            {selectedParticipant ? `Penilaian untuk ${selectedParticipant.name}` : "Penilaian tersimpan"}
          </h2>
          {total > 0 && (
            <p className="text-sm tabular-nums text-muted">{firstRow}–{firstRow + votes.length - 1} dari {total} penilaian</p>
          )}
        </div>

        {votes.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted">
            {selectedParticipant || voterQuery ? "Tidak ada penilaian yang cocok dengan filter." : "Belum ada penilaian tersimpan."}
          </Card>
        ) : (
          <ul className="space-y-3">
            {votes.map(({ voterId, participantId, participant, voter, ratings }) => (
              <li key={`${voterId}-${participantId}`}>
                <Card className="p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <h3 className="font-semibold">{voter.name}</h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">@{voter.username} · {voter.satker.name}</p>
                    </div>
                    {!selectedParticipant && (
                      <p className="max-w-full rounded-lg border border-hairline bg-sage px-2.5 py-1 text-xs font-semibold text-action [overflow-wrap:anywhere]">
                        #{String(participant.orderNo).padStart(2, "0")} · {participant.name}
                      </p>
                    )}
                  </div>
                  <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {ratings.map(({ criterion, rating }) => (
                      <div key={criterion.id} className="flex min-w-0 items-start justify-between gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5">
                        <dt className="min-w-0 text-sm leading-snug [overflow-wrap:anywhere]">
                          {criterion.name}
                          {(!criterion.isActive || criterion.weight <= 0) && (
                            <span className="mt-0.5 block text-xs text-muted">Di luar skor saat ini</span>
                          )}
                        </dt>
                        <dd className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-gold-soft px-2 py-1 text-xs font-bold tabular-nums text-gold">
                          <Star className="size-3.5 fill-current" aria-hidden="true" />
                          {rating} bintang
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              </li>
            ))}
          </ul>
        )}

        {pageCount > 1 && (
          <nav className="flex flex-wrap items-center justify-between gap-2 pt-2" aria-label="Halaman penilaian">
            <p className="text-sm text-muted">Halaman {page} dari {pageCount}</p>
            <div className="flex flex-wrap gap-2">
              {page > 1 && (
                <ButtonLink href={pageLink(page - 1)} variant="secondary">
                  <ChevronLeft className="size-4" aria-hidden="true" /> Sebelumnya
                </ButtonLink>
              )}
              {page < pageCount && (
                <ButtonLink href={pageLink(page + 1)} variant="secondary">
                  Berikutnya <ChevronRight className="size-4" aria-hidden="true" />
                </ButtonLink>
              )}
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
