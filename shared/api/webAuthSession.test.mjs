import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import axios from "axios";
import ts from "typescript";

const require = createRequire(import.meta.url);
const files = {
  "@/shared/store/useAuthStore": "../store/useAuthStore.ts",
  "@/shared/api/axiosRequest": "./axiosRequest.ts",
  "@/domains/auth/api/authApi": "../../domains/auth/api/authApi.ts",
  "@/domains/auth/services/webAuthSession": "../../domains/auth/services/webAuthSession.ts",
};
const profile = { userId: 1, userUuid: "test-user", provider: "google", nickName: "Test User" };
const meta = { newUser: false, newConnection: true };
const token = (accessToken) => ({ accessToken, tokenType: "Bearer", expiresIn: 7200, refreshTokenExpiresIn: 2592000 });
const me = { userId: 1, userUuid: "test-user", provider: "google", authType: "USER", jti: "fake-id" };
const success = (config, data) => ({ config, status: 200, data: { code: "SUCCESS", data } });
const failed = (config, status) => new axios.AxiosError("controlled failure", undefined, config, undefined,
  status ? { status, config, data: { code: status === 401 ? "UNAUTHORIZED" : "ERROR" } } : undefined);

function setup(rows = new Map()) {
  const cache = new Map();
  const adapters = [];
  const localStorage = {
    getItem: (key) => rows.get(key) ?? null,
    setItem: (key, value) => { rows.set(key, value); },
    removeItem: (key) => { rows.delete(key); },
  };
  const axiosMock = new Proxy(axios, {
    get(target, key) {
      if (key !== "create") return target[key];
      return (options) => {
        const client = axios.create(options);
        client.defaults.adapter = (config) => {
          const handle = adapters.at(-1);
          assert.ok(handle, `Unexpected request ${config.url}`);
          return handle(config);
        };
        return client;
      };
    },
  });
  const context = vm.createContext({ window: { localStorage }, localStorage, console: { log() {}, warn() {}, error() {} } });
  function load(id) {
    if (id === "axios") return axiosMock;
    if (!files[id]) return require(id);
    if (cache.has(id)) return cache.get(id);
    const exports = {};
    cache.set(id, exports);
    const source = readFileSync(new URL(files[id], import.meta.url), "utf8");
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
    vm.runInContext(`(function(exports, require) {${outputText}\n})`, context)(exports, load);
    return exports;
  }
  const { useAuthStore: store } = load("@/shared/store/useAuthStore");
  const { apiClient } = load("@/shared/api/axiosRequest");
  return { store, apiClient, rows, load, respond(handler) { adapters.push(handler); } };
}

function seed() {
  return new Map([["timing-auth", JSON.stringify({ state: { user: profile, loginMeta: meta, token: { ...token("old"), refreshToken: "legacy" } }, version: 0 })]]);
}

test("migrates persisted tokens and does not persist a new access token", () => {
  const { rows, store } = setup(seed());
  assert.equal(store.getState().token, null);
  assert.equal(store.getState().status, "checking");
  assert.equal(Object.hasOwn(JSON.parse(rows.get("timing-auth")).state, "token"), false);
  store.getState().setLogin(profile, token("new"), meta);
  assert.equal(store.getState().token.accessToken, "new");
  assert.equal(Object.hasOwn(JSON.parse(rows.get("timing-auth")).state, "token"), false);
});

test("restores from cookie before reading /me, and mismatched cached profile is discarded", async () => {
  const { store, respond, load } = setup(seed());
  const { restoreWebSession } = load("@/domains/auth/services/webAuthSession");
  const calls = [];
  respond(async (c) => {
    calls.push(c.url);
    if (c.url === "/auth/refresh") {
      assert.equal(c.method, "post");
      assert.equal(c.withCredentials, true);
      assert.equal(c.data, undefined);
      assert.equal(c.headers.has("Authorization"), false);
      return success(c, { token: token("restored") });
    }
    assert.equal(c.url, "/auth/me");
    assert.equal(store.getState().status, "checking");
    assert.equal(c.headers.get("Authorization"), "Bearer restored");
    return success(c, { ...me, userId: 2, userUuid: "different" });
  });
  await Promise.all([restoreWebSession(), restoreWebSession()]);
  assert.deepEqual(calls, ["/auth/refresh", "/auth/me"]);
  assert.equal(store.getState().status, "authenticated");
  assert.equal(store.getState().user.userId, 2);
  assert.equal(store.getState().user.nickName, undefined);
  assert.equal(store.getState().loginMeta, null);
});

