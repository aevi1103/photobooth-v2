export async function loadPhoto(path: string, options?: ImageBitmapOptions) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  return createImageBitmap(await response.blob(), options);
}
