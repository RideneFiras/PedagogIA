/**
 * Deterministic gradient + initials for user avatars.
 * Pure client-safe (no React, no Node APIs).
 */

const GRADIENTS = [
  ["#26bc9e", "#1a7e6d"], // brand teal
  ["#34c5a8", "#1c6a7e"], // teal → blue
  ["#3fb6c9", "#1f5277"], // cyan → indigo
  ["#5a9bd4", "#2a4882"], // sky → deep
  ["#8d6cd2", "#3f2c7a"], // purple
  ["#d26ac1", "#7a2c61"], // magenta
  ["#e57b5a", "#7a2c1f"], // terracotta
  ["#e8a052", "#7a4a1c"], // amber
];

function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function avatarGradient(seed: string): string {
  const [a, b] = GRADIENTS[hashSeed(seed) % GRADIENTS.length];
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;
}
