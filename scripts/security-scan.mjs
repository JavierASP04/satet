import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const roots = ['apps', 'packages'];
const skipDir = new Set(['node_modules', 'dist', 'build', '.svelte-kit', 'coverage']);
const allowedSpawn = new Set([
	path.normalize('apps/web/scripts/dev.mjs'),
	path.normalize('apps/web/scripts/https-proxy.mjs')
]);

const rules = [
	{ name: 'eval', re: /\beval\s*\(/ },
	{ name: 'Function', re: /\bnew\s+Function\s*\(/ },
	{ name: 'html sin escapar', re: /\{@html\b/ },
	{ name: 'innerHTML', re: /\.innerHTML\s*=/ },
	{ name: 'md5', re: /createHash\(\s*['"]md5['"]/ },
	{ name: 'cifrado viejo', re: /createCipher(?:iv)?\(\s*['"](?:des|rc4|aes-128-ecb)/i },
	{
		name: 'consulta con datos del cliente',
		re: /\.query\s*\(\s*`[^`]*\$\{[^}]*(?:req\.|params\b|body\b)/s
	}
];

/** @param {string} dir @param {string[]} found */
async function walk(dir, found) {
	const entries = await readdir(dir, { withFileTypes: true });
	for (const entry of entries) {
		if (skipDir.has(entry.name)) continue;
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) await walk(full, found);
		else if (/\.(js|svelte|mjs)$/.test(entry.name) && !full.includes(`${path.sep}test${path.sep}`)) {
			found.push(full);
		}
	}
}

const files = [];
for (const name of roots) await walk(path.join(root, name), files);

/** @type {string[]} */
const problems = [];
for (const file of files) {
	const relative = path.normalize(path.relative(root, file));
	const text = await readFile(file, 'utf8');
	for (const rule of rules) {
		if (rule.re.test(text)) problems.push(`${relative}: ${rule.name}`);
	}
	if (text.includes('child_process') && !allowedSpawn.has(relative)) {
		problems.push(`${relative}: proceso del sistema`);
	}
	if (/JWT_SECRET\s*=\s*['"][^'"]+['"]/.test(text)) {
		problems.push(`${relative}: secreto de sesión escrito en el código`);
	}
}

if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}

console.log(`Revisión estática limpia (${files.length} archivos).`);
