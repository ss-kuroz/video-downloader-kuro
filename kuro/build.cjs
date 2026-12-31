const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const Zip = require('adm-zip');
const esbuild = require('esbuild');

process.chdir(path.resolve(__dirname, '..'));
const name = 'Video Downloader Kuro';
const id = 'cc910dd2-ac24-4803-bf59-497318122e56';
const read = file => fs.readFileSync(file, 'utf8');
const json = data => JSON.stringify(data, null, 2) + '\n';
const locale = file => {
  const data = JSON.parse(read(file));
  assert.ok(data.manifest.app.name && data.ui.appTitle);
  data.manifest.app.name = data.ui.appTitle = name;
  return json(data);
};

async function build() {
  const manifest = JSON.parse(read('Plugin/manifest.json'));
  assert.notEqual(manifest.id, id);
  manifest.id = id;
  manifest.keywords.push('kuro');
  const zip = new Zip();
  const files = execFileSync('git', ['ls-files', '-z', 'Plugin'], {encoding:'utf8'});
  for (const file of files.split('\0').filter(Boolean)) {
    const key = file.slice('Plugin/'.length);
    if (/^(bin\/|dist\/plugin\.js$)/.test(key)) continue;
    let data = fs.readFileSync(file);
    if (key === 'manifest.json') data = Buffer.from(json(manifest));
    if (/^_locales\/.*\.json$/.test(key)) data = Buffer.from(locale(file));
    if (key === 'assets/logo.png') data = fs.readFileSync('kuro/logo.png');
    if (key === 'index.html') {
      const html = read(file).replace('>Video Download</h1>', '>' + name + '</h1>')
        .replace('</head>', '<title>' + name + '</title>\n<style>:root { --brand: #7759ed; --switch-on: #947aff; } .app-title { font-weight: 600; }</style>\n</head>');
      assert.ok(html.includes(name) && html.includes('dist/plugin.js'));
      data = Buffer.from(html);
    }
    zip.addFile(key, data);
  }

  const bundle = await esbuild.build({
    entryPoints: ['js/plugin.js'], bundle: true, platform: 'node', format: 'cjs',
    target: 'node16', external: ['electron'], write: false,
    plugins: [{name: 'kuro', setup(build) {
      build.onLoad({filter: /[\\/]_locales[\\/].*\.json$/}, args =>
        ({contents: locale(args.path), loader: 'json'}));
      build.onLoad({filter: /[\\/]js[\\/]plugin\.js$/}, args => {
        const contents = read(args.path).replaceAll('eagle-video-downloader.', 'kuro-video-downloader.');
        assert.ok(contents.includes('kuro-video-downloader.autoAddSource'), 'Review upstream preferences');
        return {contents, loader: 'js'};
      });
    }}]
  });
  zip.addFile('dist/plugin.js', Buffer.from(bundle.outputFiles[0].contents));
  const out = 'dist/Video Downloader Kuro.eagleplugin';
  fs.mkdirSync('dist', {recursive:true});
  zip.writeZip(out);
  const check = new Zip(out);
  assert.equal(JSON.parse(check.readAsText('manifest.json')).id, id);
  assert.ok(check.readFile(manifest.logo)?.length);
  assert.ok(check.readAsText('dist/plugin.js').includes(name));
  for (const lang of manifest.languages) {
    assert.equal(JSON.parse(check.readAsText('_locales/' + lang + '.json')).manifest.app.name, name);
  }
  console.log(out, manifest.version);
}
build().catch(error => { console.error(error); process.exitCode = 1; });
