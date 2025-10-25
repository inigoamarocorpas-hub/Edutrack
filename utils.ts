import { PathPoint } from './types';

export const calculatePathDistance = (path: PathPoint[]): number => {
  if (!path || path.length < 2) return 0;
  let totalDistance = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const p1 = path[i];
    const p2 = path[i + 1];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    totalDistance += Math.sqrt(dx * dx + dy * dy);
  }
  return totalDistance;
};

// Assuming 1 map unit = 10 meters for a more realistic display
const MAP_UNIT_TO_METERS = 10;

export const formatDistance = (distanceInMapUnits: number): string => {
    const meters = distanceInMapUnits * MAP_UNIT_TO_METERS;
    if (meters >= 1000) {
        return `${(meters / 1000).toFixed(2)} km`;
    }
    return `${meters.toFixed(0)} m`;
};

export const formatTime = (ms: number): string => {
    if (ms <= 0 || !isFinite(ms)) return '--:--';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
};

// speed in map units per millisecond
export const formatSpeed = (speedInMapUnitsPerMs: number): string => {
    if (speedInMapUnitsPerMs <= 0 || !isFinite(speedInMapUnitsPerMs)) {
        return '0.0 km/h';
    }
    // (map units / ms) * (10 m / map unit) * (1000 ms / s) * (3600 s / h) * (1 km / 1000 m)
    // = (map units / ms) * 10 * 1000 * 3600 / 1000 km/h
    // = (map units / ms) * 36000 km/h
    const kmPerHour = speedInMapUnitsPerMs * 36000;
    return `${kmPerHour.toFixed(1)} km/h`;
};
