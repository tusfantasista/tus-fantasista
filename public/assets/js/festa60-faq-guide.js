const faqPath = "/festa-60th/faq/";
const mainPath = "/festa-60th/";
const contact = {
  label: "FESTA事務局へメール",
  href: "mailto:tus.festa.office@gmail.com?subject=FESTA60%20Inquiry",
};
const faq = { label: "よくある質問", href: faqPath };

export const questionLimit = 180;
export const contextLimit = 5;

export const topics = [
  {
    id: "venue",
    title: "会場・アクセス",
    keywords: /会場|交通|アクセス|浅草|台東館|花川戸|(?:最寄|駐車)|何階|場所|行き方|どこで開催|電車/,
    facts: {
      main: "第一部は東京都立産業貿易センター 台東館6階展示室です。",
      reception: "第二部の懇親会は、同じ建物内の台東区民会館9階 特別会議室（特・大）です。",
      address: "住所は東京都台東区花川戸2-6-5です。",
      train: "浅草駅から東京メトロ銀座線・東武スカイツリーラインは徒歩5分、都営浅草線は8分、つくばエクスプレスは9分です。",
      parking: "会場に一般駐車場はありません。",
    },
    links: [{ label: "公式案内「会場・アクセス」", href: mainPath + "#overview" }],
  },
  {
    id: "time",
    title: "開催日・開催時間",
    keywords: /開催日|日程|いつ開催|開催(?:は|日は)?いつ|何月何日|何時(?:から|に|まで)|開始時間|終了時間|終わ(?:る|り)|開演|祝日|開場/,
    facts: {
      date: "開催日は2027年2月11日（木・祝）です。",
      main: "第一部は14:00〜17:30を予定しています。",
      reception: "懇親会の開催時間は18:00〜20:00を予定しています。",
    },
    links: [{ label: "公式プログラム", href: mainPath + "program/" }],
  },
  {
    id: "registration",
    title: "参加申込・締切",
    keywords: /締切|締め切り?|申込[みむ]?方|申し込[みむめ]|申込|申し込み|登録|エントリー|受付期限/,
    facts: {
      form: "参加は公式の参加申込ページからお申し込みください。",
      deadline: "申込締切は2027年1月31日（日）で、締切後の新規申込はできません。",
    },
    links: [
      { label: "参加申込ページ", href: "/festa60-register/" },
      { label: "FAQ「参加・申込」", href: faqPath + "#entry" },
    ],
  },
  {
    id: "eligibility",
    title: "参加対象・家族・同伴者",
    keywords: /対象|参加資格|誰が|[同家]伴|家族|友人|こども|子供|子ども|連れ|部員以外/,
    facts: {
      who: "理科大舞踏研究部のOBOG・現役生、舞踏研究部やFANTASISTA会に関わりのある方が対象です。",
      guests: "家族や同伴者と参加できます。",
      alumni: "ご自身も舞踏研究部OBOGの方は、同伴者欄に入れずお一人ずつお申し込みください。",
    },
    links: [{ label: "FAQ「参加・申込」", href: faqPath + "#entry" }],
  },
  {
    id: "clothing",
    title: "服装・靴・受付時刻",
    keywords: /服装|ドレスコード|スーツ|衣装|服(?:は|で|装)|靴|シューズ|ヒール|受付(?:時間|時刻|は何時|開始)/,
    facts: {
      clothes: "当日の服装は、決まり次第、公式サイトと申込者向け案内でお知らせします。",
      shoes: "ダンスシューズの扱いは、決まり次第、公式サイトと申込者向け案内でお知らせします。",
      doors: "受付時刻は、決まり次第、公式サイトと申込者向け案内でお知らせします。",
    },
    links: [{ label: "FAQ「当日の過ごし方」", href: faqPath + "#day" }],
  },
  {
    id: "watch",
    title: "踊らない・見学だけでも参加",
    keywords: /踊ら|踊れ|踊っていない|ダンスしない|観るだけ|見るだけ|見学|鑑賞|観覧|久しぶり|ブランク/,
    facts: {
      attend: "今は踊っていない方や、当日踊らない方も参加できます。",
      activities: "記念プログラム、デモンストレーション、写真・資料展示、歓談などをお楽しみいただけます。",
    },
    links: [{ label: "FAQ「当日の過ごし方」", href: faqPath + "#day" }],
  },
  {
    id: "program",
    title: "当日の演目・プログラム",
    keywords: /トライアル|演目|デモ|ダンスタイム|プログラム|タイムテーブル|記念映像|展示|順番/,
    facts: {
      events: "プロデモ、四年生デモ、ダンスタイム、トライアル、記念展示などを予定しています。",
      order: "実施順や詳しい進行は、決まり次第、公式サイトでご案内します。",
      trial: "トライアルの参加方法は、決まり次第、公式サイトでご案内します。",
    },
    links: [{ label: "公式プログラム", href: mainPath + "program/" }],
  },
  {
    id: "fees",
    title: "参加費・支払方法",
    keywords: /料金|費用|参加費|いくら|支払[い方法]?|決済|クレジット|カード|振込(?:方法|できます|は可能)|銀行振込|寄付プラン|早割|割引/,
    facts: {
      cost: "参加費は卒部年度、参加プラン、懇親会への参加有無、申込時期などによって異なります。",
      methods: "支払方法はカード等のオンライン決済と銀行振込です。",
      detail: "料金と手続きは公式案内をご確認ください。",
    },
    links: [
      { label: "公式案内「参加費・寄付」", href: mainPath + "support/" },
      { label: "FAQ「参加費・支払い」", href: faqPath + "#payment" },
    ],
  },
];

