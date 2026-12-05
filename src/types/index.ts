import type { AllergenKey } from '@/lib/courses/allergens';

export type { AllergenKey };

// ─── Locale ───────────────────────────────────────────────────────────────────
export type Locale = 'en' | 'es';

export interface LocaleString {
  en: string;
  es: string;
}

export interface LocaleText {
  en: string;
  es: string;
}

// ─── SEO ──────────────────────────────────────────────────────────────────────
export interface LocaleStringOptional {
  en?: string;
  es?: string;
}

export interface SeoFields {
  metaTitle?: LocaleStringOptional;
  metaDescription?: LocaleStringOptional;
}

// ─── Sanity ───────────────────────────────────────────────────────────────────
export interface SanityImage {
  _type: 'image';
  asset: {
    _ref: string;
    _type: 'reference';
  };
  hotspot?: {
    x: number;
    y: number;
    height: number;
    width: number;
  };
  alt?: LocaleString;
}

export interface SanityFile {
  _type: 'file';
  asset: {
    _ref?: string;
    _type: string;
    url?: string;
    originalFilename?: string;
  };
}

// ─── Portable Text ────────────────────────────────────────────────────────────
// Using a loose type to avoid coupling to @portabletext/types internals.
// The PortableText renderer accepts this shape at runtime.
export type PortableTextBlock = {
  _type: string;
  _key: string;
  [key: string]: unknown;
};

export interface LocaleBlockContent {
  en: PortableTextBlock[];
  es: PortableTextBlock[];
}

// ─── Page builder sections ────────────────────────────────────────────────────
export interface TextSection {
  _type: 'textSection';
  _key: string;
  heading?: LocaleString;
  body: LocaleBlockContent;
}

export interface ImageSection {
  _type: 'imageSection';
  _key: string;
  image: SanityImage;
  caption?: LocaleString;
}

export interface GalleryImage extends SanityImage {
  _key: string;
  caption?: LocaleString;
}

export interface ImageGallery {
  _type: 'imageGallery';
  _key: string;
  heading?: LocaleString;
  images: GalleryImage[];
}

export type CourseSection = TextSection | ImageSection | ImageGallery;

// ─── Menu ─────────────────────────────────────────────────────────────────────
export interface MenuItem {
  _key: string;
  name: LocaleString;
  description?: LocaleString;
}

// ─── FAQ ──────────────────────────────────────────────────────────────────────
/** One question of a course's FAQ or the course FAQ defaults (Sanity `faqItem`). */
export interface FaqItemDoc {
  _key: string;
  question?: LocaleStringOptional;
  answer?: Partial<LocaleBlockContent>;
}

// ─── Content models ───────────────────────────────────────────────────────────
export type CuisineType = 'chinese' | 'korean' | 'japanese' | 'thai' | 'vietnamese' | 'valentines';

export interface TimeSlot {
  _key: string;
  startTime: string; // "HH:MM"
  dates: string[];   // "YYYY-MM-DD"[]
}

export interface CourseIntro {
  eyebrow?: LocaleString;
  headline?: LocaleText;
}

export interface CourseBanner {
  image?: SanityImage;
  eyebrow?: LocaleString;
  title?: LocaleString;
}

/** One block of a course page's "Page sections" (src/sanity/schemaTypes/objects/courseSections.ts). */
export type CoursePageSection =
  | ({ _type: 'courseIntroSection'; _key: string } & CourseIntro)
  | ({ _type: 'courseBannerSection'; _key: string } & CourseBanner)
  | { _type: 'courseMenuSection'; _key: string; items?: MenuItem[] }
  | { _type: 'courseGallerySection'; _key: string; images?: (SanityImage & { _key: string })[] };

export interface Course {
  _id: string;
  _type: 'course';
  title: LocaleString;
  slug: { current: string };
  /** The URL slug on Spanish pages; falls back to `slug`. Bookings always use `slug`. */
  slugEs?: { current: string };
  description?: LocaleBlockContent;
  image?: SanityImage;
  price: number;
  currency: string;
  duration: number;
  maxParticipants: number;
  cuisine?: CuisineType;
  timeSlots?: TimeSlot[];
  /** The page's blocks, in order. Read through getCourseSections(), which falls back to the old fields. */
  sections?: CoursePageSection[];
  /** @deprecated Old page fields, moved into `sections` by scripts/migrate-course-sections.mjs */
  intro?: CourseIntro;
  /** @deprecated See `intro`. */
  banner?: CourseBanner;
  /** @deprecated See `intro`. */
  gallery?: (SanityImage & { _key: string })[];
  allergenList?: AllergenKey[];
  /** @deprecated See `intro`. */
  menu?: MenuItem[];
  /** Optional free-text allergen notes, shown under the allergen list */
  allergens?: LocaleBlockContent;
  /** This course's questions; when empty, the page shows the course FAQ defaults */
  faq?: FaqItemDoc[];
  instructor?: LocaleString;
  featured?: boolean;
  seo?: SeoFields;
  /** Picture for link previews, one per language; falls back to the main image */
  ogImage?: Partial<Record<Locale, SanityImage>>;
}

