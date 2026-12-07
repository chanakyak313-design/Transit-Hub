export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatEtaMinutes(minutes: number): {
  label: string;
  isDue: boolean;
  isDelayed: boolean;
} {
  if (minutes <= 1.0) {
    return { label: "Due", isDue: true, isDelayed: false };
  }
  const rounded = Math.round(minutes);
  return {
    label: `${rounded} min`,
    isDue: false,
    isDelayed: rounded >= 18,
  };
}

export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
