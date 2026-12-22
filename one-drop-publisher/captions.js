// يبني كابشن مخصص لكل منصة من الكابشن الأساسي. عدّل القوالب هون فقط.
module.exports = function build(item, cfg) {
  const wa = `${cfg.courseLine} ${cfg.whatsapp}`;
  const kw = item.keyword;
  const base = item.caption.trim();
  const ig = item.code ? `OMER${item.code}` : cfg.codes.instagram;
  const fb = item.code ? `FBOMER${item.code}` : cfg.codes.facebook;
  const out = {
    // انستغرام: كلمة مفتاحية للـ DM + كود IG
    instagram: `${base}\n\n${kw ? `علّق «${kw}» وبيوصلك الملف عالخاص\n` : ''}${cfg.codes.instagram}\n${cfg.hashtag}`,
    // فيسبوك: نفس الفكرة بكود FB
    facebook: `${base}\n\n${kw ? `علّق «${kw}» وبيوصلك الملف عالخاص\n` : ''}${cfg.codes.facebook}\n${cfg.hashtag}`,
    // يوتيوب: بدون ذكر انستغرام ولا كودات، واتساب + #Shorts
    youtube: `${base}\n\n${wa}\n#Shorts ${cfg.hashtag}`,
    // تيك توك: العنوان + سطر الكورس + الهاشتاغ
    tiktok: `${item.title}\n\n${wa} ${cfg.hashtag}`,
  };
  const ov = item.overrides || {};
  for (const k of Object.keys(ov)) out[k] = ov[k];
  return out;
};
