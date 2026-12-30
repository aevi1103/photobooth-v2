import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";

export function GuestCode({ url, onDone }: { url: string; onDone: () => void }) {
  return (
    <div className="flex flex-col items-center gap-6">
      <QRCodeSVG value={url} size={320} marginSize={4} title="QR code of your photo" />
      <p className="text-2xl font-medium text-balance">
        Scan to get your photo. The link works for 24 hours after you open it.
      </p>
      <Button size="touch" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
