const CLOUDINARY_UPLOAD_MARKER = "/image/upload/";

/**
 * Request a menu-card-sized Cloudinary derivative instead of the original upload.
 * Non-Cloudinary URLs are returned unchanged so manager-entered image URLs keep working.
 */
export function getDishImageUrl(source: string, width: number, height: number): string {
  const trimmedSource = source.trim();
  if (!trimmedSource.includes("res.cloudinary.com") || !trimmedSource.includes(CLOUDINARY_UPLOAD_MARKER)) {
    return trimmedSource;
  }

  const transformation = `f_auto,q_auto,c_fill,g_auto,w_${width},h_${height}`;
  return trimmedSource.replace(CLOUDINARY_UPLOAD_MARKER, `${CLOUDINARY_UPLOAD_MARKER}${transformation}/`);
}
