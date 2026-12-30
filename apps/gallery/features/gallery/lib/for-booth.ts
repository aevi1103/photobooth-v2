import { isSame } from "./secrets";

/** What the booth sent is wrong, so sending it again does not help. */
const isBadRequest = (error: unknown) =>
  error instanceof SyntaxError ||
  (error instanceof Error && "code" in error && /^2[23]/.test(String(error.code))); // PostgreSQL: bad data, broken rule

/** Only the booth has BOOTH_KEY. */
export const forBooth =
  (handle: (request: Request) => Promise<unknown>) =>
  async (request: Request): Promise<Response> => {
    const key = process.env.BOOTH_KEY;
    if (!key || !isSame(request.headers.get("authorization") ?? "", `Bearer ${key}`)) {
      return new Response(null, { status: 401 });
    }
    try {
      const answer = await handle(request);
      return answer instanceof Response ? answer : Response.json(answer ?? null);
    } catch (error) {
      if (!isBadRequest(error)) throw error;
      return new Response(String(error), { status: 400 });
    }
  };
