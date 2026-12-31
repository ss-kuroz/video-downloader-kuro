const { test } = require('node:test');
const assert = require('node:assert/strict');
const vimeo = require('../js/sites/vimeo');
const { updateMetadata } = require('./redownload/download');

test('page and embedded URLs resolve to the same video without losing unlisted hashes', async () => {
  const page = 'https://vimeo.com/123/abc123?share=copy';
  const player = 'https://player.vimeo.com/video/123?h=abc123';
  assert.equal(vimeo.normalizeUrl(page), player);
  assert.equal(vimeo.normalizeUrl('https://vimeo.com/showcase/456/video/123'), 'https://player.vimeo.com/video/123');
  assert.equal(vimeo.normalizeUrl('https://vimeo.com/showcase/456'), 'https://vimeo.com/showcase/456');
  const description = 'Đoạn phim tại Việt Nam.\n'.repeat(80);
  for (const url of [page, player]) {
    const result = await vimeo.enrich({ id: '123', description: ' ' }, url, null, async ref => {
      assert.deepEqual(ref, { id: '123', hash: 'abc123' });
      return description;
    });
    assert.equal(result.description, description);
    assert.equal(result.isVimeo, true);
  }
});

test('keeps existing descriptions and avoids other sites or mismatched videos', async () => {
  let requests = 0;
  const lookup = async () => { requests++; return 'Unexpected'; };
  for (const [url, info] of [
    ['https://vimeo.com/123', { description: 'Original' }],
    ['https://vimeo.com/123', { id: '456' }],
    ['https://vimeo.com.example/123', { id: '123' }],
  ]) {
    assert.equal((await vimeo.enrich(info, url, null, lookup)).description, info.description);
  }
  assert.equal(requests, 0);
});

test('failed metadata requests retain Notes and respect cancellation', async () => {
  const url = 'https://vimeo.com/123';
  const result = await vimeo.enrich({}, url, null, async () => { throw new Error('timeout'); });
  const item = { annotation: 'Personal notes' };
  assert.deepEqual(await updateMetadata(item, result), []);
  assert.equal(item.annotation, 'Personal notes');
  const controller = new AbortController();
  await assert.rejects(vimeo.enrich({}, url, controller.signal, async () => {
    controller.abort();
    throw new Error('stopped');
  }), { name: 'AbortError' });
});
