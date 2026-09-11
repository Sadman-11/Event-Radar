/**
 * Time utility for calculating human-friendly countdowns and event status
 */
export interface TimeRemainingInfo {
  text: string;
  shortText: string;
  isHappeningNow: boolean;
  isPast: boolean;
  isImminent: boolean; // < 24 hours
  days: number;
  hours: number;
  minutes: number;
}

export function getTimeRemaining(startTimeUtc: string, endTimeUtc?: string): TimeRemainingInfo {
  const now = new Date().getTime();
  const start = new Date(startTimeUtc).getTime();
  const end = endTimeUtc ? new Date(endTimeUtc).getTime() : start + 3600 * 1000 * 4; // default 4h duration

  // Check if happening right now
  if (now >= start && now <= end) {
    const diffToEnd = end - now;
    const hoursLeft = Math.floor(diffToEnd / (1000 * 60 * 60));
    return {
      text: hoursLeft > 0 ? `Happening Now (${hoursLeft}h left)` : 'Happening Now',
      shortText: 'Live Now',
      isHappeningNow: true,
      isPast: false,
      isImminent: true,
      days: 0,
      hours: hoursLeft,
      minutes: Math.floor((diffToEnd % (1000 * 60 * 60)) / (1000 * 60)),
    };
  }

  // Check if past
  if (now > end) {
    return {
      text: 'Event Ended',
      shortText: 'Ended',
      isHappeningNow: false,
      isPast: true,
      isImminent: false,
      days: 0,
      hours: 0,
      minutes: 0,
    };
  }

  // Upcoming
  const diff = start - now;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  let text = '';
  let shortText = '';

  if (days > 365) {
    const years = Math.floor(days / 365);
    text = `Starts in ${years} year${years > 1 ? 's' : ''}`;
    shortText = `in ${years}y`;
  } else if (days > 30) {
    const months = Math.floor(days / 30);
    text = `Starts in ${months} month${months > 1 ? 's' : ''}`;
    shortText = `in ${months}mo`;
  } else if (days > 1) {
    text = `Starts in ${days} days`;
    shortText = `in ${days}d`;
  } else if (days === 1) {
    text = `Starts tomorrow (${hours}h left)`;
    shortText = `in 1d`;
  } else if (hours > 1) {
    text = `Starts in ${hours} hours`;
    shortText = `in ${hours}h`;
  } else if (hours === 1) {
    text = `Starts in 1 hour ${minutes}m`;
    shortText = `in 1h`;
  } else if (minutes > 0) {
    text = `Starts in ${minutes} minutes`;
    shortText = `in ${minutes}m`;
  } else {
    text = 'Starting shortly';
    shortText = 'Soon';
  }

  return {
    text,
    shortText,
    isHappeningNow: false,
    isPast: false,
    isImminent: days === 0,
    days,
    hours,
    minutes,
  };
}
