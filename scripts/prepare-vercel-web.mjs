// Prepara la exportación web de Expo para subirla con la CLI de Vercel.
//
// Expo copia las fuentes e iconos de los paquetes a `assets/node_modules/...`,
// pero Vercel nunca sube carpetas llamadas `node_modules` (ni con .vercelignore):
// el servidor responde index.html en su lugar y la web pierde la tipografía Inter.
// Este script mueve esa carpeta a `assets/vendor` y corrige las rutas del bundle.
//
// Uso: node scripts/prepare-vercel-web.mjs [carpeta]   (por defecto web-build)
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] ?? 'web-build';
const from = join(root, 'assets', 'node_modules');
const to = join(root, 'assets', 'vendor');

if (!existsSync(from)) {
  console.log(`Sin ${from}: no hay nada que mover.`);
  process.exit(0);
}
if (existsSync(to)) throw new Error(`${to} ya existe; exporta de nuevo con --clear.`);
renameSync(from, to);

function files(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const textFiles = () => files(root).filter((file) => /\.(js|html|json|css|map)$/.test(file));
const renamed = new Map();
for (const file of textFiles()) {
  const source = readFileSync(file, 'utf8');
  const next = source.replaceAll('/assets/node_modules/', '/assets/vendor/');
  if (next === source) continue;
  writeFileSync(file, next);
  // Los bundles de _expo se sirven como inmutables por su hash: si cambia el
  // contenido sin cambiar el nombre, un navegador con la copia vieja no la renueva.
  if (file.includes(join('_expo', 'static')) && file.endsWith('.js')) {
    const name = file.split('/').pop();
    const fresh = name.replace(/\.js$/, '-v.js');
    renameSync(file, file.replace(/[^/]+$/, fresh));
    renamed.set(name, fresh);
  }
}
for (const file of textFiles()) {
  const source = readFileSync(file, 'utf8');
  let next = source;
  for (const [name, fresh] of renamed) next = next.replaceAll(name, fresh);
  if (next !== source) writeFileSync(file, next);
}
console.log(`Movido ${from} → ${to}; renombrados ${renamed.size} bundles: ${[...renamed.values()].join(', ')}`);
