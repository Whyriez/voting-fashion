"use client";

import { Crown, Medal } from "lucide-react";
import type { FavoriteRanking } from "@/lib/leaderboard-data";
import styles from "./LeaderboardStage.module.css";

const PODIUM_RANKS = [1, 2, 3] as const;
const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function PodiumPlace({ rank, members }: { rank: (typeof PODIUM_RANKS)[number]; members: FavoriteRanking[] }) {
  const RankIcon = rank === 1 ? Crown : Medal;
  const shared = members.length > 1;

  return (
    <section className={styles.podiumSlot} data-rank={rank} data-shared={shared}
      aria-label={`Juara ${rank}${shared ? " bersama" : ""}`}>
      <div className={styles.podiumPeople}>
        <p className={styles.placeLabel}>
          <RankIcon aria-hidden="true" />
          <span>Juara {rank}</span>
          {shared && <span className={styles.podiumTieTag}>Seri</span>}
        </p>
        <ul className={styles.podiumNames} aria-label={`Peserta juara ${rank}`}>
          {members.map((participant) => (
            <li className={styles.podiumIdentity} key={participant.participantId}>
              <h3>{participant.name}</h3>
              <p className={styles.podiumMeta}>
                No. {String(participant.orderNo).padStart(2, "0")}
                {participant.category && <span> · {participant.category}</span>}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.pedestal}>
        <span className={styles.pedestalRank} aria-hidden="true">{rank}</span>
        <p className={styles.pedestalScore}>
          <span>Skor</span>
          <strong className="tabular-nums">{scoreFormat.format(members[0].weightedTotalScore)}</strong>
        </p>
      </div>
    </section>
  );
}

export function WinnerPodium({ standings }: { standings: FavoriteRanking[] }) {
  return (
    <div className={styles.podiumStage} aria-label="Podium 3 besar">
      {PODIUM_RANKS.map((rank) => {
        const members = standings.filter((participant) => participant.rank === rank);
        return members.length > 0 && <PodiumPlace key={rank} rank={rank} members={members} />;
      })}
    </div>
  );
}
