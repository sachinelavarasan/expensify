#!/usr/bin/env node
/* global __dirname */
/**
 * Publish an over-the-air update to one channel with the SAME env the
 * matching store build was made with.
 *
 *   npm run update:staging -- "Fix budget ring colour"
 *   npm run update:production -- "Fix budget ring colour"
 *   npm run update:production -- "Risky change" --rollout-percentage 10
 *
 * Why: `eas update` inlines EXPO_PUBLIC_* from your shell / local .env, not
 * from eas.json. The local .env points at a LAN dev API, so a bare
 * `eas update --channel production` would ship that URL to every user.
 * This script takes the env from the eas.json build profile instead.
 *
 * Who receives it: only builds on that channel whose runtimeVersion equals the
 * current app version (policy "appVersion"). Bump `version` for anything that
 * needs a new native build; older installs then simply never see the update.
 */
const { execSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// channel -> eas.json build profile whose env the update must match
const CHANNEL_PROFILE = {
  staging: 'devInternal',
  production: 'production',
};

const [channel, message, ...extraArgs] = process.argv.slice(2);

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

if (!CHANNEL_PROFILE[channel]) {
  fail(`Channel must be one of: ${Object.keys(CHANNEL_PROFILE).join(', ')}`);
}
if (!message || message.startsWith('--')) {
  fail('Give an update message, e.g. npm run update:staging -- "Fix budget ring colour"');
}

const root = path.join(__dirname, '..');
const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
const profileName = CHANNEL_PROFILE[channel];
const profile = eas.build[profileName];
if (!profile) fail(`eas.json has no build profile "${profileName}"`);
if (profile.channel !== channel) {
  fail(`eas.json profile "${profileName}" is on channel "${profile.channel}", expected "${channel}"`);
}
const profileEnv = profile.env || {};
if (!profileEnv.EXPO_PUBLIC_API_URL) {
  fail(`eas.json profile "${profileName}" has no EXPO_PUBLIC_API_URL - refusing to fall back to .env`);
}

// runtimeVersion policy is "appVersion", so the runtime is app.config.js's version.
const appConfigSrc = fs.readFileSync(path.join(root, 'app.config.js'), 'utf8');
const versionMatch = appConfigSrc.match(/"version":\s*"([^"]+)"/);
if (!versionMatch) fail('Could not read "version" from app.config.js');
const version = versionMatch[1];
let gitDirty = false;
try {
  gitDirty = execSync('git status --porcelain', { cwd: root }).toString().trim().length > 0;
} catch {
  // not a git checkout; ignore
}

console.log(`
  Channel          ${channel}
  Runtime version  ${version}   (only installs of app version ${version} get this)
  API URL          ${profileEnv.EXPO_PUBLIC_API_URL}
  APP_VARIANT      ${profileEnv.APP_VARIANT}
  Message          ${message}
  Extra args       ${extraArgs.join(' ') || '-'}
  Working tree     ${gitDirty ? 'HAS UNCOMMITTED CHANGES (they will be included)' : 'clean'}
`);

function publish() {
  const args = [
    'eas',
    'update',
    '--channel',
    channel,
    '--message',
    message,
    '--platform',
    'android',
    ...extraArgs,
  ];
  // Profile env overrides the shell; Expo's .env loader never overrides
  // variables that are already set, so local .env values cannot leak in.
  const result = spawnSync('npx', args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...profileEnv },
  });
  process.exit(result.status ?? 1);
}

if (channel !== 'production') {
  publish();
} else {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question('Type "production" to publish to all production users: ', (answer) => {
    rl.close();
    if (answer.trim() !== 'production') fail('Cancelled.');
    publish();
  });
}
