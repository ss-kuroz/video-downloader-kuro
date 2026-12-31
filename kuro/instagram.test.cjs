const test = require('node:test');
const assert = require('node:assert/strict');
const metadata = require('../js/instagram-title');
const base = { extractor: 'Instagram', title: 'Video by artist', id: 'abc-1', upload_date: '20261230' };
test('preserves real titles and original annotations', () => {
  const info = { ...base, title: 'Tour 2026', description: 'Other text' };
  assert.deepEqual(metadata(info), { title: info.title, description: info.description });
  assert.equal(metadata({ ...base, alt_title: 'Live show' }).title, 'Live show');
});
test('prefers caption text to hashtags, mentions or emoji-only introductions', () => {
  const description = '🎤\n@artist #live\r\n  Đêm   nhạc 100% 🎶 #hanoi #nhạc\nCredit';
  assert.deepEqual(metadata({ ...base, description }), { title: 'Đêm nhạc 100% 🎶', description });
  assert.equal(metadata({ ...base, playlist_description: 'Show' }).title, 'Show');
});
test('identifies emoji-only posts and posts without captions', () => {
  assert.equal(metadata({ ...base, description: '🙂‍↔️' }).title, '🙂‍↔️ · @artist · 2026-12-30 · abc-1');
  assert.equal(metadata({ title: 'Video by artist' }, 'https://www.instagram.com/reel/ABC_2/').title, '@artist · ABC_2');
});
test('truncates long captions without splitting emoji', () => {
  const text = 'a'.repeat(109);
  assert.equal(metadata({ ...base, description: text + '👨‍👧 more' }).title, text + '…');
});
test('ignores other sites', () => {
  assert.equal(metadata({ title: 'Video by artist' }, 'https://instagram.com.example/p/abc/'), null);
});
