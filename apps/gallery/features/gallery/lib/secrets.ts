import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** The same as in apps/camera/booth/sharing.py, which makes the links. */
export const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

export const newSecret = () => randomBytes(32).toString("base64url");

export const isToken = (token: string) => /^[\w-]{43}$/.test(token);

export const isSame = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
