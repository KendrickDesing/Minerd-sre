import assert from 'node:assert/strict'
import test from 'node:test'
import { COMMUNITY_IMAGE_MAX_BYTES, communityImageExtension } from './community-images.js'

test('accepts supported image types within the 5 MB limit', () => {
  assert.equal(communityImageExtension({ type: 'image/jpeg', size: COMMUNITY_IMAGE_MAX_BYTES }), 'jpg')
  assert.equal(communityImageExtension({ type: 'image/png', size: 1024 }), 'png')
  assert.equal(communityImageExtension({ type: 'image/webp', size: 1024 }), 'webp')
})

test('rejects unsupported, empty, and oversized image files', () => {
  assert.throws(() => communityImageExtension({ type: 'image/svg+xml', size: 1024 }), /JPG, PNG o WebP/)
  assert.throws(() => communityImageExtension({ type: 'image/png', size: 0 }), /vacío/)
  assert.throws(() => communityImageExtension({ type: 'image/png', size: COMMUNITY_IMAGE_MAX_BYTES + 1 }), /5 MB/)
})
