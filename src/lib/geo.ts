export interface Position {lat: number; lng: number}

/** One-shot device position. Never sent anywhere unless the caller passes it to the API. */
export function locate(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Géolocalisation non disponible sur cet appareil.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({lat: p.coords.latitude, lng: p.coords.longitude}),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? 'Position refusée : choisissez votre gouvernorat.' : 'Position introuvable. Choisissez votre gouvernorat.')),
      {enableHighAccuracy: false, timeout: 10000, maximumAge: 60000},
    );
  });
}
export const mapsLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
export const telHref = (n: string) => `tel:${n.replace(/[^\d+]/g, '')}`;
