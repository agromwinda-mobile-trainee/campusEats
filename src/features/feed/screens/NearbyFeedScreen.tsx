import { type ComponentType, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Location from "expo-location";
import { useIsFocused } from "@react-navigation/native";

import { flattenInfinitePages } from "@/features/feed/utils/flattenInfinitePages";
import { useVideosFeed } from "@/features/feed/hooks/useVideosFeed";
import type { VideoItem } from "@/shared/types/video";

import type { NearbyMapNativeContentProps } from "./NearbyMapNativeContent";

const NEARBY_RADIUS_KM = 3;

function hasMapCoords(v: VideoItem): v is VideoItem & { latitude: number; longitude: number } {
  const lat = v.latitude;
  const lng = v.longitude;
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  );
}

export const NearbyFeedScreen = () => {
  const isTabFocused = useIsFocused();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const [MapPanel, setMapPanel] = useState<ComponentType<NearbyMapNativeContentProps> | null>(null);
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient || Platform.OS === "web") {
      return;
    }
    try {
      // Metro + React.lazy peuvent résoudre `undefined` ; require() est fiable pour ce sous-module.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("./NearbyMapNativeContent") as {
        NearbyMapNativeContent?: ComponentType<NearbyMapNativeContentProps>;
        default?: ComponentType<NearbyMapNativeContentProps>;
      };
      const Comp = mod.NearbyMapNativeContent ?? mod.default;
      if (typeof Comp === "function") {
        setMapPanel(() => Comp);
      } else {
        setMapLoadError("Carte : chargement du composant impossible.");
      }
    } catch {
      setMapLoadError(
        "Module carte indisponible dans ce binaire. Lance un rebuild natif : npx expo run:ios (ou android), puis réinstalle l’app."
      );
    }
  }, []);

  useEffect(() => {
    (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setPermissionError("Permission localisation refusee.");
        return;
      }
      const current = await Location.getCurrentPositionAsync({});
      setCoords({ lat: current.coords.latitude, lng: current.coords.longitude });
    })();
  }, []);

  const feedQuery = useVideosFeed({
    kind: "nearby",
    latitude: coords?.lat,
    longitude: coords?.lng,
    radiusKm: NEARBY_RADIUS_KM,
  });

  const { fetchNextPage, hasNextPage, isFetchingNextPage, data, feedQueryKey } = feedQuery;

  const videos = useMemo(() => flattenInfinitePages(data?.pages), [data?.pages]);

  const videosOnMap = useMemo(() => videos.filter(hasMapCoords), [videos]);

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    fetchNextPage();
  }, [data?.pages, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const initialRegion = useMemo(() => {
    if (!coords) return null;
    return {
      latitude: coords.lat,
      longitude: coords.lng,
      latitudeDelta: 0.09,
      longitudeDelta: 0.09,
    };
  }, [coords]);

  if (permissionError) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{permissionError}</Text>
      </View>
    );
  }

  if (!coords || !initialRegion) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fe2c55" size="large" />
        <Text style={styles.loading}>Localisation…</Text>
      </View>
    );
  }

  if (Platform.OS === "web") {
    return (
      <View style={styles.center}>
        <Text style={styles.loading}>La carte « Autour » est disponible sur l’app iOS et Android.</Text>
      </View>
    );
  }

  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return (
      <View style={styles.center}>
        <Text style={styles.loading}>
          Ouvre ce projet avec une build locale (`npx expo run:ios` ou `run:android`), pas avec Expo Go : la
          carte nécessite le module natif RNMapsAirModule.
        </Text>
      </View>
    );
  }

  if (mapLoadError) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{mapLoadError}</Text>
      </View>
    );
  }

  if (!MapPanel) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fe2c55" size="large" />
        <Text style={styles.loading}>Préparation de la carte…</Text>
      </View>
    );
  }

  return (
    <MapPanel
      initialRegion={initialRegion}
      coords={coords}
      videosOnMap={videosOnMap}
      videosLength={videos.length}
      feedQuery={{
        isFetching: feedQuery.isFetching,
        isError: feedQuery.isError,
        refetch: feedQuery.refetch,
        hasNextPage: !!feedQuery.hasNextPage,
      }}
      feedQueryKey={[...feedQueryKey]}
      isTabFocused={isTabFocused}
    />
  );
};

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  error: { color: "#fe2c55", textAlign: "center" },
  loading: { color: "#aaa", marginTop: 12, textAlign: "center" },
});
