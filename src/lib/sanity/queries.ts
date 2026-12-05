import { groq } from 'next-sanity';

import { CONFIRMED_SEATS } from '@/lib/bookings/seats';

export const homepageQuery = groq`
  *[_type == "homepage" && _id == "homepage"][0] {
    _id,
    heroTitle,
    heroSubtitle,
    heroCtaLabel,
    featuredCoursesTitle,
    howItWorksTitle,
    "howItWorksSteps": howItWorksSteps[] { _key, title, description },
    testimonialsTitle,
    "testimonials": testimonials[] {
      _key,
      quote,
      author,
      dateTaken,
      "course": course-> { title, "slug": slug.current }
    },
    galleryTitle,
    "galleryImages": galleryImages[] {
      _key,
      _type,
      alt,
      caption,
      _type == "image" => {
        asset,
        crop,
        hotspot,
        "lqip": asset->metadata.lqip,
        "dimensions": asset->metadata.dimensions { width, height }
      },
      _type == "galleryVideo" => {
        "videoUrl": asset->url,
        "mimeType": asset->mimeType,
        poster { _type, asset, crop, hotspot },
        "lqip": poster.asset->metadata.lqip
      }
    },
    seo,
  }
`;

// ─── Shared timeSlots projection ──────────────────────────────────────────────
// Dates are sorted ascending within each slot so the first date is always
// the soonest. Expansion + future-filtering is done client-side.
const timeSlotsProjection = groq`
  "timeSlots": timeSlots[] {
    _key,
    startTime,
    "dates": dates[] | order(@)
  }
`;

// ─── Queries ──────────────────────────────────────────────────────────────────

export const featuredCoursesQuery = groq`
  *[_type == "course" && featured == true] | order(_createdAt desc) {
    _id,
    title,
    slug,
    slugEs,
    description,
    image,
    price,
    currency,
    duration,
    cuisine,
    instructor,
    featured,
    ${timeSlotsProjection}
  }
`;

export const allCoursesQuery = groq`
  *[_type == "course"] | order(_createdAt desc) {
    _id,
    title,
    slug,
    slugEs,
    description,
    image,
    price,
    currency,
    duration,
    maxParticipants,
    cuisine,
    instructor,
    ${timeSlotsProjection}
  }
`;

// Titles and photos of the classes in a booking (success page)
export const bookedCoursesQuery = groq`
  *[_type == "course" && slug.current in $slugs] { "slug": slug.current, title, image }
`;

// Matches the main slug or the Spanish one: the page redirects to the right one for its language.
// intro, banner, gallery and menu are the old page fields: the page falls back to them
// (getCourseSections) until a course is moved into `sections`.
export const courseBySlugQuery = groq`
  *[_type == "course" && (slug.current == $slug || slugEs.current == $slug)][0] {
    _id,
    title,
    slug,
    slugEs,
    description,
    image,
    price,
    currency,
    duration,
    maxParticipants,
    cuisine,
    instructor,
    ${timeSlotsProjection},
    "sections": sections[] {
      ...,
      _type == "courseMenuSection" => {
        "items": items[] { _key, name, description, image { ..., asset-> } }
      }
    },
    intro,
    banner,
    gallery,
    "menu": menu[] {
      _key,
      name,
      description,
      image { ..., asset-> }
    },
    allergenList,
    allergens,
    faq,
    seo,
    ogImage,
  }
`;

// The standard class questions: a course's FAQ when it has none of its own, and the FAQ page's "Classes"
export const courseFaqDefaultsQuery = groq`
  *[_id == "courseFaqDefaults"][0].items
`;

/**
 * Returns confirmed attendee counts per date/time for a course.
 * Used to build the BookingCountMap on the detail page.
 */
export const confirmedBookingsForCourseQuery = groq`
  *[_type == "courseSession" && courseSlug == $courseSlug] {
    date,
    startTime,
    "confirmedCount": ${CONFIRMED_SEATS}
  }
`;

/**
 * Returns confirmed attendee counts for ALL course sessions.
 * Used to show spots left on course cards.
 */
export const allBookingCountsQuery = groq`
  *[_type == "courseSession"] {
    courseSlug,
    date,
    startTime,
    "confirmedCount": ${CONFIRMED_SEATS}
  }
`;

export const aboutPageQuery = groq`
  *[_type == "aboutPage"][0] {
    _id,
    title,
    subtitle,
    "content": content[] {
      ...,
      _type == "imageSection" => { ..., image { ..., asset-> } },
      _type == "imageGallery" => { ..., images[] { ..., asset-> } }
    },
    teamTitle,
    team[] {
      _key,
      name,
      role,
      bio,
      image { ..., asset-> }
    }
  }
`;

export const contactPageQuery = groq`
  *[_type == "contactPage"][0] {
    _id,
    title,
    subtitle,
    email,
    phone,
    address,
    formTitle,
    successMessage,
  }
`;

export const termsPageQuery = groq`
  *[_type == "termsPage"][0] {
    _id,
    title,
    lastUpdated,
    content
  }
`;

export const privacyPageQuery = groq`
  *[_type == "privacyPage"][0] {
    _id,
    title,
    lastUpdated,
    content
  }
`;

/** When each piece of content behind the sitemap last changed, for its <lastmod> dates. */
export const sitemapQuery = groq`{
  "courses": *[_type == "course" && defined(slug.current)] { "slug": slug.current, "slugEs": slugEs.current, _updatedAt },
  "homepage": *[_type == "homepage" && _id == "homepage"][0]._updatedAt,
  "about": *[_type == "aboutPage"][0]._updatedAt,
  "contact": *[_type == "contactPage"][0]._updatedAt
}`;

export const courseSlugParams = groq`
  *[_type == "course" && defined(slug.current)] {
    "slug": slug.current
  }
`;
