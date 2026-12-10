# شاشة العرض الحي · Live Stage

[العربية](#العربية) · [English](#english)

**التنصيب ككلود بلقن / Install as a Claude Code plugin:**

```
/plugin marketplace add majedphotos/majed-plugins
/plugin install majed-live-stage@majed-plugins
```

بعدها قول لكلود "أبي عرض عن ..." / Then ask Claude for "a live presentation about ...".

<p align="center"><img src="assets/cam-anatomy.jpg" width="640" alt="شاشة العرض الحي: الكاميرا تتبع إيدك"></p>

---

<div dir="rtl">

## العربية

شاشة عرض تمشي بصوتك. تتكلم عادي، والصفحة تكتب كلامك وتطلّع الرسمة الجاهزة لما تقول عبارة المشهد. ولو طلبت شي مو موجود ("طلّع لهم ثلاث بطاقات"، "ارسم سهم من هنا لهناك")، كلود هايكو يرسمه وأنت تتكلم.

### أسهل طريقة: أمر واحد
افتح كلود كود والصق هذا، وهو يركّب كل شي:

```
ركّب لي بلقن شاشة العرض الحي majed-live-stage من github.com/majedphotos/majed-plugins، وجهّز ملفاته كلها بمجلد live-stage عندي، وأي شي ناقص نزّله بنفسك. بعدها شغّله وافتحه لي بكروم، واسألني عن موضوع عرضي، وسوّ لي العرض كامل، وعلّمني شنو أقول عشان يمشي.
```

### شنو تسوي
- **مشاهد جاهزة بالصوت:** كل مشهد في `deck.json` له عبارات، تقولها فيطلع.
- **رسم مرتجل:** عدادات، قوائم، بطاقات، مقارنات، خط زمني، كلمة، ورسم حر (`sketch`)، عن طريق كلود هايكو باشتراكك في Claude Code.
- **تصويت الجمهور بالباركود:** يصوّرون الباركود ويصوّتون من جوالاتهم. يقدرون يختارون أكثر من خيار، والخيارات تترتب لايف قدامهم (الأعلى فوق برقم 1)، ويطلع كم شخص شارك. والتصويت ينفتح بعد ثانيتين عشان الناس تقرا السؤال أول.
- **الرجوع بالصوت:** "خلونا نرجع لـ..." يرجعك لمشهد سابق.
- **تسخين:** أول جلسة مع هايكو تنفتح لما يتحمّل العرض، عشان أول رسمة ما تتأخر.
- **ريموت احتياطي:** الأسهم أو الكليكر. وطقتين على المايك نفسه (مثلاً مايك وايرلس على صدرك) تمسح الشاشة، والصفحة تفرّق بين الطقة وكلامك.

### 🆕 شبك الكاميرا: إيدك هي الريموت
شغّل الكاميرا من زر «تشغيل الكاميرا» أو حرف `K`، والصفحة تتبع إيدك وجسمك. التتبع كله على جهازك، وصورتك ما تطلع منه.

| تسوي | يصير |
|---|---|
| ✊ قبضة مرفوعة | ينتقل للمشهد اللي بعده |
| 👍 إبهام فوق | احتفال على الشاشة |
| ✌️ 1 أو 2 أو 3 أصابع | تنكشف نقاط القائمة |
| 🤏 قرصة | تمسك البطاقة وتحرّكها، وبإيدينك الثنتين تكبّرها |
| تنط | الشخصيات اللي تحت تنط معاك |
| تقول «ارقصوا» أو «صفقوا» أو «ناموا» | الشخصيات تسمع كلامك |

<table>
<tr><td width="50%"><img src="assets/cam-anatomy.jpg" alt="وضع التشريح"><br><b>التشريح:</b> حط إيدك داخل الدائرة، ويطلع رسم توضيحي للعظام والأوتار (حرف X)</td>
<td width="50%"><img src="assets/cam-mirror.jpg" alt="المرآة"><br><b>المرآة:</b> شخصية تقلّد حركتك لايف</td></tr>
<tr><td><img src="assets/cam-crowd.jpg" alt="تصويت القاعة"><br><b>تصويت بالتلويح:</b> يمين القاعة ضد يسارها</td>
<td><img src="assets/cam-rule.jpg" alt="الجزيئات"><br><b>الجزيئات:</b> كفك المفتوح يبعثرها، وقبضتك تجمعها كلمة</td></tr>
<tr><td><img src="assets/cam-uses.jpg" alt="الأصابع تكشف النقاط"><br><b>الأصابع:</b> ترفع 3، وتنكشف 3 نقاط</td>
<td><img src="assets/cam-tools.jpg" alt="الشخصيات ترقص"><br><b>الشخصيات:</b> تقول «ارقصوا» ويرقصون</td></tr>
</table>

- **تطلع ورا الرسومات:** زر «خلفية الكاميرا» أو حرف `V`.
- **عندك أكثر من كاميرا؟** تطلع لك قائمة تختار منها.
- **صور الكاميرا فوق** بحركات محاكاة، مو شخص حقيقي.

### 👩‍🏫 أفكار للمعلمين
انسخ الجملة، عبّي الفراغ، وقولها لكلود:

| الفكرة | قول لكلود |
|---|---|
| **علوم: إيدك من داخل.** الطالب يحط إيده بالدائرة ويشوف العظام (مثال جاهز: [`teacher-hand.json`](decks/teacher-hand.json)) | «سوّ لي عرض حي لدرس العلوم عن ___، وحط مشهد تشريح وسؤال تصويت» |
| **رياضيات: عدّ بالأصابع.** ترفع أصابعك وتنكشف خطوات الحل وحدة وحدة | «سوّ لي عرض حي عن ___، وخل خطوات الحل قائمة تنكشف بأصابعي» |
| **عربي: الكلمة الضايعة.** الطالب يسكّر قبضته والجزيئات تتجمّع وتصير الجواب | «سوّ لي درس مفردات، وكل جواب مشهد جزيئات» |
| **تاريخ: خط زمني.** تحكي القصة، والأحداث تطلع مع كلامك | «سوّ لي عرض حي عن ___ بخط زمني، وتأكد من التواريخ من مصدر» |
| **مراجعة قبل الاختبار.** فريق يمين ضد فريق يسار، والفايز اللي يلوّح أكثر | «سوّ لي مسابقة مراجعة من 5 أسئلة عن ___، وبالآخر تصويت بالتلويح» |
| **رياضة وصغار: قلّدني.** الشخصية تقلّد حركة الطالب، والشخصيات تنط معاه | «سوّ لي نشاط حركة 5 دقايق لطلاب ___، فيه مرآة» |
| **عندك بوربوينت قديم؟** يتحوّل لعرض يمشي بصوتك | «حوّل ملف البوربوينت هذا لعرض حي، رسمة وحدة بكل مشهد» |

**نصيحة:** إذا جوالات الطلاب ممنوعة، استخدم تصويت التلويح بدال الباركود، ما يحتاج جوال.

### أمثلة بالصوت

كل صورة تحت طلعت من جملة وحدة قالها المتحدث. الجمل من عرض «الذكاء الاصطناعي لصناع المحتوى» الموجود في [`decks/ai-for-creators.json`](decks/ai-for-creators.json)، والكلمات العريضة هي عبارة المشهد.

| تقول | يطلع على الشاشة |
|---|---|
| «هلا والله، اليوم بنتكلم عن الذكاء الاصطناعي **لصناع المحتوى**» | <img src="assets/01-title.jpg" width="380" alt="عنوان العرض"> |
| «تدرون إن **ستة وثمانين** بالمية من صناع المحتوى يستخدمونه؟» | <img src="assets/02-counter.jpg" width="380" alt="عداد 86%"> |
| «طيب **شنو استفادوا** منه؟» | <img src="assets/03-cards.jpg" width="380" alt="ثلاث بطاقات بأرقام التقرير"> |
| «خلونا نشوف **رحلة المحتوى** من الفكرة للنشر» | <img src="assets/04-sketch.jpg" width="380" alt="مخطط يرسم نفسه"> |
| «في **ثلاث استخدامات**» ثم «أولاً…» و«ثانياً…» | <img src="assets/05-list.jpg" width="380" alt="قائمة تنكشف بند بند"> |
| «الحين **بحط لكم سؤال** وأبي تفاعلكم» | <img src="assets/06-poll.jpg" width="380" alt="تصويت بالباركود"> |
| «ارسم لي هرم فيه ثلاث طبقات: الفكرة فوق، والسكربت بالنص، والتصوير تحت» | <img src="assets/07-haiku-sketch.jpg" width="380" alt="هرم رسمه هايكو"> |

- **آخر صورة مو مجهزة في العرض:** هايكو رسمها من الجملة نفسها خلال ثواني. نفس الشي لو قلت «طلّع لهم أربع بطاقات عن…» أو «قارن بين…».
- **أرقام التصويت في الصورة** أصوات تجريبية، والعنوان تحت الباركود مثال. وقت العرض يطلع عنوان جهازك.
- **أرقام العداد والبطاقات** من [تقرير أدوبي للمبدعين (أكتوبر 2025)](https://news.adobe.com/news/2025/10/adobe-max-2025-creators-survey).

### التشغيل في 3 خطوات
1. سجّل دخول Claude Code مرة وحدة: شغّل `claude` في الترمنال واكتب `/login`.
2. داخل هالمجلد شغّل:
   ```bash
   python3 server.py
   ```
   (منفذ ثاني: `python3 server.py 8010`)
3. افتح **كروم** على `http://localhost:8000`، اضغط "ابدأ الاستماع" واسمح للمايك.

لا تفتح الملف بدبل كليك. المايك والتصويت يحتاجون السيرفر.

### العروض وعبارات التشغيل
- الصفحة تقرا `deck.json` اللي جنبها. فيه نسخة من عرض مثال، وفي `decks/` أمثلة ثانية، منها `teacher-hand.json` للمعلمين. انسخ اللي تبيه فوق `deck.json` وحدّث الصفحة.
- كل مشهد فيه `say` (العبارات اللي تفتحه)، و`show` (الرسمة)، و`talk` (نقاط كلامك، ما تطلع للجمهور).
- الصفحة تسمع بس عبارات المشاهد الثلاثة الجاية. القفز فوق مشهد يحتاج عبارة من كلمتين أو أكثر.
- `speaker` و`dialect` اختيارية: اسمك ولهجتك عشان هايكو يعرف منو يتكلم. بدونها يقول "المتحدث" بلهجة كويتية.
- الشكل الكامل في [`skill/live-stage-deck/references/deck-format.md`](skill/live-stage-deck/references/deck-format.md).
- افحص أي عرض قبل ما تقدمه. المدقق يشغّل كود المطابقة من الصفحة نفسها:
  ```bash
  node skill/live-stage-deck/scripts/validate_deck.mjs deck.json
  ```

### سكل Claude Code (اختياري)
`skill/live-stage-deck/` سكل يبني لك `deck.json` من موضوع أو ملاحظات أو بوربوينت، ويفحصه ويطلّع ورقة متحدث. انسخه لـ `~/.claude/skills/live-stage-deck/`، وقول لكلود مكان هالمجلد أو حط `LIVE_STAGE_DIR`.

### التصويت
جوالات الجمهور **لازم تكون على نفس الواي فاي** اللي عليه اللابتوب. بعض شبكات القاعات تمنع الأجهزة توصل لبعض، فجرّب قبل العرض، ولو ما زبطت شغّل هوت سبوت. الفهم الذكي وفتح التصويت مسموحين بس من نفس الجهاز.

### حدود معروفة
- **الكاميرا:** تبي إضاءة زينة وإيدك واضحة. التشريح رسم توضيحي، مو تصوير طبي.
- التعرف على الكلام يشتغل على **كروم بس** (Web Speech API).
- دقة التعرف على **اللهجة الكويتية** ما هي مضمونة. جرّب بصوتك قبل العرض.
- الرسم المرتجل ياخذ تقريباً **1 إلى 2.5 ثانية** لكل رسمة. المشاهد الجاهزة فورية.
- يحتاج Claude Code مسجّل دخول (`claude` في الـ PATH)، ونت.
- بديل بدون Claude Code: تقدر تحط مفتاح Anthropic API في إعدادات "فهم ذكي". المفتاح ينحفظ في متصفحك بس (localStorage) ويروح مباشرة لـ api.anthropic.com، فاستخدمه على جهازك الشخصي بس.
- الباركود يحتاج نت أول مرة عشان تتحمّل مكتبته.

### شكر وأعمال قريبة
فكرة المادة المرجعية للعرض، والتسخين، والرجوع بالصوت، مستلهمة من [kunchenguid/autopreso](https://github.com/kunchenguid/autopreso) و[Dave861/Lantr](https://github.com/Dave861/Lantr).

**الكاميرا:** تتبع الإيد والجسم بـ[MediaPipe](https://github.com/google-ai-edge/mediapipe) من Google (رخصة Apache 2.0، نسختها في `assets/mp/LICENSE`).

</div>

---

## English

A whiteboard that follows your voice. You talk normally; the page transcribes you and fires a prepared scene when you say its trigger phrase. Ask for something that isn't prepared ("show three cards", "draw an arrow from here to there") and Claude Haiku draws it while you keep talking. Built for Arabic (Kuwaiti dialect) talks.

### What it does
- **Voice-triggered scenes** from `deck.json`: each scene has phrases; say one and it appears.
- **Improvised drawings**: counters, lists, cards, bar comparisons, timelines, keywords and a free-form `sketch`, generated by Claude Haiku through your Claude Code subscription.
- **Audience QR poll**: people scan and vote from their phones. Multiple choice is supported, options re-rank live (top answer moves to #1), and the screen shows how many people took part. Voting opens after a short countdown so people read the question first.
- **Voice back-navigation**: "let's go back to…" returns to an earlier scene.
- **Warmup**: the Haiku session starts when the deck loads, so the first drawing isn't slow.
- **Fallback remote**: arrow keys / clicker. Tap the microphone itself twice (e.g. a wireless lapel mic) to clear the board; the page tells taps apart from speech.

### 🆕 Camera control
Press **K** (or the camera button) and your hands drive the deck, tracked locally in the browser: raise a fist for the next scene, thumbs up for confetti, hold up 1–3 fingers to reveal list items, pinch to grab and move cards (two hands to scale). Scenes can also use `"cam"`: `mirror` (an avatar copies you), `anatomy` (an illustrative hand X-ray), `crowd` (left vs right waving vote), `particles` (a fist gathers them into a word), `ar` (you appear behind the drawings).

**For teachers:** see [`decks/teacher-hand.json`](decks/teacher-hand.json), a ready science lesson with a poll, the anatomy scene and a no-phones waving game.

### Examples

Each screenshot below came from a single spoken sentence, taken from the "AI for content creators" deck in [`decks/ai-for-creators.json`](decks/ai-for-creators.json). Bold words are the scene's trigger phrase.

| You say (Arabic, translated) | On screen |
|---|---|
| "Today we're talking about AI **for content creators**" | <img src="assets/01-title.jpg" width="380" alt="Title scene"> |
| "Did you know **eighty-six** percent of creators use it?" | <img src="assets/02-counter.jpg" width="380" alt="86% counter"> |
| "So **what did they gain** from it?" | <img src="assets/03-cards.jpg" width="380" alt="Three stat cards"> |
| "Let's look at **the content journey**, from idea to posting" | <img src="assets/04-sketch.jpg" width="380" alt="Self-drawing flow"> |
| "There are **three uses**", then "first…", "second…" | <img src="assets/05-list.jpg" width="380" alt="List revealing item by item"> |
| "**I'll put a question to you**, I want your input" | <img src="assets/06-poll.jpg" width="380" alt="QR poll"> |
| "Draw me a pyramid with three layers: idea on top, script in the middle, shooting at the bottom" | <img src="assets/07-haiku-sketch.jpg" width="380" alt="Pyramid drawn by Haiku"> |

- **The last one isn't in the deck.** Haiku drew it from the sentence within a few seconds.
- **The poll numbers are test votes**, and the address under the QR is an example. Live, it shows your laptop's address.
- **The counter and card figures** come from [Adobe's Creators' Toolkit Report (October 2025)](https://news.adobe.com/news/2025/10/adobe-max-2025-creators-survey).

### Quick start
1. Log in to Claude Code once: run `claude`, then `/login`.
2. In this folder:
   ```bash
   python3 server.py
   ```
   (other port: `python3 server.py 8010`)
3. Open **Chrome** at `http://localhost:8000`, press start listening, allow the microphone.

Don't open the HTML file directly; the mic and the poll need the server.

### Decks and trigger phrases
- The page loads the `deck.json` next to it (a copy of an example). `decks/` holds more examples, including `teacher-hand.json` for teachers. Copy one over `deck.json` and reload.
- Each scene has `say` (trigger phrases), `show` (the visual) and `talk` (your speaking notes; never shown).
- Only the next three scenes are listened for. Skipping ahead needs a phrase of two or more words, so a stray "thank you" doesn't end the talk.
- Optional `speaker` and `dialect` tell Haiku who is talking; without them it says "the speaker" in Kuwaiti dialect.
- Full format: [`skill/live-stage-deck/references/deck-format.md`](skill/live-stage-deck/references/deck-format.md) (Arabic).
- Validate a deck before presenting. The validator runs the page's own matching code:
  ```bash
  node skill/live-stage-deck/scripts/validate_deck.mjs deck.json
  ```

### Claude Code skill (optional)
`skill/live-stage-deck/` builds a `deck.json` from a topic, notes or a PowerPoint, validates it and prints a speaker cheat sheet. Copy it to `~/.claude/skills/live-stage-deck/` and tell Claude where this folder is, or set `LIVE_STAGE_DIR`.

### The QR poll
Audience phones **must be on the same Wi-Fi** as the laptop. Some venue networks isolate devices; test beforehand, or use a phone hotspot. The AI endpoint and opening/closing polls only accept requests from the laptop itself.

### Known limits
- Speech recognition is **Chrome-only** (Web Speech API).
- **Kuwaiti dialect** recognition accuracy varies; rehearse with your own voice.
- Improvised drawings take roughly **1–2.5 s** each; prepared scenes are instant.
- Requires a logged-in Claude Code CLI (`claude` on PATH) and internet.
- Alternative without Claude Code: paste an Anthropic API key in the AI settings. It is stored only in your browser (localStorage) and sent directly to api.anthropic.com, so only do this on your own machine.
- The QR library loads from cdnjs on first use.

### Credits and related work
The deck reference material, warmup and voice back-navigation ideas were inspired by [kunchenguid/autopreso](https://github.com/kunchenguid/autopreso) and [Dave861/Lantr](https://github.com/Dave861/Lantr).

Third-party: [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0, see `assets/mp/LICENSE`); [qrcodejs](https://github.com/davidshimjs/qrcodejs) 1.0.0 (MIT), loaded from cdnjs.

## License
See [LICENSE](LICENSE).
