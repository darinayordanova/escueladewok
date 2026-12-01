import en from '@/i18n/messages/en.json';
import { courseSummary, courseUrl, loadCatalog, occurrenceUrl, pageUrl } from '@/lib/agents/catalog';
import { EMPTY_CLASS_CUTOFF_HOURS } from '@/lib/courses/timeslots';
import { SITE_NAME, SITE_URL, SOCIAL_LINKS, STUDIO_ADDRESS } from '@/lib/seo';
import { PHYSICAL_FEE, VOUCHER_OPTIONS } from '@/lib/vouchers';
import type { ListedOccurrence } from '@/types';

/** How many upcoming classes the file lists; the rest are in /classes.json */
const UPCOMING = 20;

const corporate = en.corporatePage;
const strip = (text: string) => text.replace(/<\/?\w+>/g, '');
const money = (amount: number, currency = 'EUR') => `${amount} ${currency.toUpperCase()}`;
const hours = (minutes: number) => (minutes % 60 ? `${(minutes / 60).toFixed(1)} hours` : `${minutes / 60} hours`);

function whenLine(occ: ListedOccurrence) {
  const day = new Date(`${occ.date}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
  const state = !occ.bookingOpen ? 'booking closed' : occ.spotsLeft > 0 ? `${occ.spotsLeft} spots left` : 'full';
  return `- ${day}, ${occ.startTime}–${occ.endTime}: [${occ.course.title.en}](${occurrenceUrl('en', occ)}) (${state})`;
}

/**
 * /llms.txt: a plain summary of Wok Lab for AI assistants and agents (https://llmstxt.org).
 * Built from Sanity and the site's own English copy on each request, so prices and dates stay true.
 */
export async function GET() {
  const { courses, occurrences, contact } = await loadCatalog();
  const address = `${STUDIO_ADDRESS.streetAddress}, ${STUDIO_ADDRESS.postalCode} ${STUDIO_ADDRESS.addressLocality}, Spain`;

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> Asian cooking classes in central Madrid (${address}). Small public classes in English and Spanish, private team-building events for companies, and gift vouchers. The website is in English (${pageUrl('en', '')}) and Spanish (${pageUrl('es', '')}).`,
    '',
    '## Public classes',
    '',
    `Book a seat on a class online; prices are per person and paid when booking. A class with no bookings closes ${EMPTY_CLASS_CUTOFF_HOURS} hours before it starts; once someone has booked, it stays open until the start time.`,
    '',
    ...courses.map((course) => {
      const facts = [course.cuisine && `${course.cuisine[0].toUpperCase()}${course.cuisine.slice(1)} cuisine`, hours(course.duration), `${money(course.price, course.currency)} per person`, `up to ${course.maxParticipants} people`]
        .filter(Boolean)
        .join(', ');
      const summary = courseSummary(course, 'en');
      return `- [${course.title.en}](${courseUrl('en', course.slug.current)}): ${facts}.${summary ? ` ${summary}` : ''}`;
    }),
    '',
    '## Upcoming classes',
    '',
    ...(occurrences.length
      ? [
          ...occurrences.slice(0, UPCOMING).map(whenLine),
          '',
          `All upcoming classes, with spots left and booking links, as JSON: ${SITE_URL}/classes.json. Calendar: ${pageUrl('en', '/calendar')}`,
        ]
      : [`No classes are scheduled right now. Check ${pageUrl('en', '/calendar')} or ${SITE_URL}/classes.json later.`]),
    '',
    '## Team-building and private events',
    '',
    `[${corporate.meta.title}](${pageUrl('en', '/corporate')}): ${corporate.meta.description}`,
    '',
    `- ${corporate.hero.facts.group}, ${corporate.hero.facts.duration}. ${corporate.hero.facts.language}.`,
    `- Formats: ${(['wokLab', 'office', 'online'] as const).map((f) => `${corporate.formats[f].title.toLowerCase()} (${corporate.formats[f].text})`).join('; ')}.`,
    `- Menus: ${(['foldFryFeast', 'spicePullSlurp'] as const)
      .map((m) => `${corporate.menus[m].name} (${Object.values(corporate.menus[m].dishes).map((d) => d.name).join(', ')})`)
      .join('; ')}. The menu can be adapted to the group.`,
    `- The session: ${Object.values(corporate.session.steps).map((s) => s.title.toLowerCase()).join(', then ')}.`,
    `- Cook for Others: ${strip(corporate.impact.text)}`,
    `- ${corporate.faq.items.price.a}`,
    `- To request a proposal, fill in the form at ${pageUrl('en', '/corporate')}#enquire (name, email, phone, format, group size, preferred dates, menu). The team replies by email with available dates and a price.`,
    '',
    '## Gift vouchers',
    '',
    `[Gift vouchers](${pageUrl('en', '/vouchers')}): ${en.vouchers.metaDescription}`,
    '',
    ...VOUCHER_OPTIONS.map((o) => `- ${money(o.amount)}: ${en.vouchers.options[o.key].toLowerCase()}`),
    `- Digital (PDF by email, on a date up to 30 days ahead) or a printed card posted within Spain (+${money(PHYSICAL_FEE)}). Valid for 12 months on any class.`,
    '',
    '## Visit and contact',
    '',
    `- Address: ${address}. ${corporate.faq.items.where.a}`,
    ...(contact?.email ? [`- Email: ${contact.email}`] : []),
    ...(contact?.phone ? [`- Phone: ${contact.phone}`] : []),
    `- Contact page: ${pageUrl('en', '/contact')}`,
    ...SOCIAL_LINKS.map((url) => `- ${url.includes('instagram') ? 'Instagram' : 'Facebook'}: ${url}`),
    '',
    '## More',
    '',
    `- [FAQ](${pageUrl('en', '/faq')})`,
    `- [About](${pageUrl('en', '/about')})`,
    `- [Terms](${pageUrl('en', '/terms')}) and [privacy](${pageUrl('en', '/privacy')})`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
