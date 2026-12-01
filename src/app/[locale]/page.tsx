import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import ChristmasPromo from '@/components/sections/ChristmasPromo/ChristmasPromo';
import CourseCard from '@/components/sections/CourseCard/CourseCard';
import CourseGrid from '@/components/sections/CourseGrid/CourseGrid';
import CtaBanner from '@/components/sections/CtaBanner/CtaBanner';
import Hero from '@/components/sections/Hero/Hero';
import HowItWorks from '@/components/sections/HowItWorks/HowItWorks';
import PhotoGallery from '@/components/sections/PhotoGallery/PhotoGallery';
import Testimonials from '@/components/sections/Testimonials/Testimonials';
import UpcomingClasses from '@/components/sections/UpcomingClasses/UpcomingClasses';
import ValentinesPromo from '@/components/sections/ValentinesPromo/ValentinesPromo';
import Link from '@/components/ui/Link/Link';
import { sanityClient } from '@/lib/sanity/client';
import { allCoursesQuery, featuredCoursesQuery, homepageQuery } from '@/lib/sanity/queries';
import { buildPageMetadata, pageOgImage } from '@/lib/seo';
import type { Course, Homepage, Locale } from '@/types';

import styles from './page.module.scss';


interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params;
  const l = locale as Locale;
  const [t, homepage] = await Promise.all([
    getTranslations({ locale, namespace: 'metadata' }),
    sanityClient.fetch<Homepage>(homepageQuery),
  ]);

  return buildPageMetadata({
    locale,
    path: '',
    image: pageOgImage('home', locale),
    title: homepage?.seo?.metaTitle?.[l] || t('title'),
    description: homepage?.seo?.metaDescription?.[l] || t('description'),
  });
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;
  const tCta = await getTranslations({ locale, namespace: 'cta' });

  const [homepage, featuredCourses, allCourses] = await Promise.all([
    sanityClient.fetch<Homepage>(homepageQuery),
    sanityClient.fetch<Course[]>(featuredCoursesQuery),
    sanityClient.fetch<Course[]>(allCoursesQuery),
  ]);

  return (
    <>
      {homepage && <Hero data={homepage} locale={locale as Locale} />}
      {/* Seasonal blocks: each shows only in its own season */}
      <ChristmasPromo locale={locale} />
      <ValentinesPromo locale={locale} />
 <section className="bg-alt py-10 py-md-16">
        <div className="container">
          <FeaturedSection
            homepage={homepage}
            courses={featuredCourses}
            locale={locale as Locale}
          />
        </div>
      </section>
      <HowItWorks
        title={homepage?.howItWorksTitle}
        steps={homepage?.howItWorksSteps}
        locale={locale as Locale}
      />

      <UpcomingClasses courses={allCourses} locale={locale as Locale} />

      <Testimonials
        title={homepage?.testimonialsTitle}
        testimonials={homepage?.testimonials}
        locale={locale as Locale}
      />

      <PhotoGallery
        title={homepage?.galleryTitle}
        images={homepage?.galleryImages}
        locale={locale as Locale}
      />

      <CtaBanner
        className="bg-alt"
        headingLines={[tCta('headingLine1'), tCta('headingLine2'), tCta('headingLine3')]}
        sub={tCta('sub')}
        cta={{ label: tCta('cta'), href: '/courses' }}
      />

    </>
  );
}

function FeaturedSection({
  homepage,
  courses,
  locale,
}: {
  homepage: Homepage | null;
  courses: Course[];
  locale: Locale;
}) {
  const t = useTranslations('home');

  if (!courses || courses.length === 0) return null;

  return (
    <>
      <p className="overline text-center color-primary mb-4">{t('featuredCoursesLabel')}</p>
      <h2 className='h4 text-center mt-no mb-10'>
        {homepage?.featuredCoursesTitle?.[locale] ?? t('featuredCourses')}
      </h2>
      <CourseGrid
        items={courses}
        getKey={(course) => course._id}
        renderItem={(course) => <CourseCard course={course} locale={locale} />}
      />
      <div className={`mt-10 text-center`}>
        <Link href="/courses" hasArrow className={`color-primary font-semibold ${styles.viewAllLink}`}>
          {t('viewAllCourses')} 
        </Link>
      </div>
    </>
  );
}
