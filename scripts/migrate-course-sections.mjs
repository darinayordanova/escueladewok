// One-off: move each course's old page fields (intro, banner, menu, gallery) into its
// "Page sections" list, in the order the page showed them: Intro, Photo banner, Menu, Gallery.
//
//   node --env-file=.env.local scripts/migrate-course-sections.mjs          # dry run, changes nothing
//   node --env-file=.env.local scripts/migrate-course-sections.mjs --apply  # do it
//
// Published courses and their drafts are both updated. A course that already has
// sections is skipped, so running it twice is safe. The old fields are removed in the
// same patch; until a course is moved, the site keeps showing it from the old fields.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(`${process.cwd()}/package.json`);
const { createClient } = require('next-sanity');

const APPLY = process.argv.includes('--apply');
const OLD_FIELDS = ['intro', 'banner', 'menu', 'gallery'];

const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET ?? 'production',
  apiVersion: '2025-01-01',
  useCdn: false,
  token: process.env.SANITY_WRITE_TOKEN,
  perspective: 'raw',
});

const key = () => randomUUID().replace(/-/g, '').slice(0, 12);

/** The same blocks src/lib/courses/courseSections.ts builds from the old fields. */
function sectionsFrom(doc) {
  const { intro, banner, menu, gallery } = doc;
  // GROQ returns null, not undefined, for a field the document doesn't have
  const strip = (obj) => {
    const { _type, ...rest } = obj ?? {};
    return rest;
  };
  return [
    { _type: 'courseIntroSection', _key: key(), ...strip(intro) },
    ...(banner?.image ? [{ _type: 'courseBannerSection', _key: key(), ...strip(banner) }] : []),
    ...(menu?.length ? [{ _type: 'courseMenuSection', _key: key(), items: menu }] : []),
    ...(gallery?.length ? [{ _type: 'courseGallerySection', _key: key(), images: gallery }] : []),
  ];
}

const courses = await client.fetch('*[_type == "course"]{ _id, "title": title.en, sections, intro, banner, menu, gallery }');

console.log(`${APPLY ? 'APPLYING' : 'DRY RUN'}: ${courses.length} course document(s)`);
let moved = 0;
for (const doc of courses) {
  if (Array.isArray(doc.sections)) {
    console.log(`  SKIP ${doc._id} (${doc.title}): already has sections`);
    continue;
  }
  const sections = sectionsFrom(doc);
  console.log(`  ${doc._id} (${doc.title}): ${sections.map((s) => s._type.replace(/^course|Section$/g, '')).join(' → ')}`);
  if (!APPLY) continue;

  await client.patch(doc._id).set({ sections }).unset(OLD_FIELDS).commit();
  moved++;
}
console.log(APPLY ? `Done: moved ${moved}.` : 'Nothing changed. Re-run with --apply to move them.');
