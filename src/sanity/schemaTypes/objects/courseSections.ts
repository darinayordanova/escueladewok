import { defineArrayMember, defineField, defineType } from 'sanity';

/**
 * The blocks of a course page's "Page sections" list, rendered in their order by
 * src/components/sections/CourseSections/CourseSections.tsx (one `case` per type).
 */

const altField = defineField({
  name: 'alt',
  title: 'Alt text',
  type: 'localeString',
});

export const courseIntroSection = defineType({
  name: 'courseIntroSection',
  title: 'Intro',
  type: 'object',
  description: 'Opening statement, with the course description beneath it (two columns on desktop).',
  fields: [
    defineField({ name: 'eyebrow', title: 'Eyebrow', type: 'localeString', description: 'Short line above, e.g. "Master the sizzle"' }),
    defineField({ name: 'headline', title: 'Headline', type: 'localeText', description: 'One or two sentences in large type' }),
  ],
  preview: {
    select: { eyebrow: 'eyebrow.en', headline: 'headline.en' },
    prepare: ({ eyebrow, headline }) => ({
      title: 'Intro',
      subtitle: headline || eyebrow || 'Course description only',
    }),
  },
});

export const courseBannerSection = defineType({
  name: 'courseBannerSection',
  title: 'Photo banner',
  type: 'object',
  description: 'Full-width photo with a caption.',
  fields: [
    defineField({
      name: 'image',
      title: 'Image',
      type: 'image',
      options: { hotspot: true },
      fields: [altField],
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'eyebrow', title: 'Eyebrow', type: 'localeString', description: 'e.g. "Learn by doing"' }),
    defineField({ name: 'title', title: 'Caption', type: 'localeString', description: 'e.g. "Fold, toss, taste."' }),
  ],
  preview: {
    select: { title: 'title.en', media: 'image' },
    prepare: ({ title, media }) => ({
      title: 'Photo banner',
      subtitle: title,
      media,
    }),
  },
});

export const courseMenuSection = defineType({
  name: 'courseMenuSection',
  title: 'Menu',
  type: 'object',
  description: 'The dishes students cook. Their number also appears in the booking section ("four dishes…").',
  fields: [
    defineField({
      name: 'items',
      title: 'Dishes',
      type: 'array',
      of: [defineArrayMember({ type: 'menuItem' })],
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: { items: 'items' },
    prepare: ({ items }) => ({
      title: 'Menu',
      subtitle: `${items?.length ?? 0} dish${items?.length === 1 ? '' : 'es'}`,
    }),
  },
});

export const courseGallerySection = defineType({
  name: 'courseGallerySection',
  title: 'Gallery',
  type: 'object',
  description: 'Up to 3 photos. The first one is shown large.',
  fields: [
    defineField({
      name: 'images',
      title: 'Photos',
      type: 'array',
      of: [defineArrayMember({ type: 'image', options: { hotspot: true }, fields: [altField] })],
      validation: (rule) => rule.required().min(1).max(3),
    }),
  ],
  preview: {
    select: { images: 'images', media: 'images.0' },
    prepare: ({ images, media }) => ({
      title: 'Gallery',
      subtitle: `${images?.length ?? 0} photo${images?.length === 1 ? '' : 's'}`,
      media,
    }),
  },
});

export const COURSE_SECTION_TYPES = [
  courseIntroSection.name,
  courseBannerSection.name,
  courseMenuSection.name,
  courseGallerySection.name,
] as const;
