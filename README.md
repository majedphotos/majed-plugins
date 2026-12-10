# بلقنات ماجد الزعابي

مكان واحد لكل البلقنات. تضيفه مرة وحدة، وأي تحديث يوصلك لحاله.

| البلقن | شنو فيه |
|---|---|
| [`content-engine-v5`](content-engine) | مصنع المحتوى: هويتك، لوحة أخبار، كاروسيل بغلاف مصمم من الخبر، تعريب بوستات انستقرام، نشر بأمر واحد عبر بلوتاتو، ووكلاء: استوديو إعلان المنتجات ومدير الجودة. (مو المنصة الكاملة — هذي أدوات الكاروسيل والنشر بس.) |
| `majed-video` | 6 سكلات فيديو: ريل من فيديو كلام، موشن 3D، بودكاست، مونتاج على الإيقاع، أغلفة وثمبنيل، ودافنشي ريزولف. المصدر: [majedphotos/video-ad-editor](https://github.com/majedphotos/video-ad-editor). |
| [`majed-script`](script) | سكلين: السكربت الإيقاعي للريلز (هوك، ورتم، ووضع «يابنق») بلهجتك، وستوري بورد يحوّل أي سكربت للقطات برسمة سكتش لكل لقطة. |
| [`majed-trips`](trips) | مرتب الرحلات: يرتب صور رحلتك من تطبيق الصور بالماك حسب المدينة والفعالية، بشاشة متحركة وألبومات تطلع بالآيفون. |
| [`majed-live-stage`](live-stage) | السبورة اللايف (وايت بورد): عرض يمشي بصوتك وحركة إيدك بالكاميرا، وهايكو يرسم وأنت تتكلم، وتصويت الجمهور بالباركود أو بالتلويح، وأفكار جاهزة للمعلمين. |
| [`majed-xray-mirror`](xray) | مراية الأشعة: ارفع إيدك جدام الكاميرا وشوف العظام والعضلات والأوتار والأوعية، وتبدّل بينها بصوتك. |

## التثبيت

<p align="center"><img src="assets/add-marketplace.gif" width="300" alt="شلون تضيف الماركت بليس"></p>

**من claude.ai أو تطبيق الديسكتوب** (يوصل الويب والديسكتوب والجوال):
1. Customize ← Plugins ← Add ← Add marketplace
2. انسخ هذا والصقه (اضغط زر النسخ على يمين المربع):

<div dir="ltr">

```
majedphotos/majed-plugins
```

</div>

3. فعّل **Sync automatically**، وأضف البلقن اللي تبيه.

**من الطرفية (Claude Code):**
```bash
claude plugin marketplace add majedphotos/majed-plugins
claude plugin install content-engine-v5@majed-plugins
claude plugin install majed-video@majed-plugins
claude plugin install majed-live-stage@majed-plugins
claude plugin install majed-xray-mirror@majed-plugins
claude plugin install majed-script@majed-plugins
claude plugin install majed-trips@majed-plugins
```

## ملاحظات
- المهارات والأوامر تظهر بكل التطبيقات. الوكلاء (agents) تشتغل بـCowork وClaude Code بس.
- شاشة العرض الحي تحتاج لابتوب فيه كروم وبايثون، وكلود كود مسجّل دخول عشان هايكو.
- رسم الفيديو (ffmpeg، كروم، دافنشي) يحتاج جهاز. على الجوال يقرا التعليمات ويستخدم بدائل السحابة حسب سكل الفيديو.
- التحديث: كل نسخة جديدة لازم يرتفع رقمها بـ`plugin.json` (وإلا ما يوصل أحد التحديث).
