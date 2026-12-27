import { useCallback, useEffect, useRef, useState } from "react";
import * as Location from "expo-location";

export function useLocationTracking() {
  const [location, setLocation] =
    useState<Location.LocationObject | null>(null);
  const [tracking, setTracking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscription = useRef<Location.LocationSubscription | null>(null);
  const requestId = useRef(0);

  const stopTracking = useCallback(() => {
    requestId.current += 1;

    subscription.current?.remove();
    subscription.current = null;

    setTracking(false);
  }, []);

  const startTracking = useCallback(async () => {
    try {
      setError(null);

      // Minta izin hanya ketika pengguna memulai tracking.
      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        setError("Izin lokasi tidak diberikan.");
        return;
      }

      // Hentikan tracking sebelumnya jika masih aktif.
      subscription.current?.remove();
      subscription.current = null;

      const currentRequest = ++requestId.current;

      setTracking(true);

      const watcher = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 5000,
          distanceInterval: 10,
        },
        (newLocation) => {
          setLocation(newLocation);
        },
      );

      // Cegah subscription aktif jika tracking sudah dihentikan.
      if (currentRequest !== requestId.current) {
        watcher.remove();
        return;
      }

      subscription.current = watcher;
    } catch (err) {
      console.error("Location tracking error:", err);
      setError("Gagal melacak lokasi. Periksa GPS perangkat.");
      setTracking(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      requestId.current += 1;
      subscription.current?.remove();
      subscription.current = null;
    };
  }, []);

  return {
    location,
    tracking,
    error,
    startTracking,
    stopTracking,
  };
}