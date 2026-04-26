import * as Location from 'expo-location';

export type LocationInfo = {
  coords: { lat: number; lng: number };
  address: string;
  formatted: string;
};

// Module-level cache — one fetch per app session, reused on every call
let _cached: LocationInfo | null = null;
let _inflight: Promise<LocationInfo | null> | null = null;

async function _fetch(): Promise<LocationInfo | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;

    // Balanced = WiFi + cell triangulation, resolves in <1 s vs GPS High (2–10 s)
    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const { latitude, longitude } = loc.coords;

    try {
      const [geo] = await Location.reverseGeocodeAsync({ latitude, longitude });
      const address = [geo.streetNumber, geo.street, geo.city, geo.region]
        .filter(Boolean)
        .join(', ');

      return {
        coords: { lat: latitude, lng: longitude },
        address: address || 'Address unavailable',
        formatted: `${address || 'Address unavailable'} (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
      };
    } catch {
      return {
        coords: { lat: latitude, lng: longitude },
        address: 'Location acquired',
        formatted: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
      };
    }
  } catch {
    return null;
  }
}

/** Returns cached location immediately if available, otherwise fetches (deduped). */
export async function getLocation(): Promise<LocationInfo | null> {
  if (_cached) return _cached;
  if (_inflight) return _inflight;
  _inflight = _fetch().then(loc => {
    _cached = loc;
    _inflight = null;
    return loc;
  });
  return _inflight;
}

/** Fire-and-forget: start the location fetch in the background. */
export function prewarmLocation(): void {
  getLocation();
}
