export interface DurationObject {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  isExpired: boolean;
  formattedLabel: string;
}

/**
 * Calculates the exact duration remaining until the given expiry timestamp.
 * Returns a detailed duration object (days, hours, minutes, seconds, isExpired, formattedLabel).
 */
export function getTimeRemaining(expiryTimestamp: Date | string): DurationObject {
  const expiryDate = typeof expiryTimestamp === 'string' ? new Date(expiryTimestamp) : expiryTimestamp;
  const expiryTime = expiryDate.getTime();
  
  if (isNaN(expiryTime)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0, isExpired: true, formattedLabel: 'Expired' };
  }

  const now = Date.now();
  const diffMs = expiryTime - now;

  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0, isExpired: true, formattedLabel: 'Expired' };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / (3600 * 24));
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let formattedLabel = '';
  if (days > 0) {
    formattedLabel = `${days}d ${hours}h left`;
  } else if (hours > 0) {
    formattedLabel = `${hours}h ${minutes}m left`;
  } else {
    formattedLabel = `${minutes}m ${seconds}s left`;
  }

  return {
    days,
    hours,
    minutes,
    seconds,
    totalSeconds,
    isExpired: false,
    formattedLabel,
  };
}
