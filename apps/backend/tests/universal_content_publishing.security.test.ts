import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTENT_TYPE_REGISTRY,
  parseAndValidateYouTubeUrl,
  validateUniversalContentInput,
  resolveEligibleSurfacesForContent,
  isValidLifecycleTransition,
  type ContentPermissionKey,
} from '../../../packages/shared/src/contentPublishing.js';
import {
  resolveUserContentPermissions,
  hasAllPermissionsForContentType,
  verifyBusinessContextAccess,
  isContentVisibleToViewer,
} from '../modules/content-permissions/permissionService.js';
import {
  createUniversalContentRecord,
  getUniversalContentById,
  saveUniversalContentDraft,
  updateUniversalContentLifecycle,
  createDemandResponse,
  listDemandResponses,
  updateDemandResponseStatus,
  evaluateDynamicContentOfferPromo,
  clearInMemoryContentStores,
} from '../modules/content/contentRepository.js';
import { transitionContentLifecycle } from '../modules/content-lifecycle/lifecycleService.js';
import { runContentLifecycleSweep } from '../modules/content-jobs/lifecycleJobService.js';

test('Universal Content Publishing — System & Security Test Suite', async (t) => {
  t.beforeEach(() => {
    clearInMemoryContentStores();
  });

  await t.test('1. Content-Type Registry completeness and category distribution', () => {
    const typeKeys = Object.keys(CONTENT_TYPE_REGISTRY);
    assert.ok(typeKeys.length >= 43, `Expected at least 43 content types, found ${typeKeys.length}`);

    const categories = new Set(Object.values(CONTENT_TYPE_REGISTRY).map((m) => m.category));
    assert.ok(categories.has('social'), 'Must include social category');
    assert.ok(categories.has('commerce'), 'Must include commerce category');
    assert.ok(categories.has('services'), 'Must include services category');
    assert.ok(categories.has('demand'), 'Must include demand category');
    assert.ok(categories.has('media'), 'Must include media category');
    assert.ok(categories.has('other'), 'Must include other category');

    // YouTube review meta check
    const ytMeta = CONTENT_TYPE_REGISTRY['youtube_review'];
    assert.ok(ytMeta, 'youtube_review must exist in registry');
    assert.equal(ytMeta.category, 'media');
    assert.ok(ytMeta.eligibleSurfaces.includes('social_feed'));

    // Demand meta check
    const demandMeta = CONTENT_TYPE_REGISTRY['product_demand'];
    assert.ok(demandMeta, 'product_demand must exist in registry');
    assert.equal(demandMeta.category, 'demand');
    assert.ok(demandMeta.eligibleSurfaces.includes('demand_board'));
  });

  await t.test('2. YouTube URL strict allowlist and SSRF protection', () => {
    // Valid URLs
    const valid1 = parseAndValidateYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(valid1.valid, true);
    assert.equal(valid1.videoId, 'dQw4w9WgXcQ');

    const valid2 = parseAndValidateYouTubeUrl('https://youtu.be/dQw4w9WgXcQ?t=42');
    assert.equal(valid2.valid, true);
    assert.equal(valid2.videoId, 'dQw4w9WgXcQ');

    const valid3 = parseAndValidateYouTubeUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ');
    assert.equal(valid3.valid, true);
    assert.equal(valid3.videoId, 'dQw4w9WgXcQ');

    // Invalid & SSRF targets
    const ssrf1 = parseAndValidateYouTubeUrl('http://169.254.169.254/latest/meta-data/');
    assert.equal(ssrf1.valid, false);

    const ssrf2 = parseAndValidateYouTubeUrl('https://evil-youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(ssrf2.valid, false);

    const ssrf3 = parseAndValidateYouTubeUrl('javascript:alert(1)');
    assert.equal(ssrf3.valid, false);

    const malformed = parseAndValidateYouTubeUrl('https://youtube.com/watch?v=invalid_short');
    assert.equal(malformed.valid, false);
  });

  await t.test('3. Universal Content Input Validation', () => {
    // Empty post rejection
    const emptyRes = validateUniversalContentInput({
      contentType: 'text_post',
      body: '   ',
    });
    assert.equal(emptyRes.valid, false);
    assert.ok(emptyRes.errors.length > 0);

    // YouTube review requiring valid link
    const ytNoUrl = validateUniversalContentInput({
      contentType: 'youtube_review',
      body: 'Great review video',
      externalUrl: '',
    });
    assert.equal(ytNoUrl.valid, false);

    const ytValid = validateUniversalContentInput({
      contentType: 'youtube_review',
      body: 'Great review video',
      externalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    assert.equal(ytValid.valid, true);

    // Special offer requiring positive discount
    const offerNoDiscount = validateUniversalContentInput({
      contentType: 'special_offer',
      body: 'Huge sale drop',
      structuredPayload: { discountValue: 0 },
    });
    assert.equal(offerNoDiscount.valid, false);

    const offerValid = validateUniversalContentInput({
      contentType: 'special_offer',
      body: 'Huge sale drop',
      structuredPayload: { promoCode: 'SUMMER2026', discountValue: 15 },
    });
    assert.equal(offerValid.valid, true);
  });

  await t.test('4. Surface Distribution Resolution', () => {
    const feedSurfaces = resolveEligibleSurfacesForContent('text_post', 'public');
    assert.ok(feedSurfaces.includes('social_feed'));

    const demandSurfaces = resolveEligibleSurfacesForContent('product_demand', 'public');
    assert.ok(demandSurfaces.includes('demand_board'));
    assert.ok(demandSurfaces.includes('social_feed'));

    // Private content restricted from public aggregators
    const privateSurfaces = resolveEligibleSurfacesForContent('text_post', 'private');
    assert.deepEqual(privateSurfaces, []);
  });

  await t.test('5. Content Permissions and Access Control', async () => {
    // Ordinary citizen
    const citizenPerms = resolveUserContentPermissions({
      uid: 'user_1',
      role: 'buyer',
    });
    assert.equal(hasAllPermissionsForContentType('text_post', citizenPerms), true);

    const partialPerms = new Set<ContentPermissionKey>(['content.create']);
    assert.equal(hasAllPermissionsForContentType('text_post', partialPerms), false);

    // Business context check
    const nonMemberBiz = await verifyBusinessContextAccess('user_1', 'biz_99');
    assert.equal(Boolean(nonMemberBiz), false);

    // Visibility test
    const privateItem = {
      authorId: 'user_author',
      visibility: 'private' as const,
      lifecycleStatus: 'published' as const,
    };
    assert.equal(isContentVisibleToViewer(privateItem, 'user_author'), true);
    assert.equal(isContentVisibleToViewer(privateItem, 'user_stranger'), false);
    assert.equal(isContentVisibleToViewer(privateItem, 'admin_user', 'admin'), true);
  });

  await t.test('6. Lifecycle State Machine transitions', () => {
    // Valid transitions
    assert.equal(isValidLifecycleTransition('draft', 'published'), true);
    assert.equal(isValidLifecycleTransition('scheduled', 'published'), true);
    assert.equal(isValidLifecycleTransition('published', 'archived'), true);
    assert.equal(isValidLifecycleTransition('open', 'responses_received'), true);
    assert.equal(isValidLifecycleTransition('responses_received', 'fulfilled'), true);

    // Invalid transitions
    assert.equal(isValidLifecycleTransition('deleted', 'published'), false);
    assert.equal(isValidLifecycleTransition('cancelled', 'published'), false);
    assert.equal(isValidLifecycleTransition('fulfilled', 'draft'), false);
  });

  await t.test('7. Content Creation, Draft, and Lifecycle Transition', async () => {
    // Save draft
    const draft = await saveUniversalContentDraft('user_alice', {
      contentType: 'text_post',
      body: 'Draft notes for tomorrow',
    });
    assert.equal(draft.lifecycleStatus, 'draft');

    // Publish draft
    const published = await transitionContentLifecycle(draft.id, 'published', 'user_alice');
    assert.equal(published.lifecycleStatus, 'published');
    assert.ok(published.publishedAt);

    // Archive content
    const archived = await transitionContentLifecycle(draft.id, 'archived', 'user_alice');
    assert.equal(archived.lifecycleStatus, 'archived');

    // Disallow invalid transition from archived to published
    await assert.rejects(
      async () => {
        await transitionContentLifecycle(draft.id, 'draft', 'user_alice');
      },
      /Invalid lifecycle transition/i
    );
  });

  await t.test('8. Background Lifecycle Sweep (Auto-expiry & Idempotency)', async () => {
    // Create a 24h story with expired timestamp
    const story = await createUniversalContentRecord('user_bob', {
      contentType: 'temporary_photo',
      body: 'Flash sale for the next 24 hours only!',
      expiresAt: new Date(Date.now() - 5000).toISOString(), // expired 5 seconds ago
    });
    assert.equal(story.lifecycleStatus, 'published');

    // Create a regular post (does not expire)
    const normalPost = await createUniversalContentRecord('user_bob', {
      contentType: 'text_post',
      body: 'Evergreen post that should stay published',
    });

    // Run lifecycle sweep
    const sweepResult1 = await runContentLifecycleSweep();
    assert.ok(sweepResult1.expiredTemporary >= 1, 'Should have expired the story');

    // Verify story is now expired
    const updatedStory = await getUniversalContentById(story.id);
    assert.equal(updatedStory?.lifecycleStatus, 'expired');

    // Verify regular post remains published
    const updatedNormal = await getUniversalContentById(normalPost.id);
    assert.equal(updatedNormal?.lifecycleStatus, 'published');

    // Idempotency check: running second sweep does not re-expire or error
    const sweepResult2 = await runContentLifecycleSweep();
    assert.equal(sweepResult2.expiredTemporary, 0, 'Second run should not re-expire already expired items');
  });

  await t.test('9. Demand Sourcing Proposals & Owner Fulfillment Closure', async () => {
    // Create open demand
    const demand = await createUniversalContentRecord('buyer_sam', {
      contentType: 'product_demand',
      title: 'Need 500 Bags of Rice Grade A',
      body: 'Looking for wholesale supplier for delivery to Mirpur',
      structuredPayload: {
        requiredQuantity: 500,
        unit: 'bags',
        targetBudget: 1500000,
      },
    });
    assert.equal(demand.lifecycleStatus, 'open');

    // Supplier submits proposal
    const proposal = await createDemandResponse({
      contentId: demand.id,
      responderId: 'supplier_karim',
      responderName: 'Karim Agro Traders',
      proposedPrice: 1450000,
      quantityOffered: 500,
      deliveryDays: 3,
      message: 'Can deliver within 3 days directly to your warehouse.',
    });
    assert.equal(proposal.status, 'submitted');

    // Verify proposal listed
    const quotes = await listDemandResponses(demand.id);
    assert.equal(quotes.length, 1);
    assert.equal(quotes[0].proposedPriceBdt, 1450000);

    // Owner shortlists and accepts proposal
    const accepted = await updateDemandResponseStatus({
      contentId: demand.id,
      responseId: proposal.id,
      status: 'accepted',
    });
    assert.equal(accepted?.status, 'accepted');

    // Owner marks demand fulfilled
    const fulfilled = await transitionContentLifecycle(demand.id, 'fulfilled', 'buyer_sam');
    assert.equal(fulfilled.lifecycleStatus, 'fulfilled');

    // Once fulfilled, new proposals are rejected
    await assert.rejects(
      async () => {
        await createDemandResponse({
          contentId: demand.id,
          responderId: 'supplier_rahim',
          proposedPrice: 1400000,
        });
      },
      /Cannot submit proposal.*closed or fulfilled/i
    );
  });

  await t.test('10. Dynamic Content Offer Promo Checkout Integration', async () => {
    // Create an active offer promo
    const offer = await createUniversalContentRecord('vendor_store', {
      contentType: 'special_offer',
      body: 'Eid Special 20% discount on wholesale orders',
      structuredPayload: {
        promoCode: 'EID2026',
        discountPercentage: 20,
        minOrderAmount: 5000,
      },
    });
    assert.equal(offer.lifecycleStatus, 'published');

    // Test promo code match on qualifying cart total
    const validPromo = evaluateDynamicContentOfferPromo('EID2026', 10000);
    assert.ok(validPromo.matched, 'Promo code should match');
    assert.equal(validPromo.valid, true);
    assert.equal(validPromo.code, 'EID2026');
    assert.equal(validPromo.discountBdt, 2000); // 20% of 10000

    // Test promo code with cart total below minimum order amount
    const belowMinPromo = evaluateDynamicContentOfferPromo('EID2026', 2000);
    assert.equal(belowMinPromo.valid, false, 'Should reject promo when order total is below minimum');

    // Test non-existent promo code
    const invalidPromo = evaluateDynamicContentOfferPromo('NONEXISTENT_CODE', 10000);
    assert.equal(invalidPromo.matched, false, 'Unknown code should not match');

    // Expire offer and test that code is no longer accepted
    await updateUniversalContentLifecycle(offer.id, 'expired');
    const expiredPromo = evaluateDynamicContentOfferPromo('EID2026', 10000);
    assert.equal(expiredPromo.valid, false, 'Expired offer promo must not be accepted');
  });
});
