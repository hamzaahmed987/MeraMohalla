export interface KarachiAreaCentroid {
  name: string;
  lat: number;
  lng: number;
  aliases: string[];
}

export const KARACHI_AREAS: readonly KarachiAreaCentroid[] = [
  {
    name: 'Gulshan-e-Iqbal',
    lat: 24.918,
    lng: 67.092,
    aliases: ['gulshan', 'gulshan-e-iqbal', 'gulshan e iqbal', 'hasan square', 'nipa'],
  },
  {
    name: 'Gulistan-e-Jauhar',
    lat: 24.922,
    lng: 67.136,
    aliases: ['jauhar', 'johar', 'gulistan-e-jauhar', 'gulistan e jauhar'],
  },
  {
    name: 'PECHS',
    lat: 24.872,
    lng: 67.058,
    aliases: ['pechs', 'tariq road', 'bahadurabad', 'nursery', 'shahrah-e-faisal'],
  },
  {
    name: 'Saddar',
    lat: 24.859,
    lng: 67.024,
    aliases: ['saddar', 'empress market', 'zainab market', 'burns road', 'm.a. jinnah'],
  },
  {
    name: 'DHA',
    lat: 24.808,
    lng: 67.058,
    aliases: ['dha', 'defence', 'defense', 'khayaban'],
  },
  {
    name: 'Clifton',
    lat: 24.819,
    lng: 67.031,
    aliases: ['clifton', 'boat basin', 'teen talwar', 'do talwar', 'sea view'],
  },
  {
    name: 'North Nazimabad',
    lat: 24.939,
    lng: 67.046,
    aliases: ['north nazimabad', 'hyderi', 'five star', 'sakhi hasan'],
  },
  {
    name: 'Nazimabad',
    lat: 24.914,
    lng: 67.033,
    aliases: ['nazimabad', 'liaquatabad', 'golimar'],
  },
  {
    name: 'Federal B Area',
    lat: 24.931,
    lng: 67.069,
    aliases: ['federal b area', 'fb area', 'f.b. area', 'water pump', 'ayesha manzil', 'karimabad'],
  },
  {
    name: 'Korangi',
    lat: 24.833,
    lng: 67.133,
    aliases: ['korangi', 'landhi', 'kda korangi'],
  },
  {
    name: 'Malir',
    lat: 24.896,
    lng: 67.188,
    aliases: ['malir', 'model colony', 'malir halt', 'malir cantt'],
  },
  {
    name: 'Shah Faisal Colony',
    lat: 24.88,
    lng: 67.152,
    aliases: ['shah faisal', 'shah faisal colony', 'drigh road'],
  },
  {
    name: 'Lyari',
    lat: 24.869,
    lng: 66.995,
    aliases: ['lyari', 'lea market', 'chakiwara', 'garden'],
  },
  {
    name: 'North Karachi',
    lat: 24.978,
    lng: 67.065,
    aliases: ['north karachi', 'nagan chowrangi', 'surjani', 'new karachi'],
  },
  {
    name: 'Orangi Town',
    lat: 24.946,
    lng: 66.992,
    aliases: ['orangi', 'orangi town', 'banaras'],
  },
  {
    name: 'Kemari',
    lat: 24.819,
    lng: 66.981,
    aliases: ['kemari', 'keamari', 'site', 's.i.t.e'],
  },
] as const;

function squaredDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = lat1 - lat2;
  const dLng = lng1 - lng2;
  return dLat * dLat + dLng * dLng;
}

/**
 * Resolves a canonical Karachi neighborhood name from optional AI/text hint
 * and falls back deterministically to the nearest neighborhood centroid.
 */
export function resolveKarachiArea(
  lat: number,
  lng: number,
  hintText?: string | null
): string {
  const normalizedHint = hintText?.trim().toLowerCase() ?? '';

  if (normalizedHint) {
    for (const area of KARACHI_AREAS) {
      if (
        normalizedHint.includes(area.name.toLowerCase()) ||
        area.aliases.some((alias) => normalizedHint.includes(alias))
      ) {
        return area.name;
      }
    }
  }

  let closest = KARACHI_AREAS[0];
  let bestDist = Infinity;

  for (const area of KARACHI_AREAS) {
    const dist = squaredDistance(lat, lng, area.lat, area.lng);
    if (dist < bestDist) {
      bestDist = dist;
      closest = area;
    }
  }

  return closest.name;
}

/**
 * Rounds coordinates to 3 decimal places (~100 m) for crime reports (snatching/theft)
 * to protect victim/reporter privacy before writing to public.issues.
 */
export function toPublicCoordinates(
  lat: number,
  lng: number,
  category: string
): { lat: number; lng: number } {
  if (category === 'snatching' || category === 'theft') {
    return {
      lat: Math.round(lat * 1000) / 1000,
      lng: Math.round(lng * 1000) / 1000,
    };
  }
  return { lat, lng };
}
