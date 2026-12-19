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
let { version } = JSON.parse(readFileSync('package.json', 'utf8'));
console.log(`Versión en package.json: ${version}${dryRun ? '  (dry-run)' : ''}\n`);

// 2. Comprobaciones antes de tocar nada
if (read('git status --porcelain') !== '') {
    fail('Hay cambios sin guardar. Haz commit o stash antes de publicar.');
}
const branch = read('git rev-parse --abbrev-ref HEAD');
if (branch !== 'master') {
    fail(`Estás en la rama "${branch}". Publica desde master.`);
}

// 3. Si el tag ya existe, subir la versión patch (1.2.3 -> 1.2.4) hasta dar con uno libre
const tagExists = (v) => read(`git tag --list v${v}`) !== '';
const nextPatch = (v) => {
    const [major, minor, patch] = v.split('.').map(Number);
    return `${major}.${minor}.${patch + 1}`;
};
if (tagExists(version)) {
    let next = nextPatch(version);
    while (tagExists(next)) next = nextPatch(next);
    console.log(`El tag v${version} ya existe. Subo la versión a ${next}.`);
    // npm version cambia package.json y package-lock.json; sin tag, que lo crea el paso 4
    run(`npm version ${next} --no-git-tag-version`);
    run('git add package.json package-lock.json');
    run(`git commit -m "chore: release v${next}"`);
    version = next;
}
const tag = `v${version}`;

// 4. Crear el tag anotado y subirlo a GitHub (junto con master, por si hubo commit nuevo)
run(`git tag -a ${tag} -m "Release ${tag}"`);
run(`git push origin master ${tag}`);

// 5. Compilar y publicar en GitHub Pages
run('npm run deploy');

console.log(
    `\n✔ ${tag} ${dryRun ? '(simulado) ' : ''}publicado en https://miguelrguez16.github.io/route-viewer/`,
);
