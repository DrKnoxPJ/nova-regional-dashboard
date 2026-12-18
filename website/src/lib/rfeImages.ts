/**
 * RFE overview and detail pages use NOVA's original regional photographs only.
 * This build-time guard deliberately rejects legacy illustration/duotone assets,
 * so a mistaken image-path edit fails verification instead of shipping.
 */
const APPROVED_RFE_PHOTOS = new Set([
  '/images/rfe-photo-conference-color.webp',
  '/images/rfe-photo-conference-color-alt.jpg',
  '/images/rfe-photo-pitch-event.webp',
  '/images/rfe-photo-workshop.jpg',
  '/images/rfe-photo-rotary-color.webp',
  '/images/rfe-photo-sunsphere-color.webp',
  '/images/rfe-photo-aerospace-towers.webp',
  '/images/rfe-photo-town-courthouse.webp',
  '/images/rfe-photo-pulaski.webp',
  '/images/rfe-photo-region.webp',
  '/images/rfe-photo-tullahoma.webp',
]);

export function assertRfePhoto(src: string, context: string): string {
  if (!APPROVED_RFE_PHOTOS.has(src)) {
    throw new Error(`${context} must use an approved true-tone RFE photograph from the allowlist: ${src}`);
  }
  return src;
}
