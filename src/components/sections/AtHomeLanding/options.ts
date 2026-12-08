/** Choices on the at-home class page. Their words live in the messages (atHomePage.booking.form). */

/** Guests at the table, the host included; the price is in pricing.ts */
export const MIN_GUESTS = 1;
export const DEFAULT_GUESTS = 2;

/** The three menus; the first is the flagship, chosen in the form until they pick another. Dishes: atHomePage.menus */
export const MENUS = ['dumplings', 'sushi', 'korean'] as const;
export type Menu = (typeof MENUS)[number];
export const DEFAULT_MENU: Menu = 'dumplings';
/** Every menu's courses, in order */
export const COURSES = ['starter', 'main', 'second', 'dessert'] as const;

/** Event a "Book this menu" link sends: the form picks that menu and opens on it */
export const MENU_EVENT = 'at-home:menu';

/** Diets at the table; allergies are written out in the notes, with how serious they are */
export const DIETS = ['vegetarian', 'vegan', 'glutenFree', 'dairyFree', 'nutAllergy', 'shellfishAllergy', 'halal', 'noPork'] as const;
export type Diet = (typeof DIETS)[number];

/** Kitchen photos (optional, to keep the form light): how many, and how they are shrunk in the browser */
export const PHOTOS_MAX = 5;
/** Longest side, in pixels */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.8;
/** Per photo, after shrinking; the server refuses bigger ones (all of them must fit a 4.5 MB request) */
export const PHOTO_MAX_BYTES = 800 * 1024;