/** A single expanded occurrence: one course on one specific date at one time */
export interface CourseOccurrence {
  course: Course;
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:MM"
  endTime: string;    // "HH:MM" — derived from course.duration
}

/** An occurrence with its live availability — what listing cards display */
export interface ListedOccurrence extends CourseOccurrence {
  spotsLeft: number;
  bookingOpen: boolean;
}

/** Flat date entry used on the detail page dropdown */
export interface DateEntry {
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:MM"
  endTime: string;    // "HH:MM"
}

// ─── Team & pages ─────────────────────────────────────────────────────────────
export interface TeamMember {
  _key: string;
  name: string;
  role?: LocaleString;
  bio?: LocaleText;
  image?: SanityImage;
}

export interface AboutPage {
  _id: string;
  _type: 'aboutPage';
  title: LocaleString;
  subtitle?: LocaleText;
  content?: CourseSection[];
  teamTitle?: LocaleString;
  team?: TeamMember[];
}

export interface LegalPage {
  _id: string;
  title: LocaleString;
  lastUpdated?: string; // "YYYY-MM-DD"
  content?: LocaleBlockContent;
}

export interface ContactPage {
  _id: string;
  _type: 'contactPage';
  title: LocaleString;
  subtitle?: LocaleText;
  email?: string;
  phone?: string;
  address?: LocaleText;
  formTitle?: LocaleString;
  successMessage?: LocaleText;
}

export interface HowItWorksStep {
  _key: string;
  title: LocaleString;
  description?: LocaleText;
}

export interface Testimonial {
  _key: string;
  quote: LocaleText;
  author: string;
  course?: { title: LocaleString; slug: string } | null;
  dateTaken?: string; // "YYYY-MM-DD" — only month/year are displayed
}

export interface HomeGalleryImage extends SanityImage {
  _key: string;
  crop?: { top: number; bottom: number; left: number; right: number };
  caption?: LocaleString;
  lqip?: string;
  dimensions?: { width: number; height: number };
}

export interface HomeGalleryVideo {
  _type: 'galleryVideo';
  _key: string;
  videoUrl: string;
  mimeType?: string;
  poster?: SanityImage & { crop?: HomeGalleryImage['crop'] };
  alt?: LocaleString;
  caption?: LocaleString;
  lqip?: string;
}

export type HomeGalleryItem = HomeGalleryImage | HomeGalleryVideo;

export interface Homepage {
  _id: string;
  _type: 'homepage';
  heroTitle: LocaleString;
  heroSubtitle: LocaleText;
  heroCtaLabel: LocaleString;
  featuredCoursesTitle: LocaleString;
  howItWorksTitle?: LocaleString;
  howItWorksSteps?: HowItWorksStep[];
  testimonialsTitle?: LocaleString;
  testimonials?: Testimonial[];
  galleryTitle?: LocaleString;
  galleryImages?: HomeGalleryItem[];
  seo?: SeoFields;
}

// ─── Course sessions & bookings ───────────────────────────────────────────────
export type AttendeeStatus = 'pending' | 'confirmed' | 'cancelled';

/** One booking in a course session (the field is still called `attendees`) */
export interface Attendee {
  _key: string;
  /** How many people the booking is for. Missing on entries saved before it existed: one each. */
  guests?: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: AttendeeStatus;
  stripeSessionId: string;
  stripePaymentIntentId?: string;
  amount: number;
  currency: string;
  bookedAt: string;
  dietaryRestrictions?: string;
  /** The language they booked in */
  locale?: Locale;
  /** When the pre-class email is or was sent */
  preClassEmailAt?: string;
  preClassEmailId?: string;
  /** "YYYY-MM-DD HH:MM" of the class the email was scheduled for */
  preClassEmailFor?: string;
  /** When the thank-you email (recipes, review) is or was sent */
  postClassEmailAt?: string;
  postClassEmailId?: string;
}

export interface CourseSession {
  _id: string;
  _type: 'courseSession';
  course?: { _ref: string };
  courseTitle: string;
  courseSlug: string;
  date: string;       // "YYYY-MM-DD"
  startTime: string;  // "HH:MM"
  endTime: string;    // "HH:MM"
  attendees: Attendee[];
}

/** Map of "YYYY-MM-DD|HH:MM" → confirmed attendee count */
export type BookingCountMap = Record<string, number>;

// ─── Cart ─────────────────────────────────────────────────────────────────────

export interface CartItem {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  price: number;
  currency: string;
  maxParticipants: number;
  quantity: number;
}

// ─── Email ────────────────────────────────────────────────────────────────────
export interface ConfirmationEmailData {
  to: string;
  recipientName: string;
  items: {
    courseName: string;
    courseDate: string;  // YYYY-MM-DD
    timeRange: string;   // "18:30 – 21:30"
    quantity: number;
  }[];
  amount: number;
  currency: string;
  locale: Locale;
}
