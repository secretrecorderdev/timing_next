import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const transpile = (path, imports) => {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const exports = {};
  Function("exports", "require", outputText)(exports, (id) => imports[id] ?? require(id));
  return exports;
};

const term = (termsId, termsType, required = true, agreed = false, termsVersion = "1.0") => ({
  termsId, termsType, termsVersion, title: termsType, content: "<script>plain text</script>\nSecond line", required, agreed,
});
const documents = [term(1, "TERMS_OF_SERVICE"), term(2, "PRIVACY_POLICY", true, true), term(3, "MARKETING_EMAIL", false)];
const response = (terms = documents, requiredTermsAgreed = false) => ({ code: "SUCCESS", data: { terms, requiredTermsAgreed } });

function setup(reply) {
  let auth = { status: "authenticated", user: { userId: 1, userUuid: "test" }, sessionVersion: 3 };
  const listeners = new Set();
  const calls = [];
  const api = transpile("../../api/termsApi.ts", {
    "@/shared/api/axiosRequest": { apiRequest: (path, options) => { calls.push({ path, ...options }); return reply(options); } },
    "@/shared/store/useAuthStore": { useAuthStore: {
      getState: () => auth,
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    } },
  });
  return { api, calls, scope: api.getTermsSessionKey(auth), change(next) {
    auth = { ...auth, ...next };
    for (const listener of listeners) listener(auth);
  } };
}

test("reads current documents with the authenticated API client", async () => {
  const { api, calls, scope } = setup(() => response());
  assert.deepEqual(await api.getTermsConsentStatus(scope), response().data);
  assert.equal(calls[0].path, "/terms/consent-status");
  assert.equal(calls[0].method, "GET");
});

test("missing, duplicate, malformed or contradictory required terms cannot unlock the gate", async () => {
  for (const envelope of [response([] , true), response(documents.slice(1), true), response([...documents, term(4, "PRIVACY_POLICY")]),
    response(documents, true), response([{ ...documents[0], content: undefined }, ...documents.slice(1)]), { code: "FAILURE", data: response().data }]) {
    const { api, scope } = setup(() => envelope);
    await assert.rejects(api.getTermsConsentStatus(scope), /Invalid terms consent response/);
  }
});

test("submits exact versions, including an unchecked optional item, without a user ID", async () => {
  const saved = response(documents.map((doc) => doc.required ? { ...doc, agreed: true } : doc), true);
  const { api, calls, scope } = setup(() => saved);
  const items = documents.map(({ termsId, termsVersion, required }) => ({ termsId, termsVersion, agreed: required }));
  assert.deepEqual(await api.saveTermsConsent(scope, { channel: "APP", items }), saved.data);
  assert.equal(calls[0].path, "/terms/consent");
  assert.equal(calls[0].method, "POST");
  assert.deepEqual(calls[0].body, { channel: "APP", items });
});

test("guest identities never have a terms scope, and a changed account discards in-flight results", async () => {
  let finish;
  const { api, calls, scope, change } = setup(() => new Promise((resolve) => { finish = resolve; }));
  assert.equal(api.getTermsSessionKey({ status: "anonymous", user: { userId: 10 }, sessionVersion: 0 }), null);
  const pending = api.getTermsConsentStatus(scope);
  change({ user: { userId: 2, userUuid: "another" }, sessionVersion: 4 });
  assert.equal(calls[0].signal.aborted, true);
  finish(response());
  await assert.rejects(pending);
  await assert.rejects(api.getTermsConsentStatus(scope));
  assert.equal(calls.length, 1);
});

test("loading and saving status use valid block containers", () => {
  const { default: Modal } = transpile("./form/TermsConsentModalClient.tsx", {
    "@/shared/ui/components/common/CommonModalClient": { default: "common-modal" },
    "react-i18next": { useTranslation: () => ({ t: (key) => key }) },
  });
  const modal = Modal({ locale: "en", choices: {}, loading: true, saving: true, onLogout() {} });
  const children = modal.props.children.props.children;

  assert.equal(children[0].type, "div");
  assert.equal(children[5].type, "div");
  assert.equal(children[0].props.role, "status");
  assert.equal(children[5].props.role, "status");
});

test("every document starts unchecked even if previously agreed", () => {
  const { isTermChecked, termsChoiceKey } = transpile("./form/TermsConsentModalClient.tsx", {
    "@/shared/ui/components/common/CommonModalClient": { default: "common-modal" },
  });
  for (const doc of [...documents, term(4, "MARKETING_PUSH", false)]) {
    assert.equal(isTermChecked(doc, {}), false);
    assert.equal(isTermChecked(doc, { [termsChoiceKey(doc)]: true }), true);
    assert.equal(isTermChecked({ ...doc, agreed: true }, {}), false);
    assert.equal(isTermChecked({ ...doc, agreed: true }, { [termsChoiceKey(doc)]: false }), false);
  }
});

test("Agree to all above the list selects every document without submitting", () => {
  const { default: Modal, termsChoiceKey } = transpile("./form/TermsConsentModalClient.tsx", {
    "@/shared/ui/components/common/CommonModalClient": { default: "common-modal" },
    "react-i18next": { useTranslation: () => ({ t: (key) => key }) },
  });
  const terms = [...documents, term(4, "MARKETING_PUSH", false)];
  const choices = {};
  const props = {
    locale: "en", terms, choices, onLogout: () => {}, onSave: () => assert.fail("must not submit"),
    onChange: (doc, checked) => { choices[termsChoiceKey(doc)] = checked; },
  };
  const controls = (modal) => modal.props.children.props.children[4].props.children;
  const [description, agreeAll, list] = controls(Modal(props));
  assert.equal(description.type, "p");
  assert.equal(agreeAll.props.children, "termsConsent.agreeAll");
  assert.equal(list.type, "ul");
  assert.equal(list.props.children.every((row) => !row.props.children[0].props.checked), true);
  agreeAll.props.onClick();
  const selected = Modal(props);
  assert.equal(selected.props.confirmDisabled, false);
  const rows = controls(selected)[2].props.children;
  assert.equal(rows.every((row) => row.props.children[0].props.checked), true);
  rows[2].props.children[0].props.onChange({ target: { checked: false } });
  assert.equal(Modal(props).props.confirmDisabled, false);
});

test("modal blocks dismissal and requires an explicit choice for each new required version", () => {
  const { default: Modal, termsChoiceKey } = transpile("./form/TermsConsentModalClient.tsx", {
    "@/shared/ui/components/common/CommonModalClient": { default: "common-modal" },
    "react-i18next": { useTranslation: () => ({ t: (key) => key }) },
  });
  let loggedOut = 0;
  const props = { locale: "en", terms: documents, choices: {}, onLogout: () => loggedOut++ };
  const blocked = Modal(props);
  assert.equal(blocked.props.closeOnBackdropClick, false);
  assert.equal(blocked.props.confirmDisabled, true);
  blocked.props.onBack();
  assert.equal(loggedOut, 0);
  const checked = Object.fromEntries(documents.filter((doc) => doc.required).map((doc) => [termsChoiceKey(doc), true]));
  assert.equal(Modal({ ...props, choices: checked }).props.confirmDisabled, false);
  const newVersion = [{ ...documents[0], termsVersion: "2.0" }, ...documents.slice(1)];
  assert.equal(Modal({ ...props, choices: checked, terms: newVersion }).props.confirmDisabled, true);
});
