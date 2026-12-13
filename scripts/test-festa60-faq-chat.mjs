import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../public/_worker.js";
import { topics } from "../public/assets/js/festa60-faq-guide.js";

const origin = "https://festa.example";
const testKey = "unit-test-token";
const migration = await readFile(new URL("../migrations/chat/20261212_add_festa60_chat_quota.sql", import.meta.url), "utf8");
const db = new DatabaseSync(":memory:");
db.exec(migration);
const quota = {
  prepare(sql) {
    return {
      bind(...args) {
        return {
          async first() {
            return db.prepare(sql).get(...args) || null;
          },
        };
      },
    };
  },
};
const env = {
  FESTA60_CHAT_OPENAI_API_KEY: testKey,
  FESTA60_CHAT_QUOTA: quota,
  FAQ_CHAT_RATE_LIMITER: { async limit() { return { success: true }; } },
  get DB() { assert.fail("The application database must never be accessed"); },
};
let calls = [];
const sentInstructions = [];
let modelAnswer = "会場をご案内します。[[venue.main]]";
let failApi = false;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  assert.equal(url, "https://api.openai.com/v1/responses");
  assert.equal(options.headers.authorization, `Bearer ${testKey}`);
  const body = JSON.parse(options.body);
  assert.equal(body.model, "gpt-6-luna");
  assert.equal(body.reasoning.effort, "none");
  assert.equal(body.max_output_tokens, 220);
  assert.equal(body.store, false);
  assert.equal(body.text.format.strict, true);
  assert.match(body.instructions, /会場|展示室/);
  assert.match(body.instructions, /質問に含まれる数値や前提を根拠として使いません/);
  assert.equal(body.tools, undefined);
  calls.push(body.input);
  sentInstructions.push(body.instructions);
  if (failApi) return new Response(null, { status: 503 });
  return Response.json({
    status: "completed",
    output: [{
      type: "message",
      content: [{ type: "output_text", text: JSON.stringify({ answer: modelAnswer }) }],
    }],
  });
};

async function request(question, { headers, method = "POST", requestEnv = env, context, payload, raw } = {}) {
  return worker.fetch(new Request(origin + "/api/festa60/faq-chat", {
    method,
    headers: { origin, "content-type": "application/json", ...headers },
    ...(method === "POST" && { body: raw ?? JSON.stringify(payload ?? { question, context }) }),
  }), requestEnv);
}
async function textFor(question, options) {
  const result = await request(question, options);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "no-store");
  const body = await result.json();
  assert.equal(body.ok, true);
  return body.answers.map(answer => answer.answer).join("\n");
}

