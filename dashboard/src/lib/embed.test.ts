import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import { EMBEDDED_DATA_ID, injectRecords } from './embed';

const page = (data: string) =>
  `<html><body><script type="application/json" id="${EMBEDDED_DATA_ID}">${data}</script></body></html>`;

describe('injectRecords', () => {
  it('replaces the placeholder with the records as JSON', () => {
    const html = injectRecords(page('[]'), [{ run_id: 'a' }]);
    expect(html).toBe(page('[{"run_id":"a"}]'));
  });

  it('escapes closing tags so record strings cannot end the script element', () => {
    const html = injectRecords(page('[]'), [{ note: '</script><b>' }]);
    expect(html).toContain('"<\\/script><b>"');
    expect(JSON.parse(html.slice(html.indexOf('['), html.lastIndexOf(']') + 1))).toEqual([
      { note: '</script><b>' },
    ]);
  });

  it('can replace previously injected data', () => {
    const once = injectRecords(page('[]'), [{ a: 1 }]);
    expect(injectRecords(once, [{ b: 2 }])).toBe(page('[{"b":2}]'));
  });

  it('ships the placeholder byte-exact in the page template', () => {
    expect(indexHtml).toContain(
      `<script type="application/json" id="${EMBEDDED_DATA_ID}">[]</script>`,
    );
    expect(() => injectRecords(indexHtml, [])).not.toThrow();
  });

  it('refuses pages without exactly one data element', () => {
    expect(() => injectRecords('<html></html>', [])).toThrow(/exactly one/);
    expect(() => injectRecords(page('[]') + page('[]'), [])).toThrow(/exactly one/);
  });
});
