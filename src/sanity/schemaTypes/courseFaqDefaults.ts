import { defineArrayMember, defineField, defineType } from 'sanity';

/** The standard class questions: copied into each new course's FAQ, and listed under "Classes" on the FAQ page. */
export const courseFaqDefaults = defineType({
  name: 'courseFaqDefaults',
  title: 'Course FAQ (defaults)',
  type: 'document',
  fields: [
    defineField({
      name: 'items',
      title: 'Questions',
      type: 'array',
      description:
        'A new course starts with a copy of these, which can then be changed for that course alone. Changes here do not update courses that already exist. These are also the "Classes" questions on the FAQ page.',
      of: [defineArrayMember({ type: 'faqItem' })],
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Course FAQ (defaults)' }),
  },
});
