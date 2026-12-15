export const calculateProgressPercent = (completedLessons, totalLessons) => {
  if (!totalLessons || totalLessons <= 0) return 0;
  const raw = Math.round((completedLessons / totalLessons) * 100);
  return Math.min(100, Math.max(0, raw));
};

export const formatDurationHours = (hours) => {
  if (!hours && hours !== 0) return '0h';
  return `${hours}h`;
};

export const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};
