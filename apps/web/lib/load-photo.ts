export async function loadPhoto(path: string, options?: ImageBitmapOptions, init?: RequestInit) {
  const response = await fetch(path, init);
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  return createImageBitmap(await response.blob(), options);
}
