// Only the calculator may provide prices for speech or display.
export function guardVoiceReply(text) {
  const normalized = String(text || "").normalize("NFKC");
  if (/(?:円|えん|エン|万|千|(?:いち|に|さん|よん|ご|ろく|なな|はち|きゅう|じゅう)まん|[〇零一二三四五六七八九]{4,}|(?<!\d)\d[\d,]{3,}(?!\d|年|月|日|時|分))/u.test(normalized)) {
    return "料金は、確認した条件に基づく計算結果をご確認ください。";
  }
  return String(text || "");
}
