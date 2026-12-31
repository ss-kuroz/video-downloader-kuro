const {execFileSync} = require('node:child_process');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
const run = (file, ...args) => execFileSync(file, args, {stdio:'inherit'});
const npm = process.platform === 'win32'
  ? (...args) => run('cmd.exe', '/d', '/c', 'npm.cmd', ...args)
  : (...args) => run('npm', ...args);

if (git('branch', '--show-current') !== 'kuro' || git('status', '--porcelain')) {
  throw Error('Switch to kuro and commit or stash local changes before updating.');
}
const source = 'https://github.com/fansanqiu/eagle-video-downloader.git';
if (!git('remote').split(/\s+/).includes('upstream')) git('remote', 'add', 'upstream', source);
if (git('remote', 'get-url', 'upstream') !== source) throw Error('Unexpected upstream URL');
run('git', 'fetch', 'upstream', 'refs/heads/master:refs/remotes/upstream/master');
run('git', 'merge', '--no-edit', 'upstream/master');
npm('ci', '--no-audit', '--no-fund');
npm('test');
run(process.execPath, '--test', 'kuro/instagram.test.cjs', 'kuro/vimeo.test.cjs');
run(process.execPath, 'kuro/build.cjs');
