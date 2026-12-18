import { describe, expect, it } from 'vitest';
import { Catalog } from '../catalog.js';

const catalog = Catalog.load();

describe('search', () => {
  it('ranks the closest name first', () => {
    // same case as the site's Cypress test
    expect(catalog.search({ query: 'bench press chains' }).results[0].name).toBe('Bench Press with Chains');
  });

  it('returns every exercise in id order without a query or filters', () => {
    const { total, results } = catalog.search({ limit: 3 });
    expect(total).toBe(catalog.exercises.length);
    expect(results.map((r) => r.id)).toEqual(catalog.exercises.slice(0, 3).map((e) => e.id));
  });

  it('combines filters with AND, equipment with OR', () => {
    const { total, results } = catalog.search({
      primaryMuscle: 'biceps',
      equipment: ['dumbbell', 'cable'],
      level: 'beginner',
      limit: 100
    });
    expect(total).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.primaryMuscles).toContain('biceps');
      expect(['dumbbell', 'cable']).toContain(r.equipment);
      expect(r.level).toBe('beginner');
    }
  });

  it('matches muscle as primary or secondary', () => {
    const ids = new Set(catalog.search({ muscle: 'forearms', limit: 1000 }).results.map((r) => r.id));
    const expected = catalog.exercises.filter(
      (e) => e.primaryMuscles.includes('forearms') || e.secondaryMuscles.includes('forearms')
    );
    expect(ids.size).toBe(expected.length);
  });

  it('pages with limit and offset', () => {
    const all = catalog.search({ category: 'stretching', limit: 100 }).results;
    const page = catalog.search({ category: 'stretching', limit: 5, offset: 5 }).results;
    expect(page).toEqual(all.slice(5, 10));
  });
});

describe('get', () => {
  it('returns full records with absolute image URLs and lists unknown ids', () => {
    const { exercises, notFound } = catalog.get(['Barbell_Curl', 'Nope']);
    expect(notFound).toEqual(['Nope']);
    expect(exercises[0].instructions.length).toBeGreaterThan(0);
    expect(exercises[0].imageUrls[0]).toBe(
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Curl/0.jpg'
    );
  });

  it('uses a custom image base URL, adding the trailing slash', () => {
    const custom = new Catalog(catalog.exercises, catalog.vocabulary, 'https://img.example/x');
    expect(custom.get(['Barbell_Curl']).exercises[0].imageUrls[0]).toBe('https://img.example/x/Barbell_Curl/0.jpg');
  });
});

describe('filterCounts', () => {
  it('counts every allowed value, and levels add up to the total', () => {
    const counts = catalog.filterCounts();
    expect(Object.keys(counts.equipment)).toEqual(catalog.vocabulary.equipment);
    const levels = Object.values(counts.level).reduce((a, b) => a + b, 0);
    expect(levels).toBe(catalog.exercises.length);
  });
});

describe('substitutes', () => {
  it('keeps only the given equipment and shares a primary muscle', () => {
    const subs = catalog.substitutes('Barbell_Curl', ['dumbbell'])!;
    expect(subs.length).toBeGreaterThan(0);
    for (const s of subs) {
      expect(s.equipment).toBe('dumbbell');
      expect(s.primaryMuscles).toContain('biceps');
    }
  });

  it('never returns the same equipment as the source', () => {
    for (const s of catalog.substitutes('Barbell_Curl', undefined, 50)!) {
      expect(s.equipment).not.toBe('barbell');
    }
  });

  it('returns undefined for an unknown id', () => {
    expect(catalog.substitutes('Nope')).toBeUndefined();
  });
});
