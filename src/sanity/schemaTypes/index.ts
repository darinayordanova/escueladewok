import { aboutPage } from './aboutPage';
import { giftVoucher } from './giftVoucher';
import { contactPage } from './contactPage';
import { corporateCalendar } from './corporateCalendar';
import { course } from './course';
import { courseFaqDefaults } from './courseFaqDefaults';
import { courseSession } from './courseSession';
import { homepage } from './homepage';
import { privacyPage } from './privacyPage';
import { returnCode } from './returnCode';
import { subscriber } from './subscriber';
import { termsPage } from './termsPage';
import { localeBlockContent } from './objects/localeBlockContent';
import { localeString } from './objects/localeString';
import { localeText } from './objects/localeText';
import {
  courseBannerSection,
  courseGallerySection,
  courseIntroSection,
  courseMenuSection,
} from './objects/courseSections';
import { faqItem } from './objects/faqItem';
import { menuItem } from './objects/menuItem';
import { imageGallery } from './objects/sections/imageGallery';
import { imageSection } from './objects/sections/imageSection';
import { textSection } from './objects/sections/textSection';
import { seo } from './objects/seo';
import { teamMember } from './objects/teamMember';
import { timeSlot } from './objects/timeSlot';

export const schemaTypes = [
  // Primitives / shared objects
  localeString,
  localeText,
  localeBlockContent,
  timeSlot,
  menuItem,
  faqItem,
  teamMember,
  seo,
  // Page builder section types
  textSection,
  imageSection,
  imageGallery,
  // Course page section blocks
  courseIntroSection,
  courseBannerSection,
  courseMenuSection,
  courseGallerySection,
  // Documents
  course,
  courseFaqDefaults,
  homepage,
  aboutPage,
  contactPage,
  termsPage,
  privacyPage,
  corporateCalendar,
  courseSession,
  giftVoucher,
  subscriber,
  returnCode,
];