test("concurrent 401s use one cookie POST and retry each original request once", async () => {
  const { store, respond, apiClient } = setup();
  store.getState().setLogin(profile, token("old"), meta);
  const calls = [];
  let finishRefresh;
  const rotation = new Promise((resolve) => { finishRefresh = resolve; });
  respond(async (c) => {
    calls.push([c.url, c.headers.get("Authorization")]);
    if (c.url === "/auth/refresh") {
      assert.equal(c.data, undefined);
      assert.equal(c.withCredentials, true);
      await rotation;
      return success(c, { token: token("renewed") });
    }
    if (c.headers.get("Authorization") === "Bearer old") throw failed(c, 401);
    assert.equal(c.headers.get("Authorization"), "Bearer renewed");
    return success(c, null);
  });
  const pending = Promise.all([apiClient.get("/first"), apiClient.get("/second")]);
  const completed = assert.doesNotReject(pending);
  await new Promise((resolve) => setImmediate(resolve));
  finishRefresh();
  await completed;
  assert.equal(calls.filter(([p]) => p === "/auth/refresh").length, 1);
  for (const path of ["/first", "/second"]) {
    assert.deepEqual(calls.filter(([p]) => p === path).map(([, header]) => header), ["Bearer old", "Bearer renewed"]);
  }
});

for (const [status, expected] of [[401, "anonymous"], [undefined, "authenticated"], [503, "authenticated"]]) {
  test(`refresh ${status ?? "network failure"} results in ${expected} without replay`, async () => {
    const { store, respond, apiClient } = setup();
    store.getState().setLogin(profile, token("old"), meta);
    const calls = [];
    respond(async (c) => {
      calls.push(c.url);
      throw failed(c, c.url === "/auth/refresh" ? status : 401);
    });
    await assert.rejects(apiClient.get("/protected"));
    assert.deepEqual(calls, ["/protected", "/auth/refresh"]);
    assert.equal(store.getState().status, expected);
    assert.equal(store.getState().token?.accessToken, status === 401 ? undefined : "old");
  });
}

test("local logout removes the auth cache and suppresses restoration even if revocation is unavailable", async () => {
  const { rows, store, respond, load } = setup(seed());
  const { logoutWebSession } = load("@/domains/auth/services/webAuthSession");
  store.getState().setLogin(profile, token("old"), meta);
  respond(async (c) => {
    assert.equal(c.url, "/auth/logout");
    assert.equal(c.method, "post");
    assert.equal(c.withCredentials, true);
    throw failed(c, 404);
  });
  assert.equal(await logoutWebSession(), false);
  assert.equal(store.getState().status, "anonymous");
  assert.equal(rows.has("timing-auth"), false);
  const again = setup(rows);
  await again.load("@/domains/auth/services/webAuthSession").restoreWebSession();
  assert.equal(again.store.getState().status, "anonymous");
});

test("missing cookie resolves to guest; transient startup failure stays retryable", async () => {
  const { store, respond, load } = setup(seed());
  const { restoreWebSession } = load("@/domains/auth/services/webAuthSession");
  respond(async (c) => { assert.equal(c.url, "/auth/refresh"); throw failed(c, 503); });
  await restoreWebSession();
  assert.equal(store.getState().status, "unavailable");
  assert.equal(store.getState().token, null);
  respond(async (c) => { assert.equal(c.url, "/auth/refresh"); throw failed(c, 401); });
  await restoreWebSession();
  assert.equal(store.getState().status, "anonymous");
  assert.equal(store.getState().user, null);
});

test("401 on replay cannot trigger another refresh or undo a successful rotation", async () => {
  const { store, respond, apiClient } = setup();
  store.getState().setLogin(profile, token("old"), meta);
  const calls = [];
  respond(async (c) => {
    calls.push(c.url);
    if (c.url === "/auth/refresh") return success(c, { token: token("renewed") });
    throw failed(c, 401);
  });
  await assert.rejects(apiClient.get("/protected"));
  assert.deepEqual(calls, ["/protected", "/auth/refresh", "/protected"]);
  assert.equal(store.getState().token.accessToken, "renewed");
});

test("logout waits for pending rotation without adopting its token", async () => {
  const { store, respond, load } = setup();
  store.getState().setLogin(profile, token("old"), meta);
  const { refreshAccessToken } = load("@/shared/api/axiosRequest");
  const { logoutWebSession } = load("@/domains/auth/services/webAuthSession");
  const calls = [];
  let finish;
  const rotation = new Promise((resolve) => { finish = resolve; });
  respond(async (c) => {
    calls.push(c.url);
    if (c.url === "/auth/refresh") {
      await rotation;
      return success(c, { token: token("must-not-adopt") });
    }
    assert.equal(c.url, "/auth/logout");
    return { config: c, status: 204 };
  });
  const refreshing = assert.rejects(refreshAccessToken());
  const loggingOut = logoutWebSession();
  assert.equal(store.getState().status, "signingOut");
  assert.deepEqual(calls, ["/auth/refresh"]);
  finish();
  await refreshing;
  assert.equal(await loggingOut, true);
  assert.deepEqual(calls, ["/auth/refresh", "/auth/logout"]);
  assert.equal(store.getState().token, null);
  assert.equal(store.getState().status, "anonymous");
});
