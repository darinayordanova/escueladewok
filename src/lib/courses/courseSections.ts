import type { Course, CoursePageSection, MenuItem } from '@/types';

/**
 * A course page's blocks in order: its "Page sections", or — for a course not yet moved
 * by scripts/migrate-course-sections.mjs — the same blocks built from the old fields,
 * in the order the page used to show them.
 */
export function getCourseSections(course: Course): CoursePageSection[] {
  if (course.sections) return course.sections;

  const { intro, banner, menu, gallery } = course;
  return [
    { _type: 'courseIntroSection', _key: 'legacy-intro', ...intro },
    ...(banner?.image ? [{ _type: 'courseBannerSection' as const, _key: 'legacy-banner', ...banner }] : []),
    ...(menu?.length ? [{ _type: 'courseMenuSection' as const, _key: 'legacy-menu', items: menu }] : []),
    ...(gallery?.length ? [{ _type: 'courseGallerySection' as const, _key: 'legacy-gallery', images: gallery }] : []),
  ];
}

/** The dishes of the page's Menu block, if it has one. */
export function menuItemsOf(sections: CoursePageSection[]): MenuItem[] {
  const menu = sections.find((s) => s._type === 'courseMenuSection');
  return menu?._type === 'courseMenuSection' ? menu.items ?? [] : [];
}
