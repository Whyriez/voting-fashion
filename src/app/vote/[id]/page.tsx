import { VoteFormClient } from "@/components/voter/VoteFormClient";

export default async function VotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <VoteFormClient participantId={id} />;
}
