import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function setup(data = { nickname: null, suggestedNickname: "Google Name" }, request) {
  const calls = [];
  const listeners = new Set();
  let session = { status: "authenticated", sessionVersion: 1, user: { userId: 1, userUuid: "u1" } };
  const source = new URL("./nicknameApi.ts", import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const context = { exports: {}, AbortController, require(id) {
    if (id.endsWith("axiosRequest")) return { apiRequest: async (path, options) => {
      calls.push({ path, method: options.method, body: options.body });
      return request ? request(options) : { code: "SUCCESS", data };
    } };
    assert.ok(id.endsWith("useAuthStore"));
    return { useAuthStore: { getState: () => session, subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } } };
  } };
  vm.runInNewContext(outputText, context);
  return { api: context.exports, calls, scope: context.exports.getNicknameScope(session), switchAccount() {
    session = { ...session, sessionVersion: 2, user: { userId: 2, userUuid: "u2" } };
    listeners.forEach((fn) => fn(session));
  } };
}

test("a Google suggestion is not a saved nickname and lookup never writes", async () => {
  const { api, scope, calls } = setup();
  const profile = await api.getBoardNickname(scope);
  assert.equal(profile.nickname, null);
  assert.equal(profile.suggestedNickname, "Google Name");
  assert.deepEqual(calls, [{ path: "/boards/me/nickname", method: "GET", body: undefined }]);
});

test("only an explicit nonblank nickname is sent to PUT", async () => {
  const { api, scope, calls } = setup({ nickname: "Board name", suggestedNickname: "Google Name" });
  await assert.rejects(api.saveBoardNickname(scope, "   "));
  assert.equal((await api.saveBoardNickname(scope, " Board name ")).nickname, "Board name");
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ path: "/boards/me/nickname", method: "PUT", body: { nickname: "Board name" } }]);
});

test("an invalid lookup cannot permit composing a post", async () => {
  const { api, scope } = setup({ suggestedNickname: "Google Name" });
  await assert.rejects(api.getBoardNickname(scope), /Invalid board nickname/);
});

test("an account change aborts requests and prevents writes for the stale scope", async () => {
  let resolve, signal;
  const { api, scope, calls, switchAccount } = setup(null, (options) => {
    signal = options.signal;
    return new Promise((done) => { resolve = done; });
  });
  const pending = api.getBoardNickname(scope);
  switchAccount();
  assert.equal(signal.aborted, true);
  resolve({ code: "SUCCESS", data: { nickname: "Old account", suggestedNickname: null } });
  await assert.rejects(pending, /cancelled/);
  await assert.rejects(api.saveBoardNickname(scope, "Old account"), /cancelled/);
  assert.equal(calls.length, 1);
});
