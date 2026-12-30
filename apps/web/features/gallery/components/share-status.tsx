import { Link2Off, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Share } from "../types/sharing";

type Props = {
  share: Share | undefined;
  disabled: boolean;
  onShare: () => void;
  onTurnOff: () => void;
};

const BUTTON = "h-16 px-6 text-xl";

const describe = ({ expires_at, opened }: Share) =>
  `Shared until ${new Date(expires_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · ${opened ? "opened" : "not opened yet"}`;

function TurnOff({ disabled, onTurnOff }: { disabled: boolean; onTurnOff: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <Button
      variant={asking ? "destructive" : "outline"}
      className={BUTTON}
      disabled={disabled}
      onClick={() => (asking ? onTurnOff() : setAsking(true))}
    >
      <Link2Off aria-hidden />
      {asking ? "Press again to turn off" : "Turn off"}
    </Button>
  );
}

export function ShareStatus({ share, disabled, onShare, onTurnOff }: Props) {
  return (
    <>
      {share && <p className="text-lg">{describe(share)}</p>}
      <Button
        variant={share ? "outline" : "default"}
        className={BUTTON}
        disabled={disabled}
        onClick={onShare}
      >
        <Share2 aria-hidden />
        {share ? "New link" : "Share event"}
      </Button>
      {share && <TurnOff disabled={disabled} onTurnOff={onTurnOff} />}
    </>
  );
}
