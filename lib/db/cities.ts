// Orașele în care un artist își poate pune seara (POST /api/events), cu punctul de pe harta României.
// Coordonatele sunt ale centrului orașului (grade zecimale, WGS84), toate în cutia din events_geo_romania.
// Fără server-only: formularul serii le arată în listă.

export type City = { name: string; lat: number; lng: number }

export const CITIES: readonly City[] = [
  { name: 'Alba Iulia', lat: 46.0667, lng: 23.5833 },
  { name: 'Arad', lat: 46.1866, lng: 21.3123 },
  { name: 'Bacău', lat: 46.567, lng: 26.9146 },
  { name: 'Baia Mare', lat: 47.6567, lng: 23.585 },
  { name: 'Brașov', lat: 45.6427, lng: 25.5887 },
  { name: 'București', lat: 44.4268, lng: 26.1025 },
  { name: 'Cluj-Napoca', lat: 46.7712, lng: 23.6236 },
  { name: 'Constanța', lat: 44.1598, lng: 28.6348 },
  { name: 'Costinești', lat: 43.95, lng: 28.6372 },
  { name: 'Craiova', lat: 44.3302, lng: 23.7949 },
  { name: 'Focșani', lat: 45.6966, lng: 27.1838 },
  { name: 'Galați', lat: 45.4353, lng: 28.008 },
  { name: 'Iași', lat: 47.1585, lng: 27.6014 },
  { name: 'Mamaia', lat: 44.2705, lng: 28.6195 },
  { name: 'Oradea', lat: 47.0465, lng: 21.9189 },
  { name: 'Pitești', lat: 44.8565, lng: 24.8692 },
  { name: 'Ploiești', lat: 44.9367, lng: 26.0129 },
  { name: 'Sibiu', lat: 45.7983, lng: 24.1256 },
  { name: 'Sinaia', lat: 45.35, lng: 25.55 },
  { name: 'Suceava', lat: 47.6514, lng: 26.2556 },
  { name: 'Târgu Mureș', lat: 46.5455, lng: 24.5625 },
  { name: 'Timișoara', lat: 45.7489, lng: 21.2087 },
]

export const cityByName = (name: unknown): City | undefined =>
  typeof name === 'string' ? CITIES.find((c) => c.name === name) : undefined
