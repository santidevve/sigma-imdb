import { PublicListView } from "@/components/PublicListView";

export default async function SharedListPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicListView listId={id} />;
}
