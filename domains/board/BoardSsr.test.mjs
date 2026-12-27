import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { fileURLToPath } from "node:url";

// Run after `pnpm build`: TIMING_BOARD_SSR_TEST=1 node --test domains/board/BoardSsr.test.mjs
const root = fileURLToPath(new URL("../../", import.meta.url));
const nextBin = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

test("built Next renders public board lists and detail/comments in initial HTML without forwarding identity or tracking views", { skip: process.env.TIMING_BOARD_SSR_TEST !== "1", timeout: 30000 }, async (t) => {
  const requests = [];
  const privilegedOnly = "Never serialize this private data";
  const boards = ["all", "notice", "algorithm", "trade", "free", "inquiry"].map((boardCode) => ({ boardCode, boardName: `Fixture board ${boardCode}`, description: "Fixture board description" }));
  const summary = { postId: 41, boardCode: "free", boardName: "Fixture board free", title: "SSR fixture post", contentPreview: "SSR fixture preview", authorNickname: "Fixture author", createdAt: "2026-01-02T09:30:01", commentCount: 1, viewCount: 3, likeCount: 0, secret: false, notice: false };
  const holdings = '<table class="kiwoom-holdings"><thead><tr><th>종목</th><th>수량</th><th>평가금액</th><th>평가손익</th><th>수익률</th></tr></thead><tbody><tr><td>매우 긴 종목 이름 SSR fixture</td><td>12,345</td><td>123,456,789</td><td><span style="color:#e5484d">+12,345,678</span></td><td>+12.34%</td></tr></tbody></table>';
  const backend = createServer((request, response) => {
    const path = request.url;
    requests.push({ path, method: request.method, cookie: request.headers.cookie, authorization: request.headers.authorization });
    const masked = { ...summary, postId: 42, secret: true, masked: true, title: "비밀글입니다.", contentPreview: "작성자와 관리자만 열람할 수 있습니다.", authorNickname: null, commentCount: 0, viewCount: 0 };
    const data = path === "/boards" ? boards
      : path.startsWith("/boards/free/posts/42") && request.headers.authorization ? { ...summary, title: privilegedOnly, content: privilegedOnly }
      : boards.some(({ boardCode }) => path === `/boards/${boardCode}/posts?page=0&size=20`) ? { items: path.includes("/free/") || path.includes("/all/") ? [summary, request.headers.authorization ? { ...masked, masked: false, title: privilegedOnly, contentPreview: privilegedOnly } : masked] : [summary], hasNext: true, canWrite: false, canPin: false }
      : path === "/boards/free/posts/41" ? { ...summary, contentFormat: "HTML", content: '<p><strong>SSR fixture body</strong></p><table><thead><tr><th>Holding</th></tr></thead><tbody><tr><td>Fixture stock</td></tr></tbody></table>' + holdings, canEdit: false, canInteract: false, liked: false }
      : path === "/boards/free/posts/41/comments" ? [{ commentId: 8, parentCommentId: null, authorNickname: "Fixture critic", contentFormat: "TEXT", content: "SSR fixture <strong>legacy</strong>", createdAt: summary.createdAt, canEdit: false, deleted: false }]
      : undefined;
    response.writeHead(data ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify({ code: data ? "SUCCESS" : "NOT_FOUND", data }));
  });
  const backendPort = await listen(backend);
  t.after(() => backend.close());
  const reserve = createServer();
  const port = await listen(reserve);
  await new Promise((resolve) => reserve.close(resolve));
  const child = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], { cwd: root,
    env: { ...process.env, TIMING_NODE_API_BASE_URL: `http://127.0.0.1:${backendPort}` }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => child.kill());
  let output = "";
  child.stdout.on("data", (data) => { output += data; });
  child.stderr.on("data", (data) => { output += data; });
  for (let i = 0; i < 100 && !output.includes("Ready in") && child.exitCode === null; i++) await new Promise((resolve) => setTimeout(resolve, 100));
  assert.match(output, /Ready in/);
  const get = (path) => fetch(`http://127.0.0.1:${port}${path}`, { redirect: "manual", headers: { cookie: "fixture=private", authorization: "Bearer fixture" } });
  const landing = await get("/en/board");
  assert.equal(landing.status, 307);
  assert.equal(landing.headers.get("location"), "/en/board/all");
  for (const [locale, more] of [["en", "Load more"], ["ko", "더 보기"]]) {
    const list = await get(`/${locale}/board/free`);
    assert.equal(list.status, 200);
    const html = (await list.text()).split("<script>self.__next_f")[0];
    assert.match(html, /<h1[^>]*>Fixture board free<\/h1>/);
    assert.match(html, new RegExp(`href="/${locale}/board/detail/free/41"`));
    assert.match(html, /<h2[^>]*><span[^>]*>SSR fixture post<\/span><\/h2>/);
    assert.match(html, new RegExp(more));
    const detail = await get(`/${locale}/board/detail/free/41`);
    assert.equal(detail.status, 200);
    const markup = (await detail.text()).split("<script>self.__next_f")[0];
    assert.match(markup, /<strong>SSR fixture body<\/strong>/);
    assert.match(markup, /<div class="board-table-scroll" tabindex="0"><table><thead><tr><th>Holding<\/th><\/tr><\/thead><tbody><tr><td>Fixture stock<\/td><\/tr><\/tbody><\/table><\/div>/);
    assert.ok(markup.includes(`<div class="board-table-scroll board-table-scroll--holdings" tabindex="0">${holdings}</div>`));
    assert.match(markup, /ant-tag-solid[^>]*background-color:#8C76BD;color:#FFFFFF[^>]*>Fixture board free<\/span>/);
    assert.match(markup, /<h1[^>]*text-\(--foreground\)[^>]*hover:text-primary[^>]*>SSR fixture post<\/h1>/);
    assert.match(markup, /SSR fixture &lt;strong&gt;legacy&lt;\/strong&gt;/);
    assert.doesNotMatch(markup, /href="\/(?:ko|en)\/board\/edit\//);
    assert.match(markup, /justify-end gap-3[^>]*><button[^]*?aria-expanded="false"[^]*?<button[^>]*aria-pressed="false"/);
  }
  for (const { boardCode } of boards) {
    const url = `/ko/board/${boardCode}`;
    const list = await get(url);
    assert.equal(list.status, 200);
    const response = await list.text();
    const html = response.split("<script>self.__next_f")[0];
    assert.match(html, new RegExp(`<a(?=[^>]*aria-current="page")(?=[^>]*href="${url}")[^>]*>`));
    if (boardCode === "all") assert.match(html, /href="\/ko\/board\/detail\/free\/41"/);
    if (boardCode === "all" || boardCode === "free") {
      assert.match(html, /anticon-lock[^]*비밀글입니다\.[^]*작성자와 관리자만 열람할 수 있습니다\./);
      assert.doesNotMatch(html, /href="\/ko\/board\/detail\/free\/42"/);
      assert.ok(!response.includes(privilegedOnly));
    }
  }
  const secretDetail = await get("/ko/board/detail/free/42");
  const secretHtml = await secretDetail.text();
  assert.ok(!secretHtml.includes(privilegedOnly));
  assert.doesNotMatch(secretHtml.split("<script>self.__next_f")[0], /이 내용을 볼 수 없거나 삭제되었습니다/);
  const requestCount = requests.filter(({ path }) => path !== "/boards").length;
  for (const url of ["FREE", "detail/FREE/41", "write/FREE", "edit/FREE/41", "detail/all/41", "write/all", "edit/all/41"]) {
    const response = await get(`/ko/board/${url}`);
    assert.equal(response.status, 404);
    await response.text();
  }
  assert.equal(requests.filter(({ path }) => path !== "/boards").length, requestCount);
  assert.ok(requests.length >= 5);
  assert.ok(requests.every(({ method, cookie, authorization }) => method === "GET" && !cookie && !authorization));
});
