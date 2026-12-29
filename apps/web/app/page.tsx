import { Booth } from "@/features/booth/components/booth";
import { readGuestSettings } from "@/features/booth/services/read-guest-settings";

export default async function Page() {
  return <Booth initialSettings={await readGuestSettings()} />;
}
