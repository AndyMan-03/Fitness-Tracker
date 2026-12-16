export type LibraryExercise = {
  id: string;
  name: string;
  category: string;
  equipment: string;
  pattern: string;
  muscles: string[];
  difficulty: string;
  instructions: string;
  image: string;
};

export type LibraryBlock = { exerciseId: string; sets: number; target: string; rest: number };

export type LibraryPlan = {
  id: string;
  name: string;
  /** Set for workouts from an outside program, e.g. "Healthline beginner". */
  program?: string;
  source?: { title: string; url: string };
  focus: string;
  level: string;
  minutes: number;
  equipment: string[];
  notes: string;
  blocks: LibraryBlock[];
};

export type LibraryData = { exercises: LibraryExercise[]; plans: LibraryPlan[] };
