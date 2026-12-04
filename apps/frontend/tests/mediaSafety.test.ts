import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PRODUCT_IMAGE_URL,
  safeExternalHref,
  safeMediaHref,
  safeMediaSrc,
  safeTelHref,
  safeVideoSrc,
} from '../src/shared/utils/media.js';

test('Media and URL safety helpers block executable schemes and malformed URIs', () => {
  // safeExternalHref strictly allows http/https and rejects control chars or javascript:
  assert.equal(safeExternalHref('https://maps.google.com/?q=Dhaka'), 'https://maps.google.com/?q=Dhaka');
  assert.equal(safeExternalHref('http://localhost:3000/test'), 'http://localhost:3000/test');
  assert.equal(safeExternalHref('javascript:alert(1)'), undefined);
  assert.equal(safeExternalHref('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(safeExternalHref('vbscript:msgbox(1)'), undefined);
  assert.equal(safeExternalHref('https://example.com/\ninjected'), undefined);

  // safeMediaSrc falls back on unsafe or empty inputs
  assert.equal(safeMediaSrc('https://cdn.example.com/photo.jpg'), 'https://cdn.example.com/photo.jpg');
  assert.equal(safeMediaSrc('/assets/images/sample.png'), '/assets/images/sample.png');
  assert.equal(safeMediaSrc('javascript:alert(1)'), DEFAULT_PRODUCT_IMAGE_URL);
  assert.equal(safeMediaSrc('data:text/html,<svg onload=alert(1)>'), DEFAULT_PRODUCT_IMAGE_URL);
  assert.equal(safeMediaSrc(''), DEFAULT_PRODUCT_IMAGE_URL);

  // safeMediaHref validates preview/download targets
  assert.equal(safeMediaHref('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(safeMediaHref('javascript:alert(1)'), undefined);
  assert.equal(safeMediaHref('data:text/html,<script>1</script>'), undefined);

  // safeVideoSrc blocks javascript: and image/html data URLs
  assert.equal(safeVideoSrc('blob:https://paikarmart.com/1234-5678'), 'blob:https://paikarmart.com/1234-5678');
  assert.equal(safeVideoSrc('javascript:alert(1)'), undefined);
  assert.equal(safeVideoSrc('data:text/html,<script>1</script>'), undefined);

  // safeTelHref strips formatting and blocks injection in tel: links
  assert.equal(safeTelHref('+880 1711-223344'), 'tel:+8801711223344');
  assert.equal(safeTelHref('01711223344'), 'tel:01711223344');
  assert.equal(safeTelHref('javascript:alert(1)'), undefined);
  assert.equal(safeTelHref('12'), undefined);
});
