import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { Catalog } from './catalog.js';

export const SERVER_NAME = 'free-exercise-db';
export const SERVER_VERSION = '0.1.0';

const INSTRUCTIONS = `Free Exercise DB: 800+ exercises with muscles, equipment, level, category and step-by-step instructions.
Typical flow: list_filters once for the valid filter values, then search_exercises, then get_exercises for the ones you pick; find_substitutes swaps an exercise for one with other equipment.
Always pass the exact ids these tools return.
The exercise data is public domain (Unlicense). The images are not: they come from an upstream project that says they were scraped off the internet and advises against commercial use, so do not present them as free to reuse.`;

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function json<T extends object>(value: T) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }], structuredContent: value };
}

const nonEmpty = (values: string[]) => values as [string, ...string[]];

export function createServer(catalog: Catalog): McpServer {
  const v = catalog.vocabulary;
  const muscle = z.enum(nonEmpty(v.muscle));
  const equipment = z.enum(nonEmpty(v.equipment));

  const summary = z.object({
    id: z.string(),
    name: z.string(),
    level: z.string(),
    category: z.string(),
    equipment: z.string(),
    primaryMuscles: z.array(z.string())
  });

  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: INSTRUCTIONS }
  );

  server.registerTool(
    'search_exercises',
    {
      title: 'Search exercises',
      description:
        'Search exercises by name (fuzzy) and filter by muscle, equipment, level, category, force and mechanic. All filters are optional and combine with AND; equipment matches any of the listed values. With a query, results are ordered by relevance. Returns a total and compact summaries; use get_exercises for instructions and images.',
      inputSchema: z.object({
        query: z.string().optional().describe('Words from the exercise name, e.g. "incline press"'),
        muscle: muscle.optional().describe('Works this muscle as primary or secondary'),
        primaryMuscle: muscle.optional().describe('Works this muscle as primary'),
        equipment: z.array(equipment).optional().describe('Any of these equipment types'),
        level: z.enum(nonEmpty(v.level)).optional(),
        category: z.enum(nonEmpty(v.category)).optional(),
        force: z.enum(nonEmpty(v.force)).optional(),
        mechanic: z.enum(nonEmpty(v.mechanic)).optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0)
      }),
      outputSchema: z.object({ total: z.number(), results: z.array(summary) }),
      annotations: readOnly
    },
    async (args) => json(catalog.search(args))
  );

  server.registerTool(
    'get_exercises',
    {
      title: 'Get exercises',
      description:
        'Full details for up to 20 exercises by id: muscles, equipment, level, category, force, mechanic, step-by-step instructions and absolute image URLs. Unknown ids are listed in notFound.',
      inputSchema: z.object({
        ids: z.array(z.string()).min(1).max(20).describe('Exercise ids, e.g. "Barbell_Curl"')
      }),
      outputSchema: z.object({
        exercises: z.array(
          summary.extend({
            force: z.string(),
            mechanic: z.string(),
            secondaryMuscles: z.array(z.string()),
            instructions: z.array(z.string()),
            images: z.array(z.string()),
            imageUrls: z.array(z.string())
          })
        ),
        notFound: z.array(z.string())
      }),
      annotations: readOnly
    },
    async ({ ids }) => json(catalog.get(ids))
  );

  server.registerTool(
    'list_filters',
    {
      title: 'List filter values',
      description:
        'The valid values of every search filter (muscle, equipment, level, category, force, mechanic), each with how many exercises have it. Call this before filtering instead of guessing values.',
      inputSchema: z.object({}),
      outputSchema: z.object({
        totalExercises: z.number(),
        filters: z.record(z.string(), z.record(z.string(), z.number()))
      }),
      annotations: readOnly
    },
    async () => json({ totalExercises: catalog.exercises.length, filters: catalog.filterCounts() })
  );

  server.registerTool(
    'find_substitutes',
    {
      title: 'Find substitutes',
      description:
        'Exercises that work the same primary muscles as the given one but with different equipment, best matches first (more shared primary muscles, then secondary, then same force and mechanic). Pass equipment to keep only what the athlete has.',
      inputSchema: z.object({
        id: z.string().describe('Id of the exercise to replace'),
        equipment: z.array(equipment).optional().describe('Only these equipment types'),
        limit: z.number().int().min(1).max(50).default(10)
      }),
      outputSchema: z.object({
        exercise: z.string(),
        substitutes: z.array(
          summary.extend({
            sharedPrimaryMuscles: z.array(z.string()),
            sharedSecondaryMuscles: z.array(z.string())
          })
        )
      }),
      annotations: readOnly
    },
    async ({ id, equipment, limit }) => {
      const substitutes = catalog.substitutes(id, equipment, limit);
      if (!substitutes) {
        return {
          isError: true,
          content: [
            { type: 'text' as const, text: `Unknown exercise id "${id}". Use search_exercises to find ids.` }
          ]
        };
      }
      return json({ exercise: id, substitutes });
    }
  );

  return server;
}