export const publicFacts = new Map(topics.flatMap(({ id, title, facts, links }) =>
  Object.entries(facts).map(([name, statement]) => [`${id}.${name}`, { title, statement, links }])
));

const nextQuestions = {
  "time.main": "第一部は何時から？",
  "time.reception": "懇親会は何時から？",
  "venue.main": "第一部の会場は何階？",
  "venue.reception": "懇親会の会場は何階？",
  "venue.train": "浅草駅から徒歩何分？",
  "venue.parking": "会場に駐車場はある？",
  "clothing.doors": "受付は何時から？",
  "clothing.clothes": "当日の服装は？",
  "clothing.shoes": "ダンスシューズは必要？",
  "registration.form": "FESTAはどう申し込む？",
  "registration.deadline": "申込の締切はいつ？",
  "eligibility.guests": "家族も一緒に参加できる？",
  "watch.attend": "踊らなくても参加できる？",
  "watch.activities": "踊らなくても何が楽しめる？",
  "program.events": "どんな演目がある？",
  "program.trial": "トライアルの参加方法は？",
  "fees.cost": "参加費はどこで確認できる？",
  "fees.methods": "支払い方法は？",
};

const suggestionsByTopic = {
  venue: ["time.main", "time.reception", "venue.train", "venue.parking", "clothing.doors"],
  time: ["venue.main", "venue.reception", "clothing.doors", "program.events"],
  registration: ["registration.deadline", "registration.form", "eligibility.guests", "fees.cost"],
  eligibility: ["registration.form", "fees.cost", "watch.attend"],
  clothing: ["clothing.doors", "clothing.shoes", "clothing.clothes", "watch.attend"],
  watch: ["watch.activities", "program.events", "registration.form"],
  program: ["program.trial", "watch.attend", "time.main"],
  fees: ["fees.cost", "fees.methods", "registration.deadline"],
};

export function followupsFor(context) {
  const [topic, subject] = (context[0] ?? "").split(".");
  const related = suggestionsByTopic[topic] ?? [];
  const first = topic === "venue" && subject === "reception" ? ["time.reception"] : [];
  const defaults = ["venue.train", "registration.deadline", "watch.attend"];
  return [...new Set([...first, ...related, ...defaults])]
    .filter(id => !context.includes(id))
    .slice(0, 3).map(id => nextQuestions[id]);
}

function answerFacts(references) {
  const facts = references.map(id => publicFacts.get(id));
  return {
    title: facts[0].title,
    answer: facts.map(fact => fact.statement).join(""),
    links: [...new Map(facts.flatMap(fact => fact.links).map(link => [link.href, link])).values()],
    context: references,
    followups: followupsFor(references),
  };
}

const privateDetails = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){7,}|受付番号\s*[:：]?\s*[a-z0-9-]{3,}|(?:氏名|名前|電話番号|メールアドレス)\s*[:：]|入金(?:状況|確認|済み|できた)|(?:私|自分|わたし)の.{0,12}(?:申込|申し込|支払|入金|振込|決済)|(?:入金|振込|支払|決済).{0,10}(?:照会|届い|反映し|済ん|完了したか)|返金(?:状況|された)|支払(?:い|った|済み).{0,12}(?:確認|届)|(?:申込|申し込).{0,16}(?:番号|済|変更|キャンセル|取り消|完了したか|通って|受理|できている|できています|届い)|(?:名簿|個別会計|現住所|口座番号|といいます|と申します|私の件)/i;

