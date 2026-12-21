import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('evaluating a fresh module twice installs just one stylesheet', () => {
  const styles: { textContent: string }[] = [];
  const document = {
    head: {
      appendChild: (style: { textContent: string }) => styles.push(style),
      querySelectorAll: () => styles,
    },
    createElement: () => ({
      textContent: '',
      appendChild(text: string) {
        this.textContent = text;
      },
    }),
    createTextNode: (text: string) => text,
  };
  const bundle = readFileSync(require.resolve('sonner'), 'utf8');
  for (let i = 0; i < 2; i++) runInNewContext(bundle, { document, require, exports: {} });
  expect(styles).toHaveLength(1);
});
