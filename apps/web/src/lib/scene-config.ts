// Centralized tuning configuration for all Containment Cell Three.js scenes.
// Adjust colors, particle budgets, and motion damping here.

export const SCENE_CONFIG = {
  // Performance & rendering budget
  dpr: [1, 2] as [number, number],
  particles: {
    desktopCount: 84,
    mobileCount: 28,
    burstSize: 10,
    maxDistance: 2.05,
    wallRadius: 1.48,
  },
  motion: {
    idleRotationSpeed: 0.14,
    parallaxStrength: 0.24,
    snapStiffness: 0.12,
  },
  colors: {
    dark: {
      background: "#0B0C0E",
      housing: "#1F242D",
      glassTint: "#1C2430",
      rimEdge: "#4A5568",
      coreIdle: "#FFB020",
      coreActive: "#FF6A1A",
      fileRead: "#FFB020",
      fileWrite: "#FF6A1A",
      processExec: "#F5F7FA",
      networkConnect: "#FF3B30",
      narrowerPass: "#2EE58A",
      slabBase: "#14181F",
      slabEdge: "#FF6A1A",
    },
    light: {
      background: "#F3EFE6",
      housing: "#3D434D",
      glassTint: "#D9E2EC",
      rimEdge: "#595D66",
      coreIdle: "#D97706",
      coreActive: "#C84400",
      fileRead: "#D97706",
      fileWrite: "#C84400",
      processExec: "#121417",
      networkConnect: "#DC2626",
      narrowerPass: "#15803D",
      slabBase: "#E7E1D4",
      slabEdge: "#C84400",
    },
  },
} as const;

export type SyscallEventKind = "file.read" | "file.write" | "process.exec" | "network.connect";
