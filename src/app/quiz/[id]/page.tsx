import { FriendQuizPlayView } from "@/components/FriendQuizPlayView";

export default async function FriendQuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FriendQuizPlayView quizId={id} />;
}
