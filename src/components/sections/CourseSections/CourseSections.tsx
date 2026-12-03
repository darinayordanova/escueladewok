import CourseBanner from '@/components/sections/CourseBanner/CourseBanner';
import CourseGallery from '@/components/sections/CourseGallery/CourseGallery';
import CourseIntro from '@/components/sections/CourseIntro/CourseIntro';
import CourseMenu from '@/components/sections/CourseMenu/CourseMenu';
import type { DayPart } from '@/lib/courses/timeslots';
import type { CoursePageSection, Locale, PortableTextBlock } from '@/types';

interface CourseSectionsProps {
  sections: CoursePageSection[];
  locale: Locale;
  /** The course description, shown in the Intro block (or on its own when there is none). */
  description?: PortableTextBlock[];
  /** When the class runs, for the menu's copy. */
  dayPart: DayPart;
}

/** A course page's "Page sections", in the order set in Sanity: one `case` per block type. */
export default function CourseSections({ sections, locale, description, dayPart }: CourseSectionsProps) {
  const hasIntro = sections.some((s) => s._type === 'courseIntroSection');

  return (
    <>
      {/* The description always shows, even if the Intro block was removed */}
      {!hasIntro && description && <CourseIntro body={description} />}
      {sections.map((section) => {
        switch (section._type) {
          case 'courseIntroSection':
            return (
              <CourseIntro
                key={section._key}
                eyebrow={section.eyebrow?.[locale]}
                headline={section.headline?.[locale]}
                body={description}
              />
            );
          case 'courseBannerSection':
            return section.image ? (
              <CourseBanner
                key={section._key}
                image={section.image}
                alt={section.image.alt?.[locale] ?? ''}
                eyebrow={section.eyebrow?.[locale]}
                title={section.title?.[locale]}
              />
            ) : null;
          case 'courseMenuSection':
            return section.items?.length ? (
              <CourseMenu key={section._key} items={section.items} locale={locale} dayPart={dayPart} />
            ) : null;
          case 'courseGallerySection':
            return section.images?.length ? (
              <CourseGallery key={section._key} images={section.images} locale={locale} />
            ) : null;
          default: {
            // A block type added in Sanity but not here yet: skip it, and fail type-checking until it's handled
            const unhandled: never = section;
            void unhandled;
            return null;
          }
        }
      })}
    </>
  );
}
