import { defineArrayMember, defineField, defineType } from 'sanity';

import { ALLERGENS } from '../../lib/courses/allergens';
import { COURSE_SECTION_TYPES } from './objects/courseSections';

const altField = defineField({
  name: 'alt',
  title: 'Alt text',
  type: 'localeString',
});

export const course = defineType({
  name: 'course',
  title: 'Course',
  type: 'document',
  groups: [
    { name: 'details', title: 'Details', default: true },
    { name: 'page', title: 'Page content' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'localeString',
      group: 'details',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      group: 'details',
      options: {
        source: 'title.en',
        maxLength: 96,
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slugEs',
      title: 'Slug (Spanish)',
      type: 'slug',
      group: 'details',
      description:
        'The address of the Spanish page: woklab.es/es/cursos/<this>. Click Generate to make it from the Spanish title. Leave blank to use the slug above. Once set, avoid changing it: links to the old address will stop working.',
      options: {
        source: 'title.es',
        maxLength: 96,
        // Unique across both slug fields of every course, so one address never means two classes
        isUnique: async (value, context) => {
          const id = context.document?._id.replace(/^drafts\./, '') ?? '';
          const client = context.getClient({ apiVersion: '2024-01-01' });
          const clashes = await client.fetch<number>(
            'count(*[_type == "course" && !(_id in [$id, $draft]) && (slug.current == $slug || slugEs.current == $slug)])',
            { id, draft: `drafts.${id}`, slug: value },
          );
          return clashes === 0;
        },
      },
    }),
    defineField({
      name: 'description',
      title: 'Description',
      type: 'localeBlockContent',
      group: ['details', 'page'],
      description: 'Shown on course cards and in the page intro (two columns on desktop). Also used for search engines.',
    }),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'image',
      group: 'details',
      description: 'Main photo — course cards and the top of the course page',
      options: { hotspot: true },
      fields: [altField],
    }),
    defineField({
      name: 'price',
      title: 'Price',
      type: 'number',
      group: 'details',
      validation: (rule) => rule.required().min(0),
    }),
    defineField({
      name: 'currency',
      title: 'Currency',
      type: 'string',
      group: 'details',
      initialValue: 'EUR',
      options: {
        list: ['EUR', 'USD', 'GBP'],
      },
    }),
    defineField({
      name: 'duration',
      title: 'Duration (minutes)',
      type: 'number',
      group: 'details',
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'maxParticipants',
      title: 'Max Participants',
      type: 'number',
      group: 'details',
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'calendarColor',
      title: 'Calendar colour',
      description: 'The colour of this course\'s classes in the bookings Google Calendar',
      type: 'string',
      group: 'details',
      // Google Calendar's own event colours (its colorId)
      options: {
        list: [
          { title: '🟥 Tomato', value: '11' },
          { title: '🩷 Flamingo', value: '4' },
          { title: '🟧 Tangerine', value: '6' },
          { title: '🟨 Banana', value: '5' },
          { title: '🟩 Sage', value: '2' },
          { title: '🌿 Basil', value: '10' },
          { title: '🩵 Peacock', value: '7' },
          { title: '🟦 Blueberry', value: '9' },
          { title: '🪻 Lavender', value: '1' },
          { title: '🟪 Grape', value: '3' },
          { title: '⬛ Graphite', value: '8' },
        ],
      },
    }),
    defineField({
      name: 'cuisine',
      title: 'Cuisine',
      type: 'string',
      group: 'details',
      options: {
        list: [
          { title: 'Chinese', value: 'chinese' },
          { title: 'Korean', value: 'korean' },
          { title: 'Japanese', value: 'japanese' },
          { title: 'Thai', value: 'thai' },
          { title: 'Vietnamese', value: 'vietnamese' },
          { title: "Valentine's special", value: 'valentines' },
        ],
        layout: 'radio',
      },
    }),
    defineField({
      name: 'recipes',
      title: 'Recipe book (PDF)',
      type: 'file',
      group: 'details',
      options: { accept: 'application/pdf' },
      description: 'Sent to everyone who took the class, in the thank-you email the morning after. Name it WokLab_TitleInES_TitleInEN.pdf',
    }),
    defineField({
      name: 'timeSlots',
      title: 'Time Slots',
      type: 'array',
      group: 'details',
      of: [{ type: 'timeSlot' }],
      description: 'Add a slot for each distinct start time, then add the dates within it',
    }),
    defineField({
      name: 'instructor',
      title: 'Instructor',
      type: 'localeString',
      group: 'details',
    }),
    defineField({
      name: 'featured',
      title: 'Featured on Homepage',
      type: 'boolean',
      group: 'details',
      initialValue: false,
    }),

    // ─── Page content ─────────────────────────────────────────────────────────
    defineField({
      name: 'sections',
      title: 'Page sections',
      type: 'array',
      group: 'page',
      description:
        'The blocks under the course photo, in the order shown. Add, remove and drag them to reorder. "What\'s included" and the allergens always follow them.',
      of: COURSE_SECTION_TYPES.map((type) => defineArrayMember({ type })),
      validation: (rule) =>
        rule.custom((value) => {
          const sections = (value ?? []) as { _type?: string }[];
          // One intro and one menu: the description sits in the intro, and the booking text counts the menu's dishes
          for (const [type, label] of [['courseIntroSection', 'Intro'], ['courseMenuSection', 'Menu']] as const) {
            if (sections.filter((s) => s._type === type).length > 1) return `Only one ${label} block, please.`;
          }
          return true;
        }),
    }),

    // ─── Old page fields: moved into "Page sections" (scripts/migrate-course-sections.mjs) ──
    defineField({
      name: 'intro',
      title: 'Intro (old)',
      type: 'object',
      group: 'page',
      deprecated: { reason: 'Moved into Page sections.' },
      readOnly: true,
      hidden: ({ value }) => !value,
      fields: [
        defineField({ name: 'eyebrow', title: 'Eyebrow', type: 'localeString', description: 'Short line above, e.g. "Master the sizzle"' }),
        defineField({ name: 'headline', title: 'Headline', type: 'localeText', description: 'One or two sentences in large type' }),
      ],
    }),
    defineField({
      name: 'banner',
      title: 'Photo banner (old)',
      type: 'object',
      group: 'page',
      deprecated: { reason: 'Moved into Page sections.' },
      readOnly: true,
      hidden: ({ value }) => !value,
      fields: [
        defineField({ name: 'image', title: 'Image', type: 'image', options: { hotspot: true }, fields: [altField] }),
        defineField({ name: 'eyebrow', title: 'Eyebrow', type: 'localeString', description: 'e.g. "Learn by doing"' }),
        defineField({ name: 'title', title: 'Caption', type: 'localeString', description: 'e.g. "Fold, toss, taste."' }),
      ],
    }),
    defineField({
      name: 'menu',
      title: 'Course Menu (old)',
      type: 'array',
      group: 'page',
      of: [{ type: 'menuItem' }],
      deprecated: { reason: 'Moved into Page sections.' },
      readOnly: true,
      hidden: ({ value }) => !(value as unknown[] | undefined)?.length,
    }),
    defineField({
      name: 'gallery',
      title: 'Gallery (old)',
      type: 'array',
      group: 'page',
      deprecated: { reason: 'Moved into Page sections.' },
      readOnly: true,
      hidden: ({ value }) => !(value as unknown[] | undefined)?.length,
      of: [
        defineArrayMember({
          type: 'image',
          options: { hotspot: true },
          fields: [altField],
        }),
      ],
      validation: (rule) => rule.max(3),
    }),
    defineField({
      name: 'allergenList',
      title: 'Allergens',
      type: 'array',
      group: 'page',
      description: 'Tick every allergen this course contains or may use',
      of: [defineArrayMember({ type: 'string' })],
      options: {
        list: ALLERGENS.map(({ value, title }) => ({ value, title })),
        layout: 'grid',
      },
    }),
    defineField({
      name: 'allergens',
      title: 'Allergen notes (optional)',
      type: 'localeBlockContent',
      group: 'page',
      description: 'Extra detail shown under the allergen list, e.g. which dish contains what',
    }),
    defineField({
      name: 'faq',
      title: 'FAQ',
      type: 'array',
      group: 'page',
      description:
        'The questions near the bottom of the page. A new course starts with a copy of "Course FAQ (defaults)"; changes here affect this course only. Left empty, the page shows the defaults.',
      of: [defineArrayMember({ type: 'faqItem' })],
      // A copy of the defaults, with fresh keys, when the course is created
      initialValue: async (_params, context) => {
        const client = context.getClient({ apiVersion: '2025-01-01' });
        const items = await client.fetch<{ _key: string }[] | null>('*[_id == "courseFaqDefaults"][0].items');
        return (items ?? []).map((item) => ({ ...item, _key: Math.random().toString(36).slice(2, 14) }));
      },
    }),
    defineField({
      name: 'about',
      title: 'About this Course (old)',
      type: 'array',
      group: 'page',
      of: [
        { type: 'textSection' },
        { type: 'imageSection' },
        { type: 'imageGallery' },
      ],
      deprecated: { reason: 'No longer shown on the course page — use Intro, Photo banner and Gallery instead.' },
      readOnly: true,
      hidden: ({ value }) => !value,
    }),

    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seo',
      group: 'seo',
    }),
    defineField({
      name: 'ogImage',
      title: 'Share image',
      type: 'object',
      group: 'seo',
      description:
        'The picture shown when the course link is shared (WhatsApp, LinkedIn, Facebook, X…). 1200 × 630 px works best; text on it can differ per language. Leave blank to use the main photo.',
      fields: [
        defineField({ name: 'en', title: 'English', type: 'image', options: { hotspot: true } }),
        defineField({ name: 'es', title: 'Spanish', type: 'image', options: { hotspot: true } }),
      ],
    }),
  ],
  preview: {
    select: {
      title: 'title.en',
      subtitle: 'cuisine',
      media: 'image',
    },
  },
});
