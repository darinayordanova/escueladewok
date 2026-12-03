import { defineField, defineType } from 'sanity';

/** One question and its answer, in both languages. Used by a course's FAQ and the course FAQ defaults. */
export const faqItem = defineType({
  name: 'faqItem',
  title: 'Question',
  type: 'object',
  fields: [
    defineField({
      name: 'question',
      title: 'Question',
      type: 'localeString',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'answer',
      title: 'Answer',
      type: 'localeBlockContent',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: { title: 'question.en', subtitle: 'question.es' },
    prepare: ({ title, subtitle }) => ({ title: title || 'Untitled question', subtitle }),
  },
});
