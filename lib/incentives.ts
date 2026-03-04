import type { IncentiveDefinition, IncentiveType } from "./types";

/**
 * All available daily incentives
 */
export const DAILY_INCENTIVES: IncentiveDefinition[] = [
  {
    type: "reading",
    name: "Reading Books",
    description: "Read for at least 30 minutes",
    icon: "📚",
  },
  {
    type: "workout",
    name: "Workout/Exercise",
    description: "Complete a workout session",
    icon: "💪",
  },
  {
    type: "healthy_eating",
    name: "Eat Healthy",
    description: "Maintain healthy eating habits",
    icon: "🥗",
  },
  {
    type: "meditation",
    name: "Meditation",
    description: "Practice mindfulness or meditation",
    icon: "🧘",
  },
  {
    type: "reflection",
    name: "Daily Reflection",
    description: "Journal or reflect on your day",
    icon: "📝",
  },
];

/**
 * Get incentive definition by type
 */
export function getIncentiveDefinition(type: IncentiveType): IncentiveDefinition | undefined {
  return DAILY_INCENTIVES.find((i) => i.type === type);
}

/**
 * Calculate coin rate based on completed incentives
 * Formula: base rate (1) + number of completed incentives
 */
export function calculateCoinRate(completedCount: number): number {
  return 1 + Math.max(0, Math.min(completedCount, 5)); // Max 5 incentives
}

/**
 * Get the maximum possible coin rate
 */
export function getMaxCoinRate(): number {
  return 1 + DAILY_INCENTIVES.length; // 1 base + 5 incentives = 6
}

/**
 * Format coin rate for display
 */
export function formatCoinRate(rate: number): string {
  return `${rate} coin${rate !== 1 ? 's' : ''}/sec`;
}

