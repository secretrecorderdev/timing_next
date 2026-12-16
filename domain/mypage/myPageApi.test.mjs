import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = new URL("./myPageApi.ts", import.meta.url);
const profile = { nickname: null, email: null, provider: "GOOGLE", memberType: "USER", createdAt: "2026-01-01T00:00:00Z" };
function setup(request = async () => ({ code: "SUCCESS", data: profile })) {
  const calls = [];
  const listeners = new Set();
  let session = { status: "authenticated", sessionVersion: 1, user: { userId: 1, userUuid: "u1" },
    beginLogout: () => calls.push("beginLogout"), clearSession: () => calls.push("clearSession") };
  const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const context = { exports: {}, AbortController, require(id) {
    if (id.endsWith("axiosRequest")) return { apiRequest: async (path, options) => {
      calls.push([path, options.method, options.body]);
      return request(options);
    } };
    assert.ok(id.endsWith("useAuthStore"));
    return { useAuthStore: { getState: () => session, subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } } };
  } };
  vm.runInNewContext(outputText, context);
  return { api: context.exports, calls, scope: context.exports.getMyPageScope(session), switchAccount() {
    session = { ...session, sessionVersion: 2, user: { userId: 2, userUuid: "u2" } };
    listeners.forEach((fn) => fn(session));
  } };
}

const plain = (value) => JSON.parse(JSON.stringify(value));

test("loads the self-only profile without using a provider name as a nickname", async () => {
  const { api, scope, calls } = setup();
  assert.equal((await api.getMyProfile(scope)).nickname, null);
  assert.deepEqual(calls, [["/users/me", "GET", undefined]]);
});

test("sends only the trimmed nickname to the profile save route", async () => {
  const { api, scope, calls } = setup(async () => ({ code: "SUCCESS", data: { ...profile, nickname: "새 이름" } }));
  await assert.rejects(api.saveMyNickname(scope, "   "));
  assert.equal((await api.saveMyNickname(scope, " 새 이름 ")).nickname, "새 이름");
  assert.deepEqual(plain(calls), [["/users/me/nickname", "PUT", { nickname: "새 이름" }]]);
});

test("loads agreement history without collapsing repeated versions or decisions", async () => {
  const events = [true, false].map((agreed, id) => ({ id: id + 1, termsType: "MARKETING_EMAIL", title: "Email", version: "v1", agreed, createdAt: profile.createdAt }));
  const { api, scope, calls } = setup(async () => ({ code: "SUCCESS", data: events }));
  assert.deepEqual(plain(await api.getMyAgreements(scope)), events);
  assert.deepEqual(calls, [["/users/me/agreements", "GET", undefined]]);
});

test("sends explicit independent marketing decisions", async () => {
  const { api, scope, calls } = setup(async () => ({ code: "SUCCESS", data: { requiredTermsAgreed: true, terms: [] } }));
  await api.saveMyMarketing(scope, { email: false, push: true });
  assert.deepEqual(plain(calls), [["/users/me/marketing", "PUT", { email: false, push: true }]]);
});

test("withdrawal omits a blank reason and clears local auth only after success", async () => {
  const { api, scope, calls } = setup(async () => "");
  await api.withdrawMyAccount(scope, "  ");
  assert.deepEqual(plain(calls), [["/users/me/withdraw", "POST", {}], "beginLogout", "clearSession"]);
});

test("failed withdrawal leaves local auth intact", async () => {
  const { api, scope, calls } = setup(async () => { throw new Error("offline"); });
  await assert.rejects(api.withdrawMyAccount(scope, " reason "), /offline/);
  assert.deepEqual(plain(calls), [["/users/me/withdraw", "POST", { reason: "reason" }]]);
});

test("a withdrawal response for a previous session cannot sign out the replacement account", async () => {
  let finish, signal;
  const { api, scope, calls, switchAccount } = setup((options) => {
    signal = options.signal;
    return new Promise((resolve) => { finish = resolve; });
  });
  const pending = api.withdrawMyAccount(scope, "");
  switchAccount();
  assert.equal(signal.aborted, true);
  finish("");
  await assert.rejects(pending, /cancelled/);
  await assert.rejects(api.getMyProfile(scope), /cancelled/);
  assert.equal(calls.length, 1);
});
