const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Only this device's own pages may use the API: no other website and no other computer. */
export function isAllowed(request: Request): boolean {
  const host = request.headers.get("host") ?? "";
  if (!LOCAL_HOST.test(host)) return false;
  return request.method === "GET" || request.headers.get("origin") === `http://${host}`;
}

export function problem(status: number, code: string, message: string, extra = {}) {
  return Response.json({ code, message, ...extra }, { status });
}

export type Handler<Args extends unknown[]> = (
  request: Request,
  ...args: Args
) => Promise<Response>;

export function guarded<Args extends unknown[]>(handler: Handler<Args>): Handler<Args> {
  return async (request, ...args) =>
    isAllowed(request)
      ? handler(request, ...args)
      : problem(403, "forbidden", "Open the booth on its own screen.");
}
