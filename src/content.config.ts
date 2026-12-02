import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    heading: z.string().min(1),
    kind: z.enum(['guide', 'legal']),
    /** Drafts render as noindex placeholders and are excluded from the sitemap. */
    draft: z.boolean(),
    /** Only set real dates once content is actually published. */
    publishedDate: z.coerce.date().optional(),
    modifiedDate: z.coerce.date().optional(),
  }),
});

export const collections = { articles };
