export interface LevelDef {
  level: number;
  label: string;
  min: number;
  max: number;
}

// Referral count (team members jinhone deposit kiya) ke hisab se levels
export const LEVELS: LevelDef[] = [
  { level: 0, label: "Level 0", min: 0, max: 4 },
  { level: 1, label: "Level 1", min: 5, max: 29 },
  { level: 2, label: "Level 2", min: 30, max: 99 },
  { level: 3, label: "Level 3", min: 100, max: 499 },
  { level: 4, label: "Level 4", min: 500, max: 999 },
  { level: 5, label: "Level 5", min: 1000, max: 1999 },
  { level: 6, label: "Level 6", min: 2000, max: 4999 },
  { level: 7, label: "Level 7", min: 5000, max: Infinity },
];

export const getLevelForCount = (count: number): LevelDef => {
  let result = LEVELS[0];
  for (const l of LEVELS) {
    if (count >= l.min) result = l;
  }
  return result;
};