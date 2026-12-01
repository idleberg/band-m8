// `tauri build` refuses to run when an npm package and its crate differ in
// major.minor. Checking at commit time catches a one-sided update before it
// reaches the release workflow.
import { readdir, readFile } from 'node:fs/promises';

const lock = await readFile('src-tauri/Cargo.lock', 'utf8');
const crates = new Map(
	[...lock.matchAll(/^name = "(.+)"\nversion = "(.+)"$/gmu)].map(([, name, version]) => [
		name,
		version,
	]),
);
const minor = (version: string) => version.split('.').slice(0, 2).join('.');

const dirs = (await readdir('node_modules/@tauri-apps')).filter(
	(dir) => dir === 'api' || dir.startsWith('plugin-'),
);
const packages: { name: string; version: string }[] = await Promise.all(
	dirs.map(async (dir) =>
		JSON.parse(await readFile(`node_modules/@tauri-apps/${dir}/package.json`, 'utf8')),
	),
);

const mismatches = packages.flatMap(({ name, version }) => {
	const crate = name === '@tauri-apps/api' ? 'tauri' : name.replace('@tauri-apps/', 'tauri-');
	const crateVersion = crates.get(crate);

	return crateVersion && minor(version) !== minor(crateVersion)
		? [`${crate} (v${crateVersion}) : ${name} (v${version})`]
		: [];
});

if (mismatches.length > 0) {
	throw new Error(`Tauri npm packages and crates differ in major.minor:\n${mismatches.join('\n')}`);
}
