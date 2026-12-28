import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../layout.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

async function analyticsProps(nodeEnv, gaId) {
  const exports = {};
  const analytics = [];
  const GoogleAnalytics = Symbol('GoogleAnalytics');
  const jsx = (type, props) => {
    if (type === GoogleAnalytics) analytics.push(props);
    return { type, props };
  };
  runInNewContext(outputText, {
    exports,
    process: { env: { NODE_ENV: nodeEnv, NEXT_PUBLIC_GA_ID: gaId } },
    require(name) {
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name === '@next/third-parties/google') return { GoogleAnalytics };
      return {};
    },
  });
  await exports.default({ children: null, params: Promise.resolve({ locale: 'ko' }) });
  return analytics.map((props) => props.gaId);
}

test('mounts Google Analytics once with the configured GA4 ID in production', async () => {
  assert.deepEqual(await analyticsProps('production', 'G-TEST123456'), ['G-TEST123456']);
});

test('skips Google Analytics in development and with missing or invalid configuration', async () => {
  assert.deepEqual(await analyticsProps('development', 'G-TEST123456'), []);
  for (const id of [undefined, '', 'GTM-TEST123456', "G-TEST'", 'G-TEST\n']) {
    assert.deepEqual(await analyticsProps('production', id), []);
  }
});
