import { guarded, type Handler, problem } from "@/lib/guard";
import { isStaff } from "./staff-auth";

export function staffOnly<Args extends unknown[]>(handler: Handler<Args>): Handler<Args> {
  return guarded(async (request, ...args) =>
    isStaff(request, Date.now())
      ? handler(request, ...args)
      : problem(401, "signed_out", "Enter the staff PIN."),
  );
}
