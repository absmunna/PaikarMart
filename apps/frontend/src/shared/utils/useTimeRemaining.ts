import { useState, useEffect } from 'react';

export interface ExpiryCalculationResult {
  timeLeftLabel: string;
  isExpired: boolean;
  totalSecondsRemaining: number;
}

/**
 * Calculates remaining time for expiring posts and stories.
 * Stories expire after 24 hours. Demand posts expire after 48 hours (2 days).
 */
export function calculateTimeRemaining(createdAt?: string, postType?: string, isBn = false): ExpiryCalculationResult {
  if (!createdAt) {
    return { timeLeftLabel: '', isExpired: false, totalSecondsRemaining: 0 };
  }

  const createdTime = new Date(createdAt).getTime();
  if (isNaN(createdTime)) {
    return { timeLeftLabel: '', isExpired: false, totalSecondsRemaining: 0 };
  }

  // Duration mapping
  let durationHours = 24; // default for stories
  if (postType === 'demand') {
    durationHours = 48; // 2 days for demand posts
  } else if (postType === 'offer_promo') {
    durationHours = 72; // 3 days for offer promos
  }

  const expiryTime = createdTime + durationHours * 60 * 60 * 1000;
  const now = Date.now();
  const diffMs = expiryTime - now;

  if (diffMs <= 0) {
    return {
      timeLeftLabel: isBn ? 'মেয়াদ শেষ' : 'Expired',
      isExpired: true,
      totalSecondsRemaining: 0,
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  let timeLeftLabel = '';
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    timeLeftLabel = isBn ? `${days} দিন ${remHours} ঘণ্টা বাকি` : `${days}d ${remHours}h left`;
  } else if (hours > 0) {
    timeLeftLabel = isBn ? `${hours} ঘণ্টা ${minutes} মিনিট বাকি` : `${hours}h ${minutes}m left`;
  } else {
    timeLeftLabel = isBn ? `${minutes} মিনিট বাকি` : `${minutes}m left`;
  }

  return {
    timeLeftLabel,
    isExpired: false,
    totalSecondsRemaining: totalSeconds,
  };
}

/**
 * React hook that periodically updates and returns live time remaining for a post or story.
 */
export function useTimeRemaining(createdAt?: string, postType?: string, isBn = false): ExpiryCalculationResult {
  const [result, setResult] = useState<ExpiryCalculationResult>(() => 
    calculateTimeRemaining(createdAt, postType, isBn)
  );

  useEffect(() => {
    setResult(calculateTimeRemaining(createdAt, postType, isBn));
    const timer = setInterval(() => {
      setResult(calculateTimeRemaining(createdAt, postType, isBn));
    }, 30000); // update every 30s

    return () => clearInterval(timer);
  }, [createdAt, postType, isBn]);

  return result;
}
