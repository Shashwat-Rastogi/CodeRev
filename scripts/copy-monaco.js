/** Serves the code editor from this site, so solving problems does not depend on a public CDN being reachable. */
const fs = require('node:fs');
const path = require('node:path');

const { version } = require('monaco-editor/package.json');
const source = path.join(__dirname, '..', 'node_modules', 'monaco-editor', 'min', 'vs');
const root = path.join(__dirname, '..', 'public', 'monaco');
const target = path.join(root, version, 'vs');

if (!fs.existsSync(path.join(target, 'loader.js'))) {
  fs.rmSync(root, { recursive: true, force: true });
  fs.cpSync(source, target, { recursive: true });
}
