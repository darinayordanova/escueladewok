/**
 * Where the chefs go: anywhere inside the M-40, worked out from the postcode. Anything else (Madrid
 * postcodes the M-40 runs through or past, and every other town) can still be booked once the team
 * has confirmed. Used by the form (the note under the postcode) and the API (the team's email).
 *
 * TEAM: this list is conservative. It holds the Madrid postcodes wholly inside the M-40; the ones
 * the ring road cuts through (e.g. 28021 Villaverde, 28022 Canillejas, 28024 Campamento, 28031 Villa
 * de Vallecas, 28032 Vicálvaro, 28037 San Blas, 28041 Orcasitas, 28042 Barajas, 28044 Aluche) are
 * left out, so they get "we'll confirm". Add any you are happy to cover without checking.
 */
const INSIDE_M40 = new Set([
  '28001', '28002', '28003', '28004', '28005', '28006', '28007', '28008', '28009', '28010',
  '28011', '28012', '28013', '28014', '28015', '28016', '28017', '28018', '28019', '28020',
  '28025', '28026', '28027', '28028', '28029', '28030', '28033', '28034', '28035', '28036',
  '28038', '28039', '28040', '28043', '28045', '28046', '28047',
]);

/** A Spanish postcode: five digits, from 01 (Álava) to 52 (Melilla) */
export const isPostcode = (value: string) => /^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/.test(value);

/** inside: we come. confirm: the team checks first. null: not a postcode yet. */
export type Coverage = 'inside' | 'confirm';

export function coverage(postcode: string): Coverage | null {
  const code = postcode.replace(/\s/g, '');
  if (!isPostcode(code)) return null;
  return INSIDE_M40.has(code) ? 'inside' : 'confirm';
}
