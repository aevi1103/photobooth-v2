import { Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LinkCode({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  return (
    <div className="grid justify-items-center gap-4">
      <QRCodeSVG value={url} size={320} marginSize={4} title="QR code of the link" />
      <div className="flex w-full gap-3">
        <Input
          readOnly
          aria-label="Link"
          value={url}
          className="h-16 text-lg select-text"
          onFocus={(event) => event.target.select()}
        />
        <Button variant="secondary" className="h-16 px-6 text-xl" onClick={copy}>
          <Copy aria-hidden />
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
    </div>
  );
}
