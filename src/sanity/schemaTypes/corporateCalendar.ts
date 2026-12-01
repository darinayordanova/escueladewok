import { defineField, defineType } from 'sanity';

import { MultiDateCalendar } from '../components/MultiDateCalendar';

/** The corporate enquiry form's calendar: closed days (can't be picked) and days with no availability (noted). */
export const corporateCalendar = defineType({
  name: 'corporateCalendar',
  title: 'Corporate Calendar',
  type: 'document',
  fields: [
    defineField({
      name: 'blockedDates',
      title: 'No availability',
      description:
        'Click the days to show as "No availability" in the corporate form\'s calendar. Days with a booked public class show "Limited availability" on their own.',
      type: 'array',
      of: [{ type: 'date' }],
      components: { input: MultiDateCalendar },
    }),
    defineField({
      name: 'closedDates',
      title: 'Closed',
      description:
        'Click the days we are closed, such as Christmas and other holidays. They are greyed out in the corporate form\'s calendar and can\'t be picked.',
      type: 'array',
      of: [{ type: 'date' }],
      components: { input: MultiDateCalendar },
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Corporate Calendar' }),
  },
});
