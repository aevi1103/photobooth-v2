import { del, issueSignedToken, presignUrl } from "@vercel/blob";

const MAX_BYTES = 20 * 1024 * 1024;
const UPLOAD_MS = 5 * 60 * 1000;

/** Addresses that open the private files for a while, by file name. */
export async function signedAddresses(names: string[], seconds: number) {
  if (!names.length) return new Map<string, string>();
  const validUntil = Date.now() + seconds * 1000;
  const token = await issueSignedToken({ pathname: "*", operations: ["get"], validUntil });
  const signed = names.map(async (pathname): Promise<[string, string]> => {
    const options = { operation: "get", pathname, access: "private", validUntil } as const;
    return [pathname, (await presignUrl(token, options)).presignedUrl];
  });
  return new Map(await Promise.all(signed));
}

/** Where the booth sends one file, past this app: Vercel takes at most 4.5 MB in a request. */
export async function uploadAddress(pathname: string) {
  const limits = {
    pathname,
    allowedContentTypes: ["image/jpeg"],
    maximumSizeInBytes: MAX_BYTES,
    validUntil: Date.now() + UPLOAD_MS,
  };
  const token = await issueSignedToken({ ...limits, operations: ["put"] });
  const { presignedUrl } = await presignUrl(token, {
    ...limits,
    operation: "put",
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
  });
  return presignedUrl;
}

export const deleteFiles = (names: string[]) => del(names);
