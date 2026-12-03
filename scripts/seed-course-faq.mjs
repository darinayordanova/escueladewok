// One-off: move the class FAQ (once hard-coded in CourseFAQ/faqContent.tsx) into Sanity.
//  1. Creates "Course FAQ (defaults)" with the six questions, unless it already exists.
//  2. Gives every course without an FAQ of its own a copy of the defaults, published
//     courses and drafts alike.
//
//   node --env-file=.env.local scripts/seed-course-faq.mjs          # dry run, changes nothing
//   node --env-file=.env.local scripts/seed-course-faq.mjs --apply  # do it
//
// Running it twice is safe: an existing defaults page and courses that have an FAQ are left alone.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(`${process.cwd()}/package.json`);
const { createClient } = require('next-sanity');

const APPLY = process.argv.includes('--apply');
const DEFAULTS_ID = 'courseFaqDefaults';
const EMAIL = 'info@woklab.es';

const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET ?? 'production',
  apiVersion: '2025-01-01',
  useCdn: false,
  token: process.env.SANITY_WRITE_TOKEN,
  perspective: 'raw',
});

const key = () => randomUUID().replace(/-/g, '').slice(0, 12);

// ─── Portable Text helpers ─────────────────────────────────────────────────
// A part is a string, ['b', text] for bold, or ['a', href, text] for a link.
function block(parts, listItem) {
  const markDefs = [];
  const children = parts.map((part) => {
    if (typeof part === 'string') return { _type: 'span', _key: key(), text: part, marks: [] };
    if (part[0] === 'b') return { _type: 'span', _key: key(), text: part[1], marks: ['strong'] };
    const linkKey = key();
    markDefs.push({ _type: 'link', _key: linkKey, href: part[1] });
    return { _type: 'span', _key: key(), text: part[2], marks: [linkKey] };
  });
  return { _type: 'block', _key: key(), style: 'normal', markDefs, children, ...(listItem && { listItem, level: 1 }) };
}
const p = (...parts) => block(parts);
const li = (...parts) => block(parts, 'bullet');

const mail = ['a', `mailto:${EMAIL}`, EMAIL];

