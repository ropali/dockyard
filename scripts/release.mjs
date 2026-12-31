#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/;
const TARGET_FILES = [
  'CHANGELOG.md',
  'package.json',
  'src-tauri/Cargo.toml',
  'src-tauri/Cargo.lock',
  'src-tauri/tauri.conf.json',
];

function fail(message) {
  console.error(`\nError: ${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
    ...options,
  });

  if (result.error) {
    fail(`Failed to run "${command}": ${result.error.message}`);
  }
  if (!options.allowFailure && result.status !== 0) {
    fail(`"${command} ${args.join(' ')}" exited with status ${result.status}`);
  }
  return result;
}

function usage() {
  console.log(`Usage: yarn release [patch|minor|major|<version>] [options]

Arguments:
  patch|minor|major  Semver bump type (default: patch)
  <version>          Explicit version, e.g. 0.8.0 or 1.0.0-beta.1

Options:
  --push             Push the release commit and tag to origin (triggers the GitHub release)
  --skip-build       Skip the release build verification
  --help, -h         Show this help

Examples:
  yarn release minor
  yarn release 1.0.0 --push
`);
}

function parseArgs(argv) {
  const options = { kind: 'patch', push: false, skipBuild: false, help: false };
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--push') options.push = true;
    else if (arg === '--skip-build') options.skipBuild = true;
    else if (arg.startsWith('-')) fail(`Unknown option: ${arg}`);
    else if (options.kind === 'patch' && !['patch', 'minor', 'major'].includes(arg)) {
      options.kind = arg.replace(/^v/, '');
    } else if (options.kind === 'patch' && ['patch', 'minor', 'major'].includes(arg)) {
      options.kind = arg;
    } else {
      fail(`Unexpected argument: ${arg}`);
    }
  }
  return options;
}

function resolveVersion(currentVersion, kind) {
  if (['patch', 'minor', 'major'].includes(kind)) {
    const match = SEMVER.exec(currentVersion);
    if (!match) fail(`Current version "${currentVersion}" is not valid semver.`);
    let [, major, minor, patch] = match.map(Number);
    if (kind === 'major') {
      major += 1;
      minor = 0;
      patch = 0;
    } else if (kind === 'minor') {
      minor += 1;
      patch = 0;
    } else {
      patch += 1;
    }
    return `${major}.${minor}.${patch}`;
  }

  if (!SEMVER.test(kind)) {
    fail(`Invalid version "${kind}". Use patch, minor, major, or semver like 1.2.3.`);
  }
  return kind;
}

function updateJson(file, version) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  data.version = version;
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

function updateCargoToml(version) {
  const file = 'src-tauri/Cargo.toml';
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  let inPackage = false;
  let updated = false;

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    if (trimmed === '[package]') {
      inPackage = true;
      continue;
    }
    if (inPackage && trimmed.startsWith('[')) break;
    if (inPackage && /^version\s*=\s*"[^"]+"/.test(trimmed)) {
      lines[index] = lines[index].replace(/(version\s*=\s*")[^"]+(")/, `$1${version}$2`);
      updated = true;
      break;
    }
  }

  if (!updated) fail('Could not find [package] version in src-tauri/Cargo.toml');
  writeFileSync(file, `${lines.join('\n')}`);
}

function updateCargoLock(version) {
  const file = 'src-tauri/Cargo.lock';
  const content = readFileSync(file, 'utf8');
  const pattern = /(\[\[package\]\]\r?\nname = "dockyard"\r?\nversion = ")[^"]+(")/;
  if (!pattern.test(content)) fail('Could not find dockyard package in src-tauri/Cargo.lock');
  writeFileSync(file, content.replace(pattern, `$1${version}$2`));
}

function generateChangelog(version) {
  const tag = `v${version}`;
  const result = run('git-cliff', ['--tag', tag, '--unreleased'], { capture: true });
  const sectionStart = result.stdout.search(/^## \[/m);
  if (sectionStart === -1) {
    fail('git-cliff did not generate a changelog section. Are there conventional commits since the last tag?');
  }

  const newSection = result.stdout.slice(sectionStart).trimEnd();
  const existing = readFileSync('CHANGELOG.md', 'utf8');
  const existingStart = existing.search(/^## \[/m);
  const header = '# Changelog\n\nAll notable changes to this project will be documented in this file.\n\n';

  if (existingStart === -1) {
    writeFileSync('CHANGELOG.md', `${header}${newSection}\n`);
    return;
  }

  const before = existing.slice(0, existingStart);
  const after = existing.slice(existingStart);
  writeFileSync('CHANGELOG.md', `${before}${newSection}\n\n${after}`);
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }

  if (run('git', ['status', '--porcelain'], { capture: true }).stdout.trim()) {
    fail('Working tree is not clean. Commit or stash your changes before running a release.');
  }

  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { capture: true }).stdout.trim();
  if (!branch || branch === 'HEAD') {
    fail('Cannot prepare a release from a detached HEAD.');
  }

  const tauriConfig = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  const currentVersion = tauriConfig.version;
  if (!currentVersion) fail('src-tauri/tauri.conf.json has no version field.');

  const version = resolveVersion(currentVersion, options.kind);
  const tag = `v${version}`;

  if (run('git', ['rev-parse', '-q', '--verify', `refs/tags/${tag}`], { capture: true, allowFailure: true }).status === 0) {
    fail(`Tag ${tag} already exists.`);
  }

  const log = run('git', ['log', '--oneline', '-1'], { capture: true }).stdout.trim();
  console.log(`\nPreparing release ${tag}`);
  console.log(`  Previous version: ${currentVersion}`);
  console.log(`  New version:      ${version}`);
  console.log(`  Base commit:      ${log}\n`);

  updateJson('package.json', version);
  updateJson('src-tauri/tauri.conf.json', version);
  updateCargoToml(version);
  updateCargoLock(version);
  generateChangelog(version);

  if (!options.skipBuild) {
    console.log('Running type check and release build...\n');
    run('yarn', ['type-check']);
    run('npx', ['tauri', 'build', '--no-bundle']);
  } else {
    console.log('Skipping build verification (--skip-build).\n');
  }

  run('git', ['add', ...TARGET_FILES]);
  run('git', ['commit', '-m', `chore(release): prepare for ${tag}`]);
  run('git', ['tag', '-a', tag, '-m', `Release ${tag}`]);

  console.log(`\nPrepared release ${tag} locally.`);
  console.log(`  Commit: ${run('git', ['rev-parse', '--short', 'HEAD'], { capture: true }).stdout.trim()}`);
  console.log(`  Tag:    ${tag}`);

  if (options.push) {
    console.log('\nPushing to origin...\n');
    run('git', ['push', 'origin', branch]);
    run('git', ['push', 'origin', tag]);
    console.log(`\nPushed ${tag}. The GitHub release workflow should now run.`);
  } else {
    console.log('\nNothing has been pushed yet. To publish the release:');
    console.log(`  git push origin ${branch}`);
    console.log(`  git push origin ${tag}`);
  }
}

main();