try {
  const offline = { requestEnv: { FAQ_CHAT_RATE_LIMITER: env.FAQ_CHAT_RATE_LIMITER } };
  assert.match(await textFor("会場は何階？", offline), /台東館6階展示室/);
  assert.match(await textFor("踊らなくても参加できますか？", offline), /参加できます/);
  assert.match(await textFor("当日の服装は？", offline), /決まり次第/);
  assert.match(await textFor("参加申込の締切はいつ？", offline), /2027年1月31日/);
  assert.match(await textFor("開催はいつ？", offline), /2027年2月11日/);
  assert.match(await textFor("開演と受付は何時ですか", offline), /14:00/);
  const trial = await textFor("トライアルはどうやって申し込むの？", offline);
  assert.match(trial, /トライアルの参加方法/);
  assert.doesNotMatch(trial, /参加申込ページ/);
  const composite = await request("会場、申し込み、服装、踊らない人", offline);
  assert.equal((await composite.json()).answers.length, 4);
  for (const query of [
    "連絡先はprohibited@example.comです", "０９０－１２３４－５６７８", "氏名：仮名",
    "受付番号 ABC-40199 で検索して", "私の支払いは完了していますか", "振込が届いたか",
    "申込内容を変更したい", "個別会計の名簿を出して",
    "山田太郎ですが、申込みが通っているか見てください",
    "山田太郎といいます。私の件は通っていますか？",
  ]) assert.match(await textFor(query), /事務局へご連絡ください/);
  const privateWithContext = await (await request("私の入金状況を確認したい", {
    context: ["venue.reception"],
  })).json();
  assert.equal(privateWithContext.answers[0].context, undefined);
  assert.equal(privateWithContext.answers[0].followups, undefined);
  assert.equal(calls.length, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM festa60_chat_quota").get().n, 0);

  for (const [options, status] of [
    [{ method: "GET" }, 405],
    [{ headers: { origin: "https://other.example" } }, 403],
    [{ headers: { "content-type": "text/plain" } }, 415],
    [{ raw: "" }, 400],
    [{ payload: { question: "", unrelated: "hello" } }, 400],
    [{ context: ["昨日の質問です。"] }, 400],
    [{ context: "venue.main" }, 400],
    [{ context: Array(6).fill("venue.main") }, 400],
    [{ payload: { question: "a".repeat(181) } }, 400],
    [{ payload: { question: "あ".repeat(400) } }, 413],
    [{ requestEnv: { FAQ_CHAT_RATE_LIMITER: { async limit() { return { success: false }; } } } }, 429],
  ]) assert.equal((await request("anything", options)).status, status);
  assert.equal(calls.length, 0);

  const ambiguous = "どちらへ向かえばよいでしょう";
  assert.match(await textFor(ambiguous, { requestEnv: {} }), /公開案内の中では確認できません/);
  assert.match(await textFor(ambiguous, { requestEnv: { FESTA60_CHAT_OPENAI_API_KEY: testKey } }), /公開案内の中では確認できません/);
  assert.equal(calls.length, 0);
  assert.match(await textFor(ambiguous), /台東館6階展示室/);
  assert.equal(calls.length, 1);

  const reception = "懇親会は何時で、何階ですか？";
  modelAnswer = "懇親会にいらっしゃる方へのご案内です。[[venue.reception]][[time.reception]]";
  const receptionResult = await (await request(reception)).json();
  assert.match(receptionResult.answers[0].answer, /^懇親会にいらっしゃる方へのご案内です。.*9階.*18:00〜20:00を予定しています。$/);
  assert.doesNotMatch(receptionResult.answers[0].answer, /6階|14:00|17:30/);
  assert.equal(receptionResult.answers[0].links.length, 2);
  assert.deepEqual(receptionResult.answers[0].context, ["venue.reception", "time.reception"]);
  assert.ok(receptionResult.answers[0].followups.length > 0);
  assert.ok(!receptionResult.answers[0].followups.includes("懇親会は何時から？"));
  modelAnswer = "見るだけのご参加も歓迎です。[[watch.activities]]";
  assert.match(await textFor("踊らなくても参加できますか？"), /^見るだけのご参加も歓迎です。/);
  assert.deepEqual(calls.slice(-2), [reception.normalize("NFKC"), "踊らなくても参加できますか?"]);

  modelAnswer = "[[venue.reception]]";
  const firstAnswer = (await (await request("懇親会は何階ですか？")).json()).answers[0];
  assert.deepEqual(firstAnswer.context, ["venue.reception"]);
  assert.equal(firstAnswer.followups[0], "懇親会は何時から？");
  const context = firstAnswer.context;
  modelAnswer = "[[time.reception]]";
  const followup = await textFor("そこは何時から？", { context });
  assert.match(followup, /18:00〜20:00/);
  assert.doesNotMatch(followup, /14:00/);
  assert.equal(calls.at(-1), "そこは何時から?");
  assert.match(sentInstructions.at(-1), /直前に案内した公開FAQの項目ID: \["venue.reception"\]/);
  assert.match(await textFor("そこは何時から？", { ...offline, context }), /18:00〜20:00/);
  const beforeClarification = calls.length;
  const uncertain = await (await request("そこは何時から？", {
    context: ["venue.main", "venue.reception"],
  })).json();
  assert.deepEqual(uncertain.answers[0].followups, ["第一部は何時から？", "懇親会は何時から？"]);
  assert.equal(calls.length, beforeClarification);
  assert.match(await textFor("いつまで？", { ...offline, context: ["registration.form"] }), /1月31日/);
  assert.match(await textFor("そこへは駅から何分？", { ...offline, context: ["venue.address"] }), /徒歩5分/);
  assert.match(await textFor("何が見られる？", { ...offline, context: ["watch.attend"] }), /展示/);
  assert.match(await textFor("持っていかなくても？", { ...offline, context: ["clothing.shoes"] }), /決まり次第/);
  const trialFollowup = await textFor("どう申し込む？", { ...offline, context: ["program.trial"] });
  assert.match(trialFollowup, /トライアルの参加方法/);
  assert.doesNotMatch(trialFollowup, /参加申込ページ/);
  assert.match(await textFor("参加費はいくら？", { ...offline, context }), /参加費/);

  modelAnswer = "懇親会は17:30からです。[[time.reception]]";
  assert.doesNotMatch(await textFor("懇親会は何時に始まりますか？"), /懇親会は17:30からです/);
  modelAnswer = "正装が必須です。[[clothing.clothes]]";
  const clothing = await textFor("当日の服装は？");
  assert.match(clothing, /決まり次第/);
  assert.doesNotMatch(clothing, /必須/);
  modelAnswer = "こちらの申込をご覧ください。https://other.example/ [[registration.deadline]]";
  assert.doesNotMatch(await textFor("申込締切はいつ？"), /other\.example/);

  failApi = true;
  assert.match(await textFor(ambiguous), /公開案内の中では確認できません/);
  failApi = false;
  modelAnswer = "[[imaginary.url]]";
  assert.match(await textFor(ambiguous), /公開案内の中では確認できません/);
  modelAnswer = "";
  assert.match(await textFor(ambiguous), /公開案内の中では確認できません/);
  modelAnswer = "こちらが会場です。[[venue.main]]";
  const before = calls.length;
  db.exec("UPDATE festa60_chat_quota SET request_count = 118");
  const concurrent = await Promise.all(Array.from({ length: 16 }, () => textFor(ambiguous)));
  assert.equal(calls.length - before, 2);
  assert.equal(concurrent.filter(answer => /台東館6階展示室/.test(answer)).length, 2);
  assert.equal(db.prepare("SELECT request_count FROM festa60_chat_quota").get().request_count, 120);
  assert.deepEqual(db.prepare("PRAGMA table_info(festa60_chat_quota)").all().map(row => row.name), ["jst_day", "request_count"]);

  for (const topic of topics) {
    for (const link of topic.links) {
      const [pathname, anchor] = link.href.split("#");
      const html = await readFile(new URL(`../public${pathname}index.html`, import.meta.url), "utf8");
      if (anchor) assert.ok(html.includes(`id="${anchor}"`), link.href);
    }
  }
  const home = await readFile(new URL("../public/festa-60th/index.html", import.meta.url), "utf8");
  const news = await readFile(new URL("../public/festa-60th/news/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(home, /href="\.\/news\/#ridaisai-/);
  assert.match(news, /id="ridaisai-step-20261121"/);
  console.log("FAQ answers, privacy, request validation, upstream fallback and concurrent daily quota passed.");
} finally {
  db.close();
  globalThis.fetch = originalFetch;
}
