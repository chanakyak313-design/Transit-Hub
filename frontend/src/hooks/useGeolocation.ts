import { useCallback, useEffect, useState } from "react";

export const HYDERABAD_CENTER = { lat: 17.4239, lng: 78.4483 };

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy: number;
  isFallback: boolean;
}

export function useGeolocation() {
  const [position, setPosition] = useState<GeoPosition>({
    lat: HYDERABAD_CENTER.lat,
    lng: HYDERABAD_CENTER.lng,
    accuracy: 150,
    isFallback: true,
  });
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [locating, setLocating] = useState(true);

  const locate = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocating(false);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy || 50,
          isFallback: false,
        });
        setPermissionDenied(false);
        setLocating(false);
      },
      () => {
        setPermissionDenied(true);
        setPosition((prev) => ({
          ...prev,
          lat: HYDERABAD_CENTER.lat,
          lng: HYDERABAD_CENTER.lng,
          isFallback: true,
        }));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  return { position, permissionDenied, locating, locate };
}
