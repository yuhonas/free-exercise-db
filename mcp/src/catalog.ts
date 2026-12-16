// Pure functions over the exercise dataset: no MCP here, so they are easy to test.
import { readFileSync } from 'node:fs';
import Fuse from 'fuse.js';

export interface Exercise {
  id: string;
  name: string;
  force: string;
  level: string;
  mechanic: string;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
}

/** The fields that take a fixed list of values, with the values schema.json allows. */
export interface Vocabulary {
  force: string[];
  level: string[];
  mechanic: string[];
  equipment: string[];
  category: string[];
  muscle: string[];
}

export interface SearchParams {
  query?: string;
  muscle?: string;
  primaryMuscle?: string;
  equipment?: string[];
  level?: string;
  category?: string;
  force?: string;
  mechanic?: string;
  limit?: number;
  offset?: number;
}

export interface ExerciseSummary {
  id: string;
  name: string;
  level: string;
  category: string;
  equipment: string;
  primaryMuscles: string[];
}

export interface ExerciseDetail extends Exercise {
  imageUrls: string[];
}

export interface Substitute extends ExerciseSummary {
  sharedPrimaryMuscles: string[];
  sharedSecondaryMuscles: string[];
}

export const DEFAULT_IMAGE_BASE_URL =
  'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/';

const dataDir = new URL('../data/', import.meta.url);

export function loadExercises(): Exercise[] {
  return JSON.parse(readFileSync(new URL('exercises.json', dataDir), 'utf8'));
}

export function loadVocabulary(): Vocabulary {
  const schema = JSON.parse(readFileSync(new URL('schema.json', dataDir), 'utf8'));
  const props = schema.properties;
  return {
    force: props.force.enum,
    level: props.level.enum,
    mechanic: props.mechanic.enum,
    equipment: props.equipment.enum,
    category: props.category.enum,
    muscle: props.primaryMuscles.items.enum
  };
}

export function summarize(e: Exercise): ExerciseSummary {
  return {
    id: e.id,
    name: e.name,
    level: e.level,
    category: e.category,
    equipment: e.equipment,
    primaryMuscles: e.primaryMuscles
  };
}

export class Catalog {
  private readonly byId: Map<string, Exercise>;
  private readonly fuse: Fuse<Exercise>;

  constructor(
    readonly exercises: Exercise[],
    readonly vocabulary: Vocabulary,
    private readonly imageBaseUrl: string = DEFAULT_IMAGE_BASE_URL
  ) {
    this.byId = new Map(exercises.map((e) => [e.id, e]));
    this.fuse = new Fuse(exercises, { keys: ['name'], ignoreLocation: true, threshold: 0.4 });
    if (!this.imageBaseUrl.endsWith('/')) this.imageBaseUrl += '/';
  }

  static load(imageBaseUrl?: string): Catalog {
    return new Catalog(loadExercises(), loadVocabulary(), imageBaseUrl || DEFAULT_IMAGE_BASE_URL);
  }

  search(params: SearchParams): { total: number; results: ExerciseSummary[] } {
    const { limit = 20, offset = 0 } = params;
    // With a query, keep Fuse's relevance order; without one, the dataset order (by id).
    let candidates = params.query?.trim()
      ? this.fuse.search(params.query.trim()).map((r) => r.item)
      : this.exercises;

    candidates = candidates.filter(
      (e) =>
        (!params.muscle ||
          e.primaryMuscles.includes(params.muscle) ||
          e.secondaryMuscles.includes(params.muscle)) &&
        (!params.primaryMuscle || e.primaryMuscles.includes(params.primaryMuscle)) &&
        (!params.equipment?.length || params.equipment.includes(e.equipment)) &&
        (!params.level || e.level === params.level) &&
        (!params.category || e.category === params.category) &&
        (!params.force || e.force === params.force) &&
        (!params.mechanic || e.mechanic === params.mechanic)
    );

    return {
      total: candidates.length,
      results: candidates.slice(offset, offset + limit).map(summarize)
    };
  }

  get(ids: string[]): { exercises: ExerciseDetail[]; notFound: string[] } {
    const exercises: ExerciseDetail[] = [];
    const notFound: string[] = [];
    for (const id of ids) {
      const e = this.byId.get(id);
      if (e) exercises.push({ ...e, imageUrls: e.images.map((p) => this.imageBaseUrl + p) });
      else notFound.push(id);
    }
    return { exercises, notFound };
  }

  /** How many exercises use each allowed value of each filter. */
  filterCounts(): Record<keyof Vocabulary, Record<string, number>> {
    const count = (values: string[], pick: (e: Exercise) => string[]) =>
      Object.fromEntries(
        values.map((v) => [v, this.exercises.filter((e) => pick(e).includes(v)).length])
      );
    const v = this.vocabulary;
    return {
      force: count(v.force, (e) => [e.force]),
      level: count(v.level, (e) => [e.level]),
      mechanic: count(v.mechanic, (e) => [e.mechanic]),
      equipment: count(v.equipment, (e) => [e.equipment]),
      category: count(v.category, (e) => [e.category]),
      muscle: count(v.muscle, (e) => [...e.primaryMuscles, ...e.secondaryMuscles])
    };
  }

  /**
   * Exercises that work at least one of the same primary muscles with different equipment,
   * best matches first: more shared primary muscles, then secondary, then same force and mechanic.
   * Returns undefined when the id is unknown.
   */
  substitutes(id: string, equipment?: string[], limit = 10): Substitute[] | undefined {
    const source = this.byId.get(id);
    if (!source) return undefined;

    const scored = this.exercises
      .filter(
        (e) =>
          e.id !== source.id &&
          e.equipment !== source.equipment &&
          (!equipment?.length || equipment.includes(e.equipment))
      )
      .map((e) => {
        const sharedPrimary = e.primaryMuscles.filter((m) => source.primaryMuscles.includes(m));
        const sharedSecondary = e.secondaryMuscles.filter((m) =>
          source.secondaryMuscles.includes(m)
        );
        const score =
          sharedPrimary.length * 100 +
          sharedSecondary.length * 10 +
          (e.force === source.force ? 5 : 0) +
          (e.mechanic === source.mechanic ? 3 : 0) +
          (e.category === source.category ? 1 : 0);
        return { e, sharedPrimary, sharedSecondary, score };
      })
      .filter((s) => s.sharedPrimary.length > 0)
      .sort((a, b) => b.score - a.score || a.e.id.localeCompare(b.e.id));

    return scored.slice(0, limit).map((s) => ({
      ...summarize(s.e),
      sharedPrimaryMuscles: s.sharedPrimary,
      sharedSecondaryMuscles: s.sharedSecondary
    }));
  }
}
