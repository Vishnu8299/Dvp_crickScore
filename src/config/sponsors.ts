import type { SponsorAd } from '../types';

export const DEFAULT_SPONSORS: SponsorAd[] = [
  {
    id: 'sponsor-sathish-mobiles',
    name: 'Sathish Mobiles',
    label: 'Powered By',
    tagline:
      'Your Ultimate Mobile Destination! Smartphones • Deals • Accessories',
    imageUrl: '/sponsors/sathish-mobiles.jpg',
    handle: '@sathishmobilesvgr',
    order: 1,
  },
  {
    id: 'sponsor-vidya-sagar',
    name: 'Vidya Sagar',
    label: 'Match Sponsor',
    tagline: 'Official DVPPL Tournament Partner',
    order: 2,
  },
  {
    id: 'sponsor-satish',
    name: 'Satish',
    label: 'Tournament Sponsor',
    tagline: 'Supporting Village Cricket',
    order: 3,
  },
];

export function sortSponsors(list: SponsorAd[]): SponsorAd[] {
  return [...list].sort((a, b) => {
    const oa = a.order ?? 999;
    const ob = b.order ?? 999;
    if (oa !== ob) return oa - ob;
    return (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.name.localeCompare(b.name);
  });
}

/**
 * Resize and compress a user-selected banner image to keep MongoDB & mobile
 * page loads fast while preserving crisp ad artwork.
 */
export async function compressSponsorBannerFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const maxWidth = 1280;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const encoded = canvas.toDataURL('image/jpeg', 0.84);
    if (encoded.length > 1_500_000) {
      return canvas.toDataURL('image/jpeg', 0.68);
    }
    return encoded;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
