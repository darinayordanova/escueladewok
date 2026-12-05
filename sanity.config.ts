import { visionTool } from '@sanity/vision';
import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';

import { DownloadParticipantsAction } from './src/sanity/actions/downloadParticipants';
import { MoveBookingAction } from './src/sanity/actions/moveBooking';
import { syncCalendarAfter } from './src/sanity/actions/syncCalendarAfter';
import { PastSessionStyles } from './src/sanity/components/SessionPreview';
import { schemaTypes } from './src/sanity/schemaTypes';

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID!;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET ?? 'production';

// Document types that should only ever have one instance
const singletons = new Set(['homepage', 'aboutPage', 'contactPage', 'termsPage', 'privacyPage', 'corporateCalendar', 'courseFaqDefaults']);

export default defineConfig({
  basePath: '/studio',
  projectId,
  dataset,
  title: 'Wok Lab',
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title('Content')
          .items([
            // ─── Singleton pages ────────────────────────────────────────────
            S.listItem()
              .title('Homepage')
              .child(S.document().schemaType('homepage').documentId('homepage')),
            S.listItem()
              .title('About Page')
              .child(S.document().schemaType('aboutPage').documentId('aboutPage')),
            S.listItem()
              .title('Contact Page')
              .child(S.document().schemaType('contactPage').documentId('contactPage')),
            S.listItem()
              .title('Terms of Service')
              .child(S.document().schemaType('termsPage').documentId('termsPage')),
            S.listItem()
              .title('Privacy Policy')
              .child(S.document().schemaType('privacyPage').documentId('privacyPage')),
            S.listItem()
              .title('Corporate Calendar')
              .child(S.document().schemaType('corporateCalendar').documentId('corporateCalendar')),

            S.divider(),

            // ─── Collections ────────────────────────────────────────────────
            S.documentTypeListItem('course').title('Courses'),
            S.listItem()
              .title('Course FAQ (defaults)')
              .child(S.document().schemaType('courseFaqDefaults').documentId('courseFaqDefaults')),
            S.listItem()
              .id('courseSession') // keeps the address (and old links) /studio/structure/courseSession
              .title('Bookings')
              .schemaType('courseSession')
              .child(
                S.documentTypeList('courseSession')
                  .title('Bookings')
                  // Newest class date first, then start time (past classes are faded, see SessionPreview)
                  .defaultOrdering([
                    { field: 'date', direction: 'desc' },
                    { field: 'startTime', direction: 'desc' },
                  ]),
              ),
            S.documentTypeListItem('subscriber').title('Subscribers'),
            S.documentTypeListItem('returnCode').title('Return codes (after-class QR)'),
          ]),
    }),
    visionTool({ defaultApiVersion: '2025-01-01' }),
  ],
  studio: {
    components: { layout: PastSessionStyles },
  },
  document: {
    actions: (prev, { schemaType }) => {
      if (schemaType === 'courseSession') {
        // First = the big button. MoveBookingAction steps aside while there are unpublished edits, so Publish is
        return [MoveBookingAction, ...prev, DownloadParticipantsAction];
      }
      if (schemaType === 'course') {
        // Dates added or removed: update the bookings Google Calendar straight away
        return prev.map((action) =>
          ['publish', 'unpublish', 'delete'].includes(action.action ?? '') ? syncCalendarAfter(action) : action,
        );
      }
      return prev;
    },
  },
  schema: {
    types: schemaTypes,
    // Hide singleton types from the "create new document" menu
    templates: (prev) =>
      prev.filter((template) => !singletons.has(template.schemaType) && !['subscriber', 'returnCode'].includes(template.schemaType)),
  },
});
