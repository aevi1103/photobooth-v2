export type Refused = "signed-out" | { refusal: string };

export const isRefused = (answer: unknown): answer is Refused =>
  answer === "signed-out" || (typeof answer === "object" && answer !== null && "refusal" in answer);

/** The answer's JSON, null if it has none, or why it was refused. */
export async function staffRequest<T>(
  path: string,
  method = "GET",
  body?: object,
): Promise<T | Refused> {
  const response = await fetch(`/api/staff/${path}`, {
    method,
    body: body && JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 401) return "signed-out";
  const answer = await response?.json().catch(() => null);
  if (response?.ok) return answer ?? null;
  return { refusal: answer?.message ?? "The booth is not answering. Try again." };
}
