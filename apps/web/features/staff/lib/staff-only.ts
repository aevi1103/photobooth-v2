import { guarded, type Handler, problem } from "@/lib/guard";
import { isStaff, withSession } from "./staff-auth";

export function staffOnly<Args extends unknown[]>(handler: Handler<Args>): Handler<Args> {
  return guarded(async (request, ...args) =>
    isStaff(request, Date.now())
      ? withSession(await handler(request, ...args), Date.now())
      : problem(401, "signed_out", "Enter the staff PIN."),
  );
}
