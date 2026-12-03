import type { Course } from '@/types';

type CourseSlugs = Pick<Course, 'slug' | 'slugEs'>;

/** The course's URL slug in a language: the Spanish slug on Spanish pages when it has one. */
export function courseSlugFor(course: CourseSlugs, locale: string): string {
  return (locale === 'es' && course.slugEs?.current) || course.slug.current;
}

/**
 * The course page's app route in a language, e.g. '/courses/wok-basico' for Spanish.
 * Pass it to Link (which turns '/courses' into '/cursos') or to localePath.
 */
export function coursePath(course: CourseSlugs, locale: string): string {
  return `/courses/${courseSlugFor(course, locale)}`;
}
