import { courseUrl, loadCatalog, occurrenceUrl, pageUrl } from '@/lib/agents/catalog';
import { EMPTY_CLASS_CUTOFF_HOURS, toMadridISOString } from '@/lib/courses/timeslots';
import { SITE_NAME, SITE_URL, STUDIO_ADDRESS } from '@/lib/seo';

/**
 * Every upcoming public class as JSON, for AI agents and assistants that answer "is there a
 * class on…?" or book one. Linked from /llms.txt. Read live from Sanity on each request.
 */
export async function GET() {
  const { courses, occurrences } = await loadCatalog();

  const body = {
    name: SITE_NAME,
    description: 'Upcoming public Asian cooking classes at Wok Lab, Madrid. Prices are per person.',
    website: SITE_URL,
    generatedAt: new Date().toISOString(),
    timeZone: 'Europe/Madrid',
    location: STUDIO_ADDRESS,
    howToBook: {
      steps: 'Open the bookingUrl of the class (English or Spanish), choose the number of people and pay online. A class can be booked while "bookable" is true.',
      rules: `A class with no bookings closes ${EMPTY_CLASS_CUTOFF_HOURS} hours before it starts; once someone has booked it stays open until the start time.`,
      privateEvents: pageUrl('en', '/corporate'),
      giftVouchers: pageUrl('en', '/vouchers'),
    },
    courses: courses.map((course) => ({
      slug: course.slug.current,
      title: { en: course.title.en, es: course.title.es },
      cuisine: course.cuisine ?? null,
      durationMinutes: course.duration,
      pricePerPerson: course.price,
      currency: course.currency,
      maxParticipants: course.maxParticipants,
      url: { en: courseUrl('en', course.slug.current), es: courseUrl('es', course.slug.current) },
    })),
    classes: occurrences.map((occ) => ({
      course: occ.course.slug.current,
      title: { en: occ.course.title.en, es: occ.course.title.es },
      cuisine: occ.course.cuisine ?? null,
      start: toMadridISOString(occ.date, occ.startTime),
      end: toMadridISOString(occ.date, occ.endTime),
      pricePerPerson: occ.course.price,
      currency: occ.course.currency,
      spotsLeft: occ.spotsLeft,
      bookable: occ.bookingOpen && occ.spotsLeft > 0,
      bookingUrl: { en: occurrenceUrl('en', occ), es: occurrenceUrl('es', occ) },
    })),
  };

  return Response.json(body, {
    headers: {
      // Fresh enough for spots left, without hitting Sanity on every read
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
