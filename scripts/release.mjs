// Crea un tag de git con la versión de package.json y publica la app.
// Uso:  npm run release            (lo hace de verdad)
//       npm run release -- --dry-run   (solo enseña lo que haría)
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const dryRun = process.argv.includes('--dry-run');

// Ejecuta un comando y devuelve lo que imprime (para preguntar cosas a git).
const read = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

// Ejecuta un comando mostrando su salida en la consola (o solo lo anuncia en dry-run).
const run = (cmd) => {
    console.log(`> ${cmd}`);
    if (!dryRun) execSync(cmd, { stdio: 'inherit' });
};

// Si algo no cuadra, para el script. En dry-run solo avisa y sigue, para que veas el resto.
const fail = (msg) => {
    console.error(`✖ ${msg}`);
    if (!dryRun) process.exit(1);
};

// 1. Leer la versión
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const tag = `v${version}`;
console.log(`Versión: ${version}  →  tag ${tag}${dryRun ? '  (dry-run)' : ''}\n`);

// 2. Comprobaciones antes de tocar nada
if (read('git status --porcelain') !== '') {
    fail('Hay cambios sin guardar. Haz commit o stash antes de publicar.');
}
const branch = read('git rev-parse --abbrev-ref HEAD');
if (branch !== 'master') {
    fail(`Estás en la rama "${branch}". Publica desde master.`);
}
if (read(`git tag --list ${tag}`) !== '') {
    fail(`El tag ${tag} ya existe. Sube la versión en package.json (npm version patch).`);
}

// 3. Crear el tag anotado y subirlo a GitHub
run(`git tag -a ${tag} -m "Release ${tag}"`);
run(`git push origin ${tag}`);

// 4. Compilar y publicar en GitHub Pages
run('npm run deploy');

console.log(
    `\n✔ ${tag} ${dryRun ? '(simulado) ' : ''}publicado en https://miguelrguez16.github.io/route-viewer/`,
);
