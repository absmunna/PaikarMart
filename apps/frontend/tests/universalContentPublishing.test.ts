import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONTENT_TYPE_REGISTRY,
  CONTENT_CATEGORY_LABELS,
  parseAndValidateYouTubeUrl,
  validateUniversalContentInput,
  resolveEligibleSurfacesForContent,
  CONTENT_LIFECYCLE_STATES,
} from '../../../packages/shared/src/contentPublishing.js';

test('Universal Content Publishing — Frontend Registry & Contract Suite', async (t) => {
  await t.test('All content categories have human-readable labels', () => {
    assert.ok(CONTENT_CATEGORY_LABELS.social);
    assert.ok(CONTENT_CATEGORY_LABELS.commerce);
    assert.ok(CONTENT_CATEGORY_LABELS.services);
    assert.ok(CONTENT_CATEGORY_LABELS.demand);
    assert.ok(CONTENT_CATEGORY_LABELS.media);
    assert.ok(CONTENT_CATEGORY_LABELS.other);
  });

  await t.test('Universal registry provides complete UI display metadata', () => {
    for (const [key, meta] of Object.entries(CONTENT_TYPE_REGISTRY)) {
      assert.ok(meta.id, `Meta must have id string for ${key}`);
      assert.ok(meta.labelEn, `Meta must have labelEn for ${key}`);
      assert.ok(meta.descriptionEn, `Meta must have descriptionEn for ${key}`);
      assert.ok(meta.category, `Meta must have category for ${key}`);
      assert.ok(Array.isArray(meta.eligibleSurfaces), `Meta must have eligibleSurfaces array for ${key}`);
    }
  });

  await t.test('YouTube parser handles various valid input formats on the client', () => {
    const desktopUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const parsedDesktop = parseAndValidateYouTubeUrl(desktopUrl);
    assert.equal(parsedDesktop.valid, true);
    assert.equal(parsedDesktop.videoId, 'dQw4w9WgXcQ');

    const shortUrl = 'https://youtu.be/dQw4w9WgXcQ';
    const parsedShort = parseAndValidateYouTubeUrl(shortUrl);
    assert.equal(parsedShort.valid, true);
    assert.equal(parsedShort.videoId, 'dQw4w9WgXcQ');

    const shortsUrl = 'https://youtube.com/shorts/dQw4w9WgXcQ';
    const parsedShorts = parseAndValidateYouTubeUrl(shortsUrl);
    assert.equal(parsedShorts.valid, true);
    assert.equal(parsedShorts.videoId, 'dQw4w9WgXcQ');

    const musicUrl = 'https://music.youtube.com/watch?v=dQw4w9WgXcQ';
    const parsedMusic = parseAndValidateYouTubeUrl(musicUrl);
    assert.equal(parsedMusic.valid, true);
    assert.equal(parsedMusic.videoId, 'dQw4w9WgXcQ');

    // Reject non-whitelisted and malicious urls
    assert.equal(parseAndValidateYouTubeUrl('https://vimeo.com/12345').valid, false);
    assert.equal(parseAndValidateYouTubeUrl('https://not-youtube.com/watch?v=123').valid, false);
    assert.equal(parseAndValidateYouTubeUrl('javascript:void(0)').valid, false);
  });

  await t.test('Client input validation enforces content constraints', () => {
    // Valid text post
    const textValid = validateUniversalContentInput({
      contentType: 'text_post',
      body: 'Hello PaikarMart Community!',
    });
    assert.equal(textValid.valid, true);

    // YouTube review without URL
    const ytInvalid = validateUniversalContentInput({
      contentType: 'youtube_review',
      body: 'My product review',
    });
    assert.equal(ytInvalid.valid, false);
    assert.ok(ytInvalid.errors.some((msg) => /YouTube/i.test(msg)));

    // Article without sufficient body length
    const articleInvalid = validateUniversalContentInput({
      contentType: 'blog_article',
      title: 'Short',
      body: 'Too short',
    });
    assert.equal(articleInvalid.valid, false);
    assert.ok(articleInvalid.errors.some((msg) => /character/i.test(msg)));
  });

  await t.test('Client surface resolution routes to correct feeds', () => {
    // Wholesale product routes to marketplace and social_feed
    const b2bSurfaces = resolveEligibleSurfacesForContent('wholesale_offer', 'public');
    assert.ok(b2bSurfaces.includes('social_feed'));
    assert.ok(b2bSurfaces.includes('marketplace'));

    // Service listing routes to services_hub
    const serviceSurfaces = resolveEligibleSurfacesForContent('service_listing', 'public');
    assert.ok(serviceSurfaces.includes('services_hub'));

    // Demand routes to demand_board
    const demandSurfaces = resolveEligibleSurfacesForContent('product_demand', 'public');
    assert.ok(demandSurfaces.includes('demand_board'));
  });

  await t.test('Lifecycle states SSOT matches specifications', () => {
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('published'));
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('draft'));
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('scheduled'));
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('open'));
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('fulfilled'));
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('expired'));
    assert.ok(CONTENT_LIFECYCLE_STATES.includes('archived'));
  });
});