// ─── The questions, word for word as the site showed them ─────────────────
const QUESTIONS = [
  {
    en: 'What allergies or dietary requirements can you cater for?',
    es: '¿Qué tipo de alergias o requisitos dietéticos pueden atender?',
    answer: {
      en: [
        p('Our menus may contain allergens such as nuts, shellfish, gluten, and eggs. We can cater to most allergies by providing alternative ingredients or recipes, provided we have advance notice.'),
        p('Please contact us at the time of booking or email ', mail, ' to let us know your requirements so we can prepare your station accordingly.'),
      ],
      es: [
        p('Nuestros menús pueden contener alérgenos como frutos secos, mariscos, gluten y huevo. Podemos adaptar la mayoría de los platos a sus necesidades alérgicas siempre que nos avisen con antelación.'),
        p('Por favor, infórmenos al realizar su reserva o envíenos un correo a ', mail, ' para que podamos preparar su estación de cocina adecuadamente.'),
      ],
    },
  },
  {
    en: 'How is the class structured?',
    es: '¿Cómo se estructura la clase?',
    answer: {
      en: [
        p('Get ready for an immersive 3-hour culinary experience:'),
        li(['b', '2.5 Hours'], " — Hands-on cooking where you'll learn professional techniques and prepare your dishes."),
        li(['b', '30 Minutes'], ' — The "Grand Finale." You\'ll sit down to relax and enjoy the multi-course feast you\'ve just created.'),
      ],
      es: [
        p('Prepárese para una experiencia culinaria inmersiva de 3 horas:'),
        li(['b', '2,5 horas'], ' — Cocina práctica y directa, donde aprenderá técnicas profesionales y preparará sus platos.'),
        li(['b', '30 minutos'], ' — El "Gran Final". Un momento para relajarse y disfrutar del festín que usted mismo ha creado.'),
      ],
    },
  },
  {
    en: 'How many people are in the class?',
    es: '¿Cuántas personas hay en cada clase?',
    answer: {
      en: [p('We keep our classes intimate to ensure a personalised experience. Each session has a maximum of 12 students and is led by 1 Head Chef and 1 Assistant Chef, giving you plenty of one-on-one guidance at your wok.')],
      es: [p('Mantenemos grupos reducidos para garantizar una experiencia personalizada. Cada sesión tiene un máximo de 12 alumnos y cuenta con 1 Chef Principal y 1 Chef Asistente, asegurando que reciba guía constante en su wok.')],
    },
  },
  {
    en: 'What is included in the price?',
    es: '¿Qué incluye el precio?',
    answer: {
      en: [
        p('Everything is provided for your session — you just need to show up!'),
        li(['b', 'All Ingredients & Equipment'], ' — Professional-grade tools and fresh ingredients.'),
        li(['b', 'Welcome Drink'], ' — A refreshing drink to greet you upon arrival.'),
        li(['b', 'Unlimited Refreshments'], ' — Bottomless soft drinks, tea, and coffee throughout the class.'),
        li(['b', 'The Meal'], " — A full sit-down dinner (the food you've prepared!) served with a glass of wine or beer."),
        li(['b', 'Leftovers'], " — If you can't finish it all, you're welcome to take your creations home."),
      ],
      es: [
        p('Todo lo necesario para la sesión está incluido; usted solo tiene que presentarse:'),
        li(['b', 'Ingredientes y equipamiento'], ' — Productos frescos y utensilios de cocina profesionales.'),
        li(['b', 'Bebida de bienvenida'], ' — Una bebida de cortesía para recibirle a su llegada.'),
        li(['b', 'Refrescos ilimitados'], ' — Servicio libre de refrescos, té y café durante toda la clase.'),
        li(['b', 'La comida'], ' — Una cena completa (los platos que usted ha preparado) acompañada de una copa de vino o cerveza.'),
        li(['b', 'Para llevar'], ' — Si no logra terminarlo todo, puede llevarse sus creaciones a casa.'),
      ],
    },
  },
  {
    en: 'Are there age restrictions?',
    es: '¿Hay restricciones de edad?',
    answer: {
      en: [p('Participants must be 16 years or older to join the class independently. Younger aspiring chefs are welcome but must be accompanied by a participating adult.')],
      es: [p('Los participantes deben tener 16 años o más para asistir de forma independiente. Los chefs más jóvenes son bienvenidos, siempre que vengan acompañados por un adulto que también participe en la clase.')],
    },
  },
  {
    en: 'Do I need to bring anything?',
    es: '¿Debo traer algo?',
    answer: {
      en: [p("Just your appetite and some comfortable, closed-toe shoes. We provide aprons for use during the class and containers for any leftovers you'd like to take home.")],
      es: [p('Solo buen apetito y calzado cómodo y cerrado. Nosotros le proporcionamos el delantal para la clase y los recipientes por si desea llevarse lo que sobre a casa.')],
    },
  },
];

const toItem = ({ en, es, answer }) => ({
  _type: 'faqItem',
  _key: key(),
  question: { _type: 'localeString', en, es },
  answer: { _type: 'localeBlockContent', ...answer },
});

/** A copy of the default items with fresh keys, for one course. */
const copyOf = (items) => items.map((item) => ({ ...item, _key: key() }));

// ─── 1. The defaults page ─────────────────────────────────────────────────
console.log(`${APPLY ? 'APPLYING' : 'DRY RUN'}`);
const existing = await client.fetch('*[_id == $id][0]{ items }', { id: DEFAULTS_ID });
let defaults;
if (existing) {
  defaults = existing.items ?? [];
  console.log(`  Defaults page exists (${defaults.length} questions): left as it is, and copied into courses below.`);
} else {
  defaults = QUESTIONS.map(toItem);
  console.log(`  Create "Course FAQ (defaults)" with ${defaults.length} questions:`);
  for (const item of defaults) console.log(`    - ${item.question.en}`);
  if (APPLY) await client.createIfNotExists({ _id: DEFAULTS_ID, _type: 'courseFaqDefaults', items: defaults });
}

// ─── 2. Each course's copy ────────────────────────────────────────────────
const courses = await client.fetch('*[_type == "course"]{ _id, "title": title.en, "count": count(faq) }');
let copied = 0;
for (const doc of courses) {
  if (doc.count > 0) {
    console.log(`  SKIP ${doc._id} (${doc.title}): already has ${doc.count} question(s)`);
    continue;
  }
  console.log(`  ${doc._id} (${doc.title}): copy ${defaults.length} questions`);
  if (!APPLY) continue;
  await client.patch(doc._id).set({ faq: copyOf(defaults) }).commit();
  copied++;
}
console.log(APPLY ? `Done: ${copied} course document(s) given an FAQ.` : 'Nothing changed. Re-run with --apply to do it.');
