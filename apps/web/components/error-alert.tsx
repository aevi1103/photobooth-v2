import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";

export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertTitle className="text-base">{children}</AlertTitle>
    </Alert>
  );
}
