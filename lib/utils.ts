import { clsx } from "clsx";

export function cn(...values: Array<string | false | null | undefined>) {
  return clsx(values);
}

export function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function parseTimeControl(input: string) {
  const [minutesRaw, incrementRaw] = input.split("+");
  const minutes = Number(minutesRaw || 5);
  const increment = Number(incrementRaw || 0);
  return {
    label: `${minutes}+${increment}`,
    initialMs: minutes * 60 * 1000,
    incrementMs: increment * 1000,
  };
}

export function formatClock(ms: number) {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Format moves as proper chess notation: [["e4","e5"],["Nf3","Nc6"],...] */
export function groupMovesPaired(moves: Array<{ san: string }>) {
  const pairs: Array<[string, string?]> = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push([moves[i].san, moves[i + 1]?.san]);
  }
  return pairs;
}
