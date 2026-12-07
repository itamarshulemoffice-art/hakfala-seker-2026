// ההגדרות שאיתמר משנה מהדשבורד (לשונית "הגדרות"). ברירות המחדל כאן, השינויים נשמרים בגיליון.
window.SITE_SETTINGS = [
  { group: 'המתנה', key: 'gift.name', label: 'שם המתנה לכל מי שעונה', def: 'סדנת מכירות אקסטרים' },
  { group: 'המתנה', key: 'gift.value', label: 'שווי המתנה בשקלים', def: '300' },
  { group: 'המתנה', key: 'gift.url', label: 'קישור למתנה (נשלח במייל ומופיע בדף התודה)', def: '', type: 'url' },
  { group: 'ההגרלה', key: 'raffle.on', label: 'להציג הגרלה? (כן / לא)', def: 'כן' },
  { group: 'ההגרלה', key: 'raffle.name', label: 'הפרס בהגרלה', def: 'קורס המכירות המלא שלי' },
  { group: 'ההגרלה', key: 'raffle.value', label: 'שווי הפרס בשקלים', def: '3,000' },
  { group: 'קישורים בדף התודה', key: 'status.url', label: 'קישור להצטרפות לסטטוס', def: 'https://itamar-status.vercel.app/', type: 'url' },
  { group: 'קישורים בדף התודה', key: 'group.url', label: 'קישור לקבוצת הוואטסאפ של הקהילה', def: 'https://itamarshulem.co.il/community', type: 'url' },
  { group: 'דף הפתיחה', key: 'video.url', label: 'קישור לסרטון ההסבר (יוטיוב)', def: '', type: 'url' },
  { group: 'דף הפתיחה', key: 'hero.sub', label: 'משפט ההסבר בפתיחה', type: 'long',
    def: 'אני עובד בימים אלו על תכנים וכלים חדשים לבעלי עסקים מהמגזר החרדי והדתי. לפני שאני יוצא לדרך, חשוב לי לשמוע ממך ישירות מה באמת קורה אצלך בעסק.' },
  { group: 'מצב הסקר', key: 'survey.status', label: 'הסקר פתוח או סגור? (פתוח / סגור)', def: 'פתוח' }
];
window.SITE_DEFAULTS = Object.fromEntries(window.SITE_SETTINGS.map(s => [s.key, s.def]));
