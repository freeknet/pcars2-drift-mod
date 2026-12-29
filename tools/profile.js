// Swaps the player's saved settings for a test profile (keyboard, shared memory on) and back. Needs no clicks in the game's menus.
//   node tools/profile.js test       game closed: saves the player's files in backup/, puts the test profile in
//   node tools/profile.js restore    game closed: puts the player's files back, exactly as they were
//   node tools/profile.js again      during a test, game closed: puts the test profile in anew. For when the game came up with an empty one
//   node tools/profile.js status
// The game writes its files anew when it closes, so everything a test changes there (race setup, weather, laps) goes away with "restore".
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const MOD = path.resolve(__dirname, '..'), BACKUP = path.join(MOD, 'backup'), MARK = path.join(BACKUP, 'profile-swap.json'), TEST = path.join(BACKUP, 'save-2026-12-27-end');
const FILES = ['default.sav', 'default.controllersettings.v1.03.sav', 'default.localsettings.v1.03.sav'], PAD = 30424; // size of the control file for a gamepad, 27224 for the keyboard
const fail = m => { throw new Error(m); }, same = (a, b) => fs.readFileSync(a).equals(fs.readFileSync(b));
const copy = (from, to) => { for (const f of FILES) { fs.copyFileSync(path.join(from, f), path.join(to, f)); if (!same(path.join(from, f), path.join(to, f))) fail(`${f} was not copied right`); } };
function folder() { // the newest profile below the Documents folder that Windows names, which may have been moved
  const docs = execFileSync('powershell', ['-NoProfile', '-Command', "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')"], { encoding: 'utf8' }).trim(), root = path.join(docs, 'Project CARS 2', 'savegame');
  const all = fs.readdirSync(root).map(n => path.join(root, n, 'project cars 2', 'profiles')).filter(d => fs.existsSync(path.join(d, FILES[0])));
  return all.sort((a, b) => fs.statSync(path.join(b, FILES[0])).mtimeMs - fs.statSync(path.join(a, FILES[0])).mtimeMs)[0] || fail(`no profile below ${root}`);
}
function main(cmd) {
  const dir = folder(), mark = fs.existsSync(MARK) ? JSON.parse(fs.readFileSync(MARK, 'utf8')) : null, controls = () => fs.statSync(path.join(dir, FILES[1])).size === PAD ? 'gamepad' : 'keyboard';
  if (!cmd || cmd === 'status') return console.log(`${mark ? `Test profile in use since ${mark.since}. The player's files: backup/${mark.saved}` : "The player's own profile is in place"}. Controls: ${controls()}.`);
  if (!['test', 'again', 'restore'].includes(cmd)) fail('usage: node tools/profile.js test|again|restore|status');
  if (/^"pcars2(avx)?\.exe"/im.test(execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1', maxBuffer: 2 ** 26 }))) fail('Project CARS 2 is running. Close it first: it writes these files when it closes.');
  if (cmd === 'test') {
    if (mark) fail(`The test profile is in place already, since ${mark.since}`); // a second save would write the test profile over the player's
    for (const f of FILES) if (!fs.existsSync(path.join(TEST, f))) fail(`The test profile is missing: ${path.join(TEST, f)}`);
    const since = new Date().toLocaleString('sv'), saved = 'save-' + since.replace(' ', '-').replace(/:/g, '') + '-player'; fs.mkdirSync(path.join(BACKUP, saved));
    copy(dir, path.join(BACKUP, saved)); fs.writeFileSync(MARK, JSON.stringify({ since, saved }, null, 1)); copy(TEST, dir);
    return console.log(`The player's files are saved in backup/${saved}. Test profile in place, controls: ${controls()}. Afterwards: node tools/profile.js restore`);
  }
  if (cmd === 'again') { if (!mark) fail('No test is running, so the profile in place is the player\'s own. Use: node tools/profile.js test'); copy(TEST, dir); return console.log(`Test profile put in anew, controls: ${controls()}. The player's files stay in backup/${mark.saved}`); }
  if (!mark) fail("Nothing to put back: the player's own profile is in place");
  copy(path.join(BACKUP, mark.saved), dir); fs.rmSync(MARK); console.log(`The player's files are back, controls: ${controls()}.`);
}
if (require.main === module) { try { main(process.argv[2]); } catch (e) { console.error(e.message); process.exitCode = 1; } }
