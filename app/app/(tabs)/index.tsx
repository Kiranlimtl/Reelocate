import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import { formatDistance, RADII_KM, regionFor } from '@/lib/geo';
import { supabase } from '@/lib/supabase';
import { useFocusReload } from '@/lib/useFocusReload';

type Place = {
  id: string;
  google_place_id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  category: string | null;
  rating: number | null;
  distance_m: number;
};
type Centre = { latitude: number; longitude: number };

const OFFLINE = "Couldn't reach the server. Try again.";
const NO_FIX = "Couldn't get your location. Try again, or search a city.";

export default function MapScreen() {
  const map = useRef<MapView>(null);
  const searchBox = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [ready, setReady] = useState(false);
  const [centre, setCentre] = useState<Centre | null>(null);
  const [radiusKm, setRadiusKm] = useState(1);
  const [located, setLocated] = useState(false); // centre is the user's location
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [selected, setSelected] = useState<Place | null>(null);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [focusCount, setFocusCount] = useState(0);

  // Returns the user's position, null when permission is denied. Throws when no position can be had.
  async function myPosition(): Promise<Centre | null> {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    // A recent fix is instant; a live one can hang with no signal, so it gets 15 s.
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 })) ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 15_000)),
      ]).catch(() => null));
    if (!pos) throw new Error('no position');
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  }

  useEffect(() => {
    (async () => {
      const saved = Number(await AsyncStorage.getItem('radiusKm'));
      if (RADII_KM.includes(saved)) setRadiusKm(saved);
      const pos = await myPosition().catch(() => {
        setMessage(NO_FIX);
        return null;
      });
      setCentre(pos);
      setLocated(!!pos);
      setReady(true);
      if (!pos) searchBox.current?.focus(); // permission denied: start on city search
    })();
  }, []);

  const load = useCallback(async () => {
    if (!centre) return;
    const { data, error } = await supabase.rpc('places_within', {
      lat: centre.latitude,
      lng: centre.longitude,
      radius_m: radiusKm * 1000,
    });
    if (error) return setMessage(OFFLINE); // keep the pins already shown
    setPlaces(data as Place[]);
    setMessage((m) => (m === OFFLINE ? '' : m)); // back online
  }, [centre, radiusKm]);

  useFocusReload(load);
  // Android drops map shapes when the tab is re-shown, so remount the circle on focus.
  useFocusEffect(useCallback(() => setFocusCount((n) => n + 1), []));

  useEffect(() => {
    if (centre) map.current?.animateToRegion(regionFor(centre.latitude, centre.longitude, radiusKm));
  }, [centre, radiusKm]);

  function pickRadius(km: number) {
    setRadiusKm(km);
    AsyncStorage.setItem('radiusKm', String(km));
  }

  async function search() {
    const text = query.trim();
    if (!text) return;
    const [hit] = await Location.geocodeAsync(text).catch(() => []);
    if (!hit) return setMessage(`No place found for "${text}".`);
    setSelected(null);
    setLocated(false);
    setCentre({ latitude: hit.latitude, longitude: hit.longitude });
  }

  async function goToMyLocation() {
    let pos: Centre | null;
    try {
      pos = await myPosition();
    } catch {
      return setMessage(NO_FIX);
    }
    if (!pos) return setMessage('Location access is off. Turn it on in Settings.');
    setSelected(null);
    setQuery('');
    setMessage(''); // drop an earlier "couldn't get your location"
    setLocated(true);
    setCentre(pos);
  }

  async function openReel(place: Place) {
    const { data, error } = await supabase
      .from('reels')
      .select('url, reel_places!inner(place_id, confirmed)')
      .eq('reel_places.place_id', place.id)
      .eq('reel_places.confirmed', true)
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) return setMessage(OFFLINE);
    if (data?.[0]) Linking.openURL(data[0].url);
  }

  const next = RADII_KM.find((r) => r > radiusKm);

  return (
    <View style={styles.container}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_GOOGLE}
        showsUserLocation={located}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onPress={() => setSelected(null)}
      >
        {centre && (
          <Circle key={focusCount} center={centre} radius={radiusKm * 1000} strokeColor="#2196F3" fillColor="rgba(33,150,243,0.08)" />
        )}
        {places?.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            onPress={(e) => { e.stopPropagation(); setSelected(p); }}
          />
        ))}
      </MapView>

      <View style={styles.top}>
        <TextInput
          ref={searchBox}
          style={styles.search}
          placeholder="Search a city or area"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={search}
          returnKeyType="search"
        />
        <View style={styles.chips}>
          {RADII_KM.map((km) => (
            <Pressable key={km} onPress={() => pickRadius(km)} style={[styles.chip, km === radiusKm && styles.chipOn]}>
              <Text style={km === radiusKm ? styles.chipTextOn : undefined}>{km} km</Text>
            </Pressable>
          ))}
        </View>
        {!!message && (
          <Pressable style={styles.banner} onPress={() => setMessage('')}>
            <Text>{message}</Text>
          </Pressable>
        )}
        {ready && !centre && <Text style={styles.banner}>Search a city to see your saved places there.</Text>}
        {centre && places?.length === 0 && (
          <View style={styles.banner}>
            <Text>Nothing saved within {radiusKm} km</Text>
            {next && (
              <Pressable onPress={() => pickRadius(next)}>
                <Text style={styles.link}>Widen to {next} km</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      <Pressable style={[styles.myLocation, selected && styles.myLocationRaised]} onPress={goToMyLocation}>
        <Text style={styles.myLocationText}>◎</Text>
      </Pressable>

      {selected && (
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.name}>{selected.name}</Text>
            <Pressable onPress={() => setSelected(null)} hitSlop={12}>
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <Text>
            {[selected.category, selected.rating != null && `★ ${selected.rating}`, formatDistance(selected.distance_m)]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {!!selected.address && <Text style={styles.address}>{selected.address}</Text>}
          <View style={styles.actions}>
            <Action
              title="Google Maps"
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selected.name)}&query_place_id=${selected.google_place_id}`,
                )
              }
            />
            <Action title="Instagram" onPress={() => openReel(selected)} />
            <Action
              title="Directions"
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([selected.name, selected.address].filter(Boolean).join(', '))}&destination_place_id=${selected.google_place_id}`,
                )
              }
            />
          </View>
        </View>
      )}
    </View>
  );
}

function Action({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable style={styles.action} onPress={onPress}>
      <Text style={styles.actionText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  top: { position: 'absolute', top: 12, left: 12, right: 12, gap: 8 },
  search: { backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, elevation: 3 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, elevation: 2 },
  chipOn: { backgroundColor: '#2196F3' },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  banner: { backgroundColor: '#fff', borderRadius: 8, padding: 12, elevation: 2, gap: 6 },
  link: { color: '#2196F3', fontWeight: '600' },
  myLocation: {
    position: 'absolute', right: 16, bottom: 24, width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 3,
  },
  myLocationRaised: { bottom: 220 },
  myLocationText: { fontSize: 24, color: '#2196F3' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', padding: 16, gap: 6,
    borderTopLeftRadius: 16, borderTopRightRadius: 16, elevation: 8,
  },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 18, fontWeight: '700', flex: 1 },
  close: { fontSize: 18, color: '#666' },
  address: { color: '#666' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  action: { flex: 1, backgroundColor: '#2196F3', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  actionText: { color: '#fff', fontWeight: '600' },
});
