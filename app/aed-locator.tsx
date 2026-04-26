import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Coords { lat: number; lon: number }

interface AEDNode {
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
  dist?: number;
}

type Status = 'locating' | 'fetching' | 'ready' | 'none' | 'error';

// ── Geo math ──────────────────────────────────────────────────────────────────

function toBearing(from: Coords, to: Coords): number {
  const φ1 = (from.lat * Math.PI) / 180;
  const φ2 = (to.lat  * Math.PI) / 180;
  const Δλ = ((to.lon - from.lon) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function toMeters(from: Coords, to: Coords): number {
  const R  = 6_371_000;
  const φ1 = (from.lat * Math.PI) / 180;
  const φ2 = (to.lat  * Math.PI) / 180;
  const Δφ = ((to.lat - from.lat) * Math.PI) / 180;
  const Δλ = ((to.lon - from.lon) * Math.PI) / 180;
  const a  = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function fmtDist(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

function cardinal(bearing: number): string {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(bearing / 45) % 8];
}

function aedLabel(aed: AEDNode): string {
  const t = aed.tags ?? {};
  return t.name ?? t.operator ?? t.location ?? t['addr:street'] ?? t['addr:housename'] ?? 'AED';
}

// Shortest rotation path — prevents spinning the long way round the 0/360 boundary
function shortestAngle(current: number, target: number): number {
  return current + (((target - current + 540) % 360) - 180);
}

// ── Overpass query ─────────────────────────────────────────────────────────────

async function fetchAEDs(lat: number, lon: number, radiusM: number): Promise<AEDNode[]> {
  const q = `[out:json][timeout:15];node["emergency"="defibrillator"](around:${radiusM},${lat},${lon});out;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(q)}`,
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const json = await res.json();
  return (json.elements ?? []) as AEDNode[];
}

// ── Arrow ─────────────────────────────────────────────────────────────────────

function Arrow({ rotation }: { rotation: Animated.Value }) {
  const pulse     = useRef(new Animated.Value(1)).current;
  const pulseOpac = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.parallel([
        Animated.timing(pulse,     { toValue: 1.3, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseOpac, { toValue: 0,   duration: 900, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(pulse,     { toValue: 1,   duration: 0,   useNativeDriver: true }),
        Animated.timing(pulseOpac, { toValue: 0.4, duration: 0,   useNativeDriver: true }),
      ]),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, pulseOpac]);

  const rotate = rotation.interpolate({
    inputRange: [-720, 0, 720],
    outputRange: ['-720deg', '0deg', '720deg'],
    extrapolate: 'extend',
  });

  return (
    <View style={{ width: 210, height: 210, alignItems: 'center', justifyContent: 'center' }}>
      {/* Pulse ring */}
      <Animated.View style={{
        position: 'absolute', width: 210, height: 210, borderRadius: 105,
        borderWidth: 2, borderColor: '#ff3b30',
        opacity: pulseOpac, transform: [{ scale: pulse }],
      }} />

      {/* Rotating arrow disc */}
      <Animated.View style={{
        width: 160, height: 160, borderRadius: 80,
        backgroundColor: '#1a0606',
        borderWidth: 2, borderColor: '#ff3b30',
        alignItems: 'center', justifyContent: 'center',
        shadowColor: '#ff3b30', shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55, shadowRadius: 22, elevation: 12,
        transform: [{ rotate }],
      }}>
        {/* Arrow shape: chevron up via two rotated bars */}
        <View style={{ alignItems: 'center', justifyContent: 'center', width: 70, height: 70 }}>
          {/* Stem */}
          <View style={{
            position: 'absolute',
            width: 10, height: 46,
            backgroundColor: '#ff3b30', borderRadius: 5,
            top: 20,
          }} />
          {/* Left wing */}
          <View style={{
            position: 'absolute',
            width: 10, height: 34,
            backgroundColor: '#ff3b30', borderRadius: 5,
            top: 0, left: 12,
            transform: [{ rotate: '35deg' }],
          }} />
          {/* Right wing */}
          <View style={{
            position: 'absolute',
            width: 10, height: 34,
            backgroundColor: '#ff3b30', borderRadius: 5,
            top: 0, right: 12,
            transform: [{ rotate: '-35deg' }],
          }} />
        </View>
      </Animated.View>
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function AEDLocatorScreen() {
  const router = useRouter();

  const [status,     setStatus]     = useState<Status>('locating');
  const [aeds,       setAEDs]       = useState<AEDNode[]>([]);
  const [nearest,    setNearest]    = useState<AEDNode | null>(null);
  const [coords,     setCoords]     = useState<Coords | null>(null);
  const [errorMsg,   setErrorMsg]   = useState('');

  // Refs so subscription callbacks always read the latest values without stale closures
  const nearestRef  = useRef<AEDNode | null>(null);
  const coordsRef   = useRef<Coords | null>(null);
  const headingRef  = useRef(0);
  const accAngleRef = useRef(0); // accumulated rotation for smooth wrap-around

  const headingSub  = useRef<Location.LocationSubscription | null>(null);
  const positionSub = useRef<Location.LocationSubscription | null>(null);

  const rotation = useRef(new Animated.Value(0)).current;

  // Keep refs in sync with state
  useEffect(() => { nearestRef.current = nearest; }, [nearest]);
  useEffect(() => { coordsRef.current  = coords;  }, [coords]);

  const animateArrow = useCallback(() => {
    const n = nearestRef.current;
    const c = coordsRef.current;
    if (!n || !c) return;
    const bearing  = toBearing(c, { lat: n.lat, lon: n.lon });
    const relative = ((bearing - headingRef.current) + 360) % 360;
    const next     = shortestAngle(accAngleRef.current, relative);
    accAngleRef.current = next;
    Animated.timing(rotation, {
      toValue: next, duration: 250, useNativeDriver: true,
    }).start();
  }, [rotation]);

  const openMaps = useCallback((aed: AEDNode) => {
    const url = Platform.OS === 'ios'
      ? `maps:?q=AED&ll=${aed.lat},${aed.lon}`
      : `geo:${aed.lat},${aed.lon}?q=${aed.lat},${aed.lon}(AED)`;
    Linking.openURL(url);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // 1 — Location permission
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') {
        setErrorMsg('Location permission is required to find nearby AEDs.');
        setStatus('error');
        return;
      }

      // 2 — Initial position
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (cancelled) return;
      const c: Coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      coordsRef.current = c;
      setCoords(c);
      setStatus('fetching');

      // 3 — Live heading (compass arrow)
      headingSub.current = await Location.watchHeadingAsync(h => {
        if (cancelled) return;
        headingRef.current = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
        animateArrow();
      });

      // 4 — Live position (keeps distance display accurate while walking)
      positionSub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 3000, distanceInterval: 5 },
        p => {
          if (cancelled) return;
          const updated: Coords = { lat: p.coords.latitude, lon: p.coords.longitude };
          coordsRef.current = updated;
          setCoords(updated);
          animateArrow();
        },
      );

      // 5 — Fetch AEDs (try 2 km first, expand to 5 km if empty)
      try {
        let nodes = await fetchAEDs(c.lat, c.lon, 2000);
        if (nodes.length === 0) nodes = await fetchAEDs(c.lat, c.lon, 5000);
        if (cancelled) return;

        if (nodes.length === 0) { setStatus('none'); return; }

        const sorted = nodes
          .map(n => ({ ...n, dist: toMeters(c, { lat: n.lat, lon: n.lon }) }))
          .sort((a, b) => (a.dist ?? 0) - (b.dist ?? 0));

        nearestRef.current = sorted[0];
        setAEDs(sorted);
        setNearest(sorted[0]);
        setStatus('ready');
        animateArrow();
      } catch {
        if (!cancelled) {
          setErrorMsg('Could not load AED data. Check your connection.');
          setStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      headingSub.current?.remove();
      positionSub.current?.remove();
    };
  }, [animateArrow]);

  const nearestDist = nearest && coords
    ? toMeters(coords, { lat: nearest.lat, lon: nearest.lon })
    : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0b0b0f' }} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#1e1e2e' }}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={16}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1a1a24', alignItems: 'center', justifyContent: 'center', marginRight: 14 }}
        >
          <Ionicons name="chevron-back" size={20} color="#ffffff" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#ff3b30', fontSize: 10, fontWeight: '700', letterSpacing: 2.5, textTransform: 'uppercase' }}>
            Emergency Tool
          </Text>
          <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '700', marginTop: 1 }}>
            Find Nearest AED
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#1a0a0a', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: status === 'ready' ? '#30d158' : '#3a3a50' }} />
          <Text style={{ color: status === 'ready' ? '#30d158' : '#3a3a50', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' }}>
            {status === 'ready' ? 'Live' : status === 'fetching' ? 'Searching' : status === 'locating' ? 'Locating' : 'Offline'}
          </Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

        {/* ── Arrow / status zone ── */}
        <View style={{ alignItems: 'center', paddingVertical: 36 }}>

          {(status === 'locating' || status === 'fetching') && (
            <View style={{ alignItems: 'center', gap: 18 }}>
              <View style={{ width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: '#1e1e2e', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="locate-outline" size={56} color="#3a3a50" />
              </View>
              <Text style={{ color: '#6b6b7e', fontSize: 15 }}>
                {status === 'locating' ? 'Getting your location…' : 'Searching for AEDs nearby…'}
              </Text>
            </View>
          )}

          {status === 'error' && (
            <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 40 }}>
              <Ionicons name="warning-outline" size={56} color="#ff9f0a" />
              <Text style={{ color: '#ff9f0a', fontSize: 15, textAlign: 'center', lineHeight: 22 }}>
                {errorMsg}
              </Text>
            </View>
          )}

          {status === 'none' && (
            <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 40 }}>
              <Ionicons name="search-outline" size={56} color="#3a3a50" />
              <Text style={{ color: '#6b6b7e', fontSize: 15, textAlign: 'center', lineHeight: 22 }}>
                No AEDs found within 5 km.{'\n'}Call 911 — dispatchers can guide CPR until one arrives.
              </Text>
            </View>
          )}

          {status === 'ready' && nearest && (
            <>
              <Arrow rotation={rotation} />

              {/* Distance */}
              <Text style={{ color: '#ffffff', fontSize: 56, fontWeight: '800', letterSpacing: -2, marginTop: 20, lineHeight: 60 }}>
                {nearestDist != null ? fmtDist(nearestDist) : '—'}
              </Text>
              <Text style={{ color: '#ff3b30', fontSize: 11, fontWeight: '700', letterSpacing: 2.5, textTransform: 'uppercase', marginTop: 4 }}>
                to nearest AED
              </Text>

              {/* AED label */}
              <Text style={{ color: '#6b6b7e', fontSize: 14, marginTop: 10, textAlign: 'center', paddingHorizontal: 40 }} numberOfLines={2}>
                {aedLabel(nearest)}
              </Text>

              {/* Navigate button */}
              <Pressable
                onPress={() => openMaps(nearest)}
                style={{ marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ff3b30', borderRadius: 99, paddingVertical: 14, paddingHorizontal: 30 }}
              >
                <Ionicons name="navigate" size={17} color="#ffffff" />
                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>Open in Maps</Text>
              </Pressable>
            </>
          )}
        </View>

        {/* ── Nearby list ── */}
        {aeds.length > 0 && coords && (
          <View style={{ paddingHorizontal: 20 }}>
            <Text style={{ color: '#3a3a50', fontSize: 10, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10, paddingLeft: 2 }}>
              {aeds.length} AED{aeds.length !== 1 ? 's' : ''} nearby
            </Text>

            <View style={{ gap: 8 }}>
              {aeds.slice(0, 10).map((aed, i) => {
                const dist    = toMeters(coords, { lat: aed.lat, lon: aed.lon });
                const bearing = toBearing(coords, { lat: aed.lat, lon: aed.lon });
                const active  = nearest?.id === aed.id;
                return (
                  <Pressable
                    key={aed.id}
                    onPress={() => {
                      nearestRef.current = aed;
                      setNearest(aed);
                      animateArrow();
                    }}
                    style={{
                      flexDirection: 'row', alignItems: 'center', gap: 14,
                      backgroundColor: active ? '#1a0606' : '#111118',
                      borderRadius: 16, borderWidth: 1,
                      borderColor: active ? 'rgba(255,59,48,0.35)' : '#1e1e2e',
                      padding: 14,
                    }}
                  >
                    {/* Rank badge */}
                    <View style={{
                      width: 40, height: 40, borderRadius: 20,
                      backgroundColor: active ? 'rgba(255,59,48,0.15)' : '#1e1e2e',
                      alignItems: 'center', justifyContent: 'center',
                    }}>
                      {i === 0
                        ? <Ionicons name="medical" size={20} color="#ff3b30" />
                        : <Text style={{ color: '#3a3a50', fontSize: 13, fontWeight: '700' }}>{i + 1}</Text>
                      }
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={{ color: active ? '#ffffff' : '#c0c0d0', fontSize: 14, fontWeight: '600' }} numberOfLines={1}>
                        {aedLabel(aed)}
                      </Text>
                      <Text style={{ color: '#6b6b7e', fontSize: 12, marginTop: 2 }}>
                        {fmtDist(dist)} · {cardinal(bearing)}
                      </Text>
                    </View>

                    <Pressable onPress={() => openMaps(aed)} hitSlop={10} style={{ padding: 6 }}>
                      <Ionicons name="navigate-outline" size={18} color={active ? '#ff3b30' : '#3a3a50'} />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>

            <Text style={{ color: '#2a2a3a', fontSize: 11, textAlign: 'center', marginTop: 22, lineHeight: 17 }}>
              Data from OpenStreetMap contributors.{'\n'}Verify on arrival — always call 911 first.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
