// يبني كابشن مخصص لكل منصة من الكابشن الأساسي. عدّل القوالب هون فقط.
// ملاحظة: هاد قالب احتياطي. الكابشنات الأساسية بيكتبها كلاود بصياغة مختلفة لكل منصة وبتنحط بـ overrides.
module.exports = function build(item, cfg) {
  const tags = `${cfg.hashtag} ${cfg.hashtagEn}`; // دايماً عربي + إنجليزي
  const wa = `${cfg.courseLine} ${cfg.whatsapp}`;
  const kw = item.keyword;
  const base = (item.caption || '').trim();
  const ig = item.code ? `OMER${item.code}` : cfg.codes.instagram;
  const fb = item.code ? `FBOMER${item.code}` : cfg.codes.facebook;
  const out = {
    // انستغرام: كلمة مفتاحية للـ DM + كود IG
    instagram: `${base}\n\n${kw ? `علّق «${kw}» وبيوصلك الملف عالخاص\n` : ''}${ig}\n${tags}`,
    // فيسبوك: نفس الفكرة بكود FB
    facebook: `${base}\n\n${kw ? `علّق «${kw}» وبيوصلك الملف عالخاص\n` : ''}${fb}\n${tags}`,
    // يوتيوب: بدون ذكر انستغرام ولا كودات، واتساب + #Shorts
    youtube: `${base}\n\n${wa}\n#Shorts ${tags}`,
    // تيك توك: العنوان + سطر الكورس + الهاشتاغ
    tiktok: `${item.title}\n\n${wa} ${tags}`,
  };
  const ov = item.overrides || {};
  for (const k of Object.keys(ov)) out[k] = ov[k];
  return out;
};