export const unknownAnswer = [{
  answer: "公開案内の中では確認できませんでした。言い換えて質問するか、公式FAQやFESTA事務局をご利用ください。",
  links: [faq, contact],
}];

export const privateAnswer = [{
  answer: "個別の申込や入金の確認・変更は、FESTA事務局へご連絡ください。この画面には受付番号、氏名、連絡先などを入力しないでください。",
  links: [contact],
}];

export function normalizeQuestion(value) {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export function needsPrivateContact(question) {
  return privateDetails.test(question);
}

export function selectPublicAnswers(ids) {
  return ids.slice(0, 4).map(id => topics.find(topic => topic.id === id)).filter(Boolean)
    .map(({ id, facts }) => answerFacts(Object.keys(facts).map(name => `${id}.${name}`)));
}

export function findPublicTopics(question) {
  const matches = topics.filter(topic => topic.keywords.test(question)).map(topic => topic.id);
  const trialOnly = /トライアル/.test(question) && !/FESTA全体|イベント全体|全体の申込/i.test(question);
  const receptionOnly = /受付/.test(question) && !/開演|開始|終了|懇親会|第[一二12]部/.test(question);
  return matches.filter(id =>
    !(id === "registration" && trialOnly) &&
    !(id === "time" && receptionOnly && matches.includes("clothing"))
  );
}

export function publicFaq(question, context = []) {
  if (needsPrivateContact(question)) return privateAnswer;

  const main = /第一部|第1部/.test(question);
  const reception = /懇親会|第二部|第2部/.test(question);
  if (main !== reception) {
    const subject = main ? "main" : "reception";
    const where = /何階|会場|どこ|場所/.test(question);
    const when = /何時|時間|開始|終[わ了]/.test(question);
    const facts = [...(where ? [`venue.${subject}`] : []), ...(when ? [`time.${subject}`] : [])];
    if (facts.length) return [answerFacts(facts)];
  }

  const short = question.replace(/^(?:じゃあ|では|それなら)[、,\s]*/, "")
    .replace(/[?？。]+$/, "").replace(/(?:ですか|でしょうか)$/, "");
  const sections = ["main", "reception"].filter(subject =>
    context.includes(`venue.${subject}`) || context.includes(`time.${subject}`));
  if (/^(?:(?:そこ|そちら|それ)は)?何時(?:から|まで)?$/.test(short)) {
    if (sections.length === 1) return [answerFacts([`time.${sections[0]}`])];
    if (sections.length === 2) {
      return [{
        answer: "第一部と懇親会のどちらの時間を知りたいですか？",
        links: [],
        context,
        followups: [nextQuestions["time.main"], nextQuestions["time.reception"]],
        clarification: true,
      }];
    }
  }
  if (context.some(id => id.startsWith("registration.")) && /^(?:(?:申込は|それは))?いつまで$/.test(short)) {
    return [answerFacts(["registration.deadline"])];
  }
  if (context.some(id => id.startsWith("venue.")) && /^(?:そこへは|駅から|そこへは駅から)何分$/.test(short)) {
    return [answerFacts(["venue.train"])];
  }
  if (context.includes("watch.attend") && /^(?:何が(?:見られる|楽しめる)|どんな(?:もの|こと)が見られる)$/.test(short)) {
    return [answerFacts(["watch.activities"])];
  }
  if (context.includes("clothing.shoes") && /^(?:持っていかなくても|靴は必要)(?:いい|必要ない)?$/.test(short)) {
    return [answerFacts(["clothing.shoes"])];
  }
  if (context.includes("program.trial") && /^(?:どう|どうやって)申し込(?:む|めばいい)$/.test(short)) {
    return [answerFacts(["program.trial"])];
  }

  if (/トライアル/.test(question) && /申込|申し込|参加方法/.test(question) && !/FESTA全体|イベント全体|全体の申込/i.test(question)) {
    return [answerFacts(["program.trial"])];
  }
  if (/ダンスシューズ|靴は/.test(question) && !/服装|受付/.test(question)) {
    return [answerFacts(["clothing.shoes"])];
  }
  const answers = selectPublicAnswers(findPublicTopics(question));
  return answers.length ? answers : unknownAnswer;
}
