# دليل المرحلة 1 — تجربة العقد في Remix

الملف: `contracts/Voting.sol`
الموقع: https://remix.ethereum.org

> 📸 خذ لقطة شاشة عند كل علامة 📸، ستحتاجها في التقرير.

---

## 1. فتح الملف

1. افتح Remix.
2. في **File Explorer** (أيقونة الملفات يسارًا) اضغط على **+** (Create new file) وسمّه `Voting.sol`.
3. الصق محتوى `contracts/Voting.sol`.

## 2. الترجمة (Compile)

1. أيقونة **Solidity Compiler** (الثانية يسارًا).
2. اختر إصدارًا `0.8.20` أو أحدث.
3. اضغط **Compile Voting.sol** ← تظهر علامة ✅ خضراء. 📸

## 3. النشر (Deploy)

1. أيقونة **Deploy & Run Transactions**.
2. **Environment**: `Remix VM (Cancun)` أو أحدث.
3. **Account**: اترك الحساب الأول، هذا هو **الرئيس (chairperson)**.
4. بجانب زر **Deploy** اكتب مدة التصويت بالثواني: `300` (5 دقائق).
5. اضغط **Deploy** ← يظهر العقد تحت **Deployed Contracts**. 📸

> ⏱️ لديك 5 دقائق لإكمال الخطوات 4 → 6. إن انتهى الوقت، أعد النشر (Deploy) من جديد.

## 4. الرئيس يُعِدّ الانتخابات

ما زلت على **الحساب 1** (الرئيس):

| الزر | القيمة |
|---|---|
| `addOption` | `"Ahmed"` |
| `addOption` | `"Sara"` |
| `addOption` | `"Yacine"` |
| `registerVoter` | عنوان **الحساب 2** |
| `registerVoter` | عنوان **الحساب 3** |
| `registerVoter` | عنوان **الحساب 4** |

> لنسخ عنوان حساب: افتح قائمة **Account** واضغط على أيقونة النسخ 📋 بجانبه، ثم ارجع للحساب 1 قبل الضغط على الزر.

افتح سطر المعاملة في الـ **Terminal** (أسفل الشاشة) وانظر إلى **logs** ← حدث `VoterRegistered`. 📸

## 5. التصويت

بدّل الحساب من قائمة **Account** ثم اضغط `vote`:

| الحساب | `vote` |
|---|---|
| الحساب 2 | `1` (Sara) |
| الحساب 3 | `1` (Sara) |
| الحساب 4 | `0` (Ahmed) |

اضغط الأزرار الزرقاء (قراءة فقط، مجانية):
- `getResults` ← `Ahmed:1, Sara:2, Yacine:0`
- `winner` ← `Sara, 2` 📸

## 6. محاولات الغش ❌ (كلها يجب أن تفشل)

| المحاولة | الحساب | الإجراء | الخطأ المتوقع |
|---|---|---|---|
| تصويت مرتين | الحساب 2 | `vote(0)` | `AlreadyVoted` |
| ناخب غير مسجّل | الحساب 5 | `vote(0)` | `NotRegistered` |
| خيار غير موجود | سجّل الحساب 5 ثم صوّت منه | `vote(7)` | `InvalidOption` |
| ليس الرئيس | الحساب 2 | `addOption("Hacker")` | `NotChairperson` |
| تسجيل مكرر | الحساب 1 | `registerVoter(الحساب 2)` | `AlreadyRegistered` |

رسالة الخطأ تظهر حمراء في الـ Terminal، مثل:
`Error provided by the contract: AlreadyVoted` 📸 (لقطة لكل واحدة)

## 7. بعد انتهاء الوقت (بعد 5 دقائق)

| المحاولة | الحساب | الإجراء | النتيجة المتوقعة |
|---|---|---|---|
| تصويت متأخر | الحساب 5 | `vote(0)` | ❌ `DeadlinePassed` |
| إغلاق التصويت | الحساب 1 | `closeVoting` | ✅ حدث `VotingClosed("Sara", 2)` 📸 |
| إغلاق مرة ثانية | الحساب 1 | `closeVoting` | ❌ `AlreadyClosed` |

> إن ضغطت `closeVoting` قبل انتهاء الوقت ← ❌ `DeadlineNotReached`.

---

## ✅ ما يجب أن يكون عندك في النهاية

- لقطة الـ Compile
- لقطة الـ Deploy
- لقطة حدث `VoterRegistered` وحدث `Voted`
- لقطة `getResults` و `winner`
- لقطة لكل خطأ (7 أخطاء)
- لقطة حدث `VotingClosed`
