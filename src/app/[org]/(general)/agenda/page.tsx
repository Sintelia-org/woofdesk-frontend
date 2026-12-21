import { redirect } from "next/navigation";

// The Agenda view was merged into Turnos (same cards); kept so existing links
// and bookmarks still land on the appointments.
export default async function LegacyAgendaPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  redirect(`/${encodeURIComponent(org)}/turnos`);
}
