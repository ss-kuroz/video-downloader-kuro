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
test('keeps the first complete sentence and retains the entire description', () => {
  const description = 'Một ngày ở Đà Lạt. ' + 'Một kỷ niệm đáng nhớ. '.repeat(50);
  assert.deepEqual(metadata({ ...base, description }), { title: 'Một ngày ở Đà Lạt.', description });
});
test('respects 80 visible characters and avoids splitting words or emoji', () => {
  const text = 'a'.repeat(78);
  assert.equal(metadata({ ...base, description: text + '👨‍👧b' }).title, text + '👨‍👧b');
  assert.equal(metadata({ ...base, description: text + '👨‍👧bc' }).title, text + '👨‍👧…');
  const words = 'Hà Nội '.repeat(11).trim();
  assert.equal(metadata({ ...base, description: words + ' beautiful' }).title, words + '…');
});
test('missing or promotional-only captions fall back to the post identity', () => {
  for (const description of [null, undefined, '', '  \n\u200b', '#music @artist', 'https://example.com/test']) {
    assert.equal(metadata({ ...base, description }).title, '@artist · 2026-12-30 · abc-1');
  }
  assert.equal(metadata({ title: 'Untitled Video' }, 'https://instagram.com/artist/reel/ABC_3/').title, '@artist · ABC_3');
  assert.equal(metadata({ ...base, description: 'https://example.com\nLễ hội mùa hè' }).title, 'Lễ hội mùa hè');
});
test('ReDownload keeps old notes if the source is blank', async () => {
  const { updateMetadata } = require('./redownload/download');
  const item = { name: base.title, annotation: 'Ghi chú riêng', async save() {} };
  await updateMetadata(item, metadata({ ...base, description: '\u200b' }));
  assert.equal(item.annotation, 'Ghi chú riêng');
  assert.equal(item.name, '@artist · 2026-12-30 · abc-1');
});
test('ignores other sites', () => {
  assert.equal(metadata({ title: 'Video by artist' }, 'https://instagram.com.example/p/abc/'), null);
});
