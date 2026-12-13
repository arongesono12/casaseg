export type Coordinates = { latitude: number; longitude: number };

const MAX_LENGTH = 100;
const UNNAMED_ROAD = /^(unnamed|v[ií]a sin nombre|calle sin nombre|carretera sin nombre|route sans nom|rue sans nom)/i;

type Component = { long_name?: unknown; types?: unknown };

/**
 * «Avenida de Hasán II, Caracolas, Malabo, Bioko Norte, Guinea Ecuatorial» a partir de los
 * resultados de Google, que van del más cercano al más general. Sin número: Google
 * da el del edificio conocido más próximo, que puede ser otro.
 */
export function formatPickedAddress(results: unknown): string | null {
  if (!Array.isArray(results)) return null;
  const components = results.flatMap((result: { address_components?: Component[] } | null) => result?.address_components ?? []);
  const first = (type: string) => {
    for (const { long_name: name, types } of components) {
      if (typeof name === 'string' && name.trim() && Array.isArray(types) && types.includes(type) && !UNNAMED_ROAD.test(name.trim())) return name.trim();
    }
    return '';
  };
  const parts = [
    first('route'),
    first('neighborhood') || first('sublocality'),
    first('locality') || first('administrative_area_level_2'),
    first('administrative_area_level_1'),
    first('country'),
  ].filter((part, index, all) => part && all.indexOf(part) === index);
  return parts.length ? parts.join(', ').slice(0, MAX_LENGTH) : null;
}

/** La dirección del mapa solo sustituye un texto vacío o uno que puso el propio mapa. */
export function shouldFillAddress(current: string, lastFilled: string | null): boolean {
  return !current.trim() || current === lastFilled;
}
