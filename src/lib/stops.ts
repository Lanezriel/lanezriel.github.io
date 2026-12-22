export const STOP_IDS = ['home', 'about', 'career', 'skills', 'projects', 'contact'] as const;

export type StopId = (typeof STOP_IDS)[number];

export function isStopId(value: string): value is StopId {
  return (STOP_IDS as readonly string[]).includes(value);
}
