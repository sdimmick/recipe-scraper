import { describe, expect, it } from 'vitest';
import { cleanText } from '../src/lib/text';

describe('cleanText', () => {
  it('strips tags, decodes entities (including double-encoded) and collapses whitespace', () => {
    expect(cleanText('<p>Salt &amp;  <b>pepper</b></p>')).toBe('Salt & pepper');
    expect(cleanText('Mom&amp;#39;s pie')).toBe("Mom's pie");
    expect(cleanText('a\u00a0\n b')).toBe('a b');
    expect(cleanText(null)).toBe('');
    expect(cleanText(4)).toBe('4');
  });

  it('does not create markup from decoded text', () => {
    expect(cleanText('&lt;script&gt;x&lt;/script&gt;')).toBe('<script>x</script>');
  });
});
