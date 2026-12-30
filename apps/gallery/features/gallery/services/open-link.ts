"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { newSecret } from "../lib/secrets";
import { claimLink } from "./links";

export async function openLink(token: string) {
  const device = newSecret();
  const claimed = await claimLink(token, device);
  if (claimed) {
    (await cookies()).set("device", device, {
      path: `/g/${token}`,
      expires: claimed.expires,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
  redirect(`/g/${encodeURIComponent(token)}`);
}
