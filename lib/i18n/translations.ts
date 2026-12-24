import type { IssueCategory, IssueStatus } from '@/lib/types/database';

export type Locale = 'en' | 'roman' | 'ur';

export interface Dictionary {
  dir: 'ltr' | 'rtl';
  emergencyBanner: string;
  nav: {
    map: string;
    report: string;
    track: string;
    stats: string;
    assistant: string;
    authority: string;
    signIn: string;
    account: string;
  };
  ticker: {
    label: string;
    pending: string;
    openSuffix: string;
  };
  home: {
    headline: string;
    subheadline: string;
    searchPlaceholder: string;
    sampleNotice: string;
    nearMe: string;
    resetView: string;
    nightMap: string;
    dayMap: string;
    ctrlScrollHint: string;
    showingCount: (visible: number, total: number) => string;
    allCategories: string;
    allStatuses: string;
    openOnly: string;
    allAreas: string;
    allDepartments: string;
    sortNewest: string;
    sortUrgent: string;
    sortOldest: string;
    sortConfirmed: string;
    hotspotsToggle: string;
    resetFilters: string;
    emptyTitle: string;
    emptyBody: string;
    noPhotoCaption: string;
    confirmationsLabel: (n: number) => string;
    daysOpenLabel: (days: number, hours: number) => string;
    resolvedInLabel: (days: number, hours: number) => string;
    mapTab: string;
    listTab: string;
    scorecardHeading: string;
    scorecardSub: string;
    fullScorecardLink: string;
    howHeading: string;
    steps: [
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
    ];
  };
  categories: Record<IssueCategory, string>;
  stamps: Record<IssueStatus, { primary: string; sub: string }>;
  departments: Record<string, string>;
  report: {
    title: string;
    subtitle: string;
    step1: string;
    step2: string;
    step3: string;
    selectCategory: string;
    photoLabel: string;
    photoPrivacy: string;
    pinLabel: string;
    myLocation: string;
    landmarkLabel: string;
    landmarkPlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    voiceStart: string;
    voiceStop: string;
    urgencyLabel: string;
    urgencyRubric: string[];
    snatchingWarningTitle: string;
    snatchingWarningBody: string;
    nearbyDuplicateTitle: string;
    nearbyDuplicateCta: string;
    submitCta: string;
    submitting: string;
    nextStep: string;
    prevStep: string;
    successStamp: string;
    successTitle: string;
    copyLink: string;
    copied: string;
    shareWhatsapp: string;
    trackCta: string;
    newReportCta: string;
    draftRestored: string;
  };
  track: {
    title: string;
    subtitle: string;
    placeholder: string;
    searchBtn: string;
    notFound: string;
    myReportsTitle: string;
    myReportsEmpty: string;
  };
  footer: {
    tagline: string;
    about: string;
    privacy: string;
    track: string;
    authority: string;
    emergencyHeading: string;
    dataNote: string;
  };
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  roman: {
    dir: 'ltr',
    emergencyBanner:
      'Emergency service nahi hai — foran madad ke liye Police 15 ya Rescue 1122 par call karein.',
    nav: {
      map: 'Naqsha',
      report: 'Report',
      track: 'Track',
      stats: 'City Stats',
      assistant: 'Sawal',
      authority: 'Department Desk',
      signIn: 'Sign in',
      account: 'Account',
    },
    ticker: {
      label: 'AAJ KA MOHALLA',
      pending: 'se khula',
      openSuffix: 'se darj',
    },
    home: {
      headline: 'Gali ka masla, sab ke saamne.',
      subheadline:
        'Manhole khula hai? Streetlight band hai? Report karein, parosi tasdeeq karein, aur jab tak theek na ho — record yahin rahega.',
      searchPlaceholder: 'Apna area ya gali dhoondein — e.g. Gulshan Block 5',
      sampleNotice:
        'Is waqt kuch misaali (sample) Karachi reports bhi shamil hain taake aap naqsha aur record samajh sakein.',
      nearMe: 'Mere Qareeb',
      resetView: 'Karachi View',
      nightMap: 'Raat ka Mohalla',
      dayMap: 'Din ka Naqsha',
      ctrlScrollHint: 'Zoom ke liye Ctrl + scroll karein',
      showingCount: (v, t) => `${t} mein se ${v} reports dikh rahi hain`,
      allCategories: 'Sab Maslay',
      allStatuses: 'Sab Status',
      openOnly: 'Sirf Khulay Maslay',
      allAreas: 'Sab Ilakay',
      allDepartments: 'Sab Mehkamay',
      sortNewest: 'Nayi Pehle',
      sortUrgent: 'Zyada Khatarnaak',
      sortOldest: 'Sab Se Purani',
      sortConfirmed: 'Zyada Tasdeeq',
      hotspotsToggle: 'Police + Power Hotspot',
      resetFilters: 'Filter Hatayein',
      emptyTitle: 'Is filter mein koi report nahi',
      emptyBody: 'Doosra ilaka ya category chunein, ya sab filters saaf karein.',
      noPhotoCaption: 'Photo nahi hai — tasdeeq se madad karein',
      confirmationsLabel: (n) =>
        n === 1 ? '1 parosi ne darj ki' : `${n} parosiyon ne tasdeeq ki`,
      daysOpenLabel: (d, h) =>
        d >= 1 ? `${d} din se khula hai` : `${h} ghante se khula hai`,
      resolvedInLabel: (d, h) =>
        d >= 1 ? `${d} din mein theek hua` : `${h} ghante mein theek hua`,
      mapTab: 'Naqsha',
      listTab: 'Register List',
      scorecardHeading: 'Mohalla Register & Mehkamay',
      scorecardSub: 'Kis ilaqay mein kitne maslay khulay hain aur kaun sa mehkama zimmedar hai.',
      fullScorecardLink: 'Poora City Scorecard dekhein →',
      howHeading: 'Kaise kaam karta hai',
      steps: [
        {
          title: 'Masla darj karein — baghair account ke',
          body: 'Category chunein, gali ka pin lagayein aur Urdu, Roman Urdu ya English mein tafseel likhein. Foran MM-KHI parchi number milega.',
        },
        {
          title: 'Parosi tasdeeq karte hain',
          body: 'Qareeb rehne walay log ek click mein tasdeeq karte hain. 3 tasdeeq ke baad report par "Tasdeeq Shuda" mohar lag jati hai.',
        },
        {
          title: 'Jab tak theek na ho, record sab ke saamne',
          body: 'Har status badalne aur mehkamay ke note ki tareekh darj hoti hai — koi complaint chupke se ghaib nahi hoti.',
        },
      ],
    },
    categories: {
      open_manhole: 'Khula Manhole',
      streetlight: 'Band Streetlight',
      broken_road: 'Tooti Sarak',
      water_sewage: 'Paani / Gutter',
      garbage: 'Kachra',
      snatching: 'Snatching',
      theft: 'Chori',
      other: 'Deegar Masla',
    },
    stamps: {
      pending: { primary: 'DARJ / PENDING', sub: 'Intezar' },
      confirmed: { primary: 'TASDEEQ SHUDA', sub: 'CONFIRMED' },
      in_progress: { primary: 'KAAM JAARI', sub: 'IN PROGRESS' },
      fixed: { primary: 'THEEK HO GAYA', sub: 'FIXED' },
      rejected: { primary: 'MUSTARAD', sub: 'REJECTED' },
    },
    departments: {
      all: 'Sab Mehkamay',
      police: 'Karachi Police',
      roads: 'KMC Roads & Works',
      power: 'Streetlights & Power',
      water_sewerage: 'KWSC Water & Sewerage',
      sanitation: 'Solid Waste (SSWMB)',
    },
    report: {
      title: 'Nayi Shikayat Darj Karein',
      subtitle:
        'Account banane ki zaroorat nahi. Apni gali ka masla 60 second mein darj karein aur tracking parchi haasil karein.',
      step1: '1. Kya Masla Hai?',
      step2: '2. Kahan Hai?',
      step3: '3. Tafseel Aur Darj',
      selectCategory: 'Maslay ki qisam chunein',
      photoLabel: 'Saboot ki Photo (Ikhtiyari)',
      photoPrivacy:
        'Photo private rehti hai — sirf aapko aur mutalliqa mehkamay ko temporary link se dikhti hai.',
      pinLabel: 'Naqshay par jagah chunein',
      myLocation: 'Meri Location',
      landmarkLabel: 'Qareebi Nishani (Landmark)',
      landmarkPlaceholder: 'e.g. School gate ke saamne, Masjid ke qareeb',
      descriptionLabel: 'Mukhtasir Tafseel (Urdu, Roman Urdu ya English)',
      descriptionPlaceholder:
        'e.g. Gulshan Block 5 mein 2 hafte se streetlights band hain aur shaam ko andhera rehta hai...',
      voiceStart: 'Bol Kar Likhein',
      voiceStop: 'Sunna Band Karein',
      urgencyLabel: 'Khatray ki Shiddat',
      urgencyRubric: [
        '1 — Chota masla',
        '2 — Rozmarra takleef',
        '3 — Aam rukawat',
        '4 — Bara khatra / sehat ka masla',
        '5 — Kisi ki jaan ya chot ka foran khatra',
      ],
      snatchingWarningTitle: 'Pehle apni hifazat zaroori hai',
      snatchingWarningBody:
        'Agar waqia abhi hua hai to foran Police 15 par call karein. Public naqshay par aapki exact jagah ~100 meter tak fuzz kar di jati hai. Kisi shakhs ka naam ya tasveer na daalein.',
      nearbyDuplicateTitle: 'Yeh masla qareeb pehle se darj hai — kya aap is ki tasdeeq karna chahte hain?',
      nearbyDuplicateCta: 'Haan, Tasdeeq Karein',
      submitCta: 'Report Darj Karein',
      submitting: 'Parchi ban rahi hai…',
      nextStep: 'Aagay Barhein →',
      prevStep: '← Wapas',
      successStamp: 'REPORT DARJ HO GAYI',
      successTitle: 'Aapki shikayat register mein darj ho gayi hai',
      copyLink: 'Link Copy Karein',
      copied: 'Copy Ho Gaya',
      shareWhatsapp: 'WhatsApp Par Bhejein',
      trackCta: 'Report Track Karein',
      newReportCta: 'Ek Aur Report',
      draftRestored: 'Aapka adha likha hua draft wapas aa gaya hai.',
    },
    track: {
      title: 'Apni Report Track Karein',
      subtitle:
        'Apna MM-KHI tracking number daalein aur live status, mehkama, aur tasdeeq dekhein.',
      placeholder: 'e.g. MM-KHI-0009',
      searchBtn: 'Record Dhoondein',
      notFound: 'Is tracking number par koi report nahi mili. Number dobara check karein.',
      myReportsTitle: 'Is Browser Se Darj Shuda Reports',
      myReportsEmpty: 'Abhi is device se koi report darj nahi ki gayi.',
    },
    footer: {
      tagline: 'Karachi ke mohallon ka khula awami register.',
      about: 'Taaruf',
      privacy: 'Raazdari',
      track: 'Report Track Karein',
      authority: 'Department Desk',
      emergencyHeading: 'Emergency Numbers',
      dataNote:
        'Kuch reports misaal (sample) ke taur par shaamil hain. Crime reports ka maqam ~100m tak mehdood rakha jata hai.',
    },
  },

  en: {
    dir: 'ltr',
    emergencyBanner:
      'Not an emergency service — for immediate help in Karachi, call Police 15 or Rescue 1122.',
    nav: {
      map: 'Map',
      report: 'Report',
      track: 'Track',
      stats: 'City Stats',
      assistant: 'Assistant',
      authority: 'Department Desk',
      signIn: 'Sign in',
      account: 'Account',
    },
    ticker: {
      label: 'MOHALLA REGISTER',
      pending: 'open',
      openSuffix: 'logged',
    },
    home: {
      headline: 'Every street issue, on the public record.',
      subheadline:
        'Open manhole? Dead streetlight? File a report without creating an account, let neighbours confirm it, and keep the responsible department visible until fixed.',
      searchPlaceholder: 'Search your area or landmark — e.g. Gulshan Block 5',
      sampleNotice:
        'Includes sample Karachi reports for demonstration alongside live citizen filings.',
      nearMe: 'Near Me',
      resetView: 'Reset Karachi',
      nightMap: 'Night Mohalla',
      dayMap: 'Day Map',
      ctrlScrollHint: 'Hold Ctrl + scroll to zoom map',
      showingCount: (v, t) => `Showing ${v} of ${t} reports`,
      allCategories: 'All Issues',
      allStatuses: 'All Statuses',
      openOnly: 'Open Only',
      allAreas: 'All Areas',
      allDepartments: 'All Departments',
      sortNewest: 'Newest',
      sortUrgent: 'Most Urgent',
      sortOldest: 'Longest Open',
      sortConfirmed: 'Most Confirmed',
      hotspotsToggle: 'Police + Power Hotspots',
      resetFilters: 'Reset Filters',
      emptyTitle: 'No reports match this filter',
      emptyBody: 'Try another Karachi area or category, or clear your active filters.',
      noPhotoCaption: 'No photo attached — help by confirming nearby',
      confirmationsLabel: (n) =>
        n === 1 ? '1 resident reported' : `${n} neighbours confirmed`,
      daysOpenLabel: (d, h) =>
        d >= 1 ? `Open ${d} ${d === 1 ? 'day' : 'days'}` : `Open ${h}h`,
      resolvedInLabel: (d, h) =>
        d >= 1 ? `Fixed in ${d}d` : `Fixed in ${h}h`,
      mapTab: 'Map View',
      listTab: 'Register List',
      scorecardHeading: 'Mohalla Scorecard & Departments',
      scorecardSub: 'Open workload by neighborhood and responsible Karachi departments.',
      fullScorecardLink: 'Open full City Stats table →',
      howHeading: 'How the register works',
      steps: [
        {
          title: 'File a report in under a minute',
          body: 'Pick the category, drop a pin, and describe it in Urdu, Roman Urdu, or English. No signup wall — you immediately receive an MM-KHI slip number.',
        },
        {
          title: 'Neighbours confirm what they see',
          body: 'Residents nearby verify the issue in one tap. At 3 confirmations, the report is stamped Confirmed and moves up the department queue.',
        },
        {
          title: 'On the record until repaired',
          body: 'Every status change and department note is logged with a timestamp. Unresolved issues stay visible with a live days-open counter.',
        },
      ],
    },
    categories: {
      open_manhole: 'Open Manhole',
      streetlight: 'Dead Streetlight',
      broken_road: 'Broken Road',
      water_sewage: 'Water / Sewage',
      garbage: 'Garbage',
      snatching: 'Snatching',
      theft: 'Theft',
      other: 'Other Issue',
    },
    stamps: {
      pending: { primary: 'PENDING', sub: 'LOGGED' },
      confirmed: { primary: 'CONFIRMED', sub: 'TASDEEQ SHUDA' },
      in_progress: { primary: 'IN PROGRESS', sub: 'KAAM JAARI' },
      fixed: { primary: 'FIXED', sub: 'THEEK HO GAYA' },
      rejected: { primary: 'REJECTED', sub: 'CLOSED' },
    },
    departments: {
      all: 'All Departments',
      police: 'Karachi Police',
      roads: 'KMC Roads & Works',
      power: 'Streetlights & Power',
      water_sewerage: 'KWSC Water & Sewerage',
      sanitation: 'Solid Waste (SSWMB)',
    },
    report: {
      title: 'File a Civic Report',
      subtitle:
        'No account required. Log a street issue in Karachi and get a tracking slip (MM-KHI) immediately.',
      step1: '1. What is the issue?',
      step2: '2. Where is it?',
      step3: '3. Details & Submit',
      selectCategory: 'Choose issue category',
      photoLabel: 'Evidence Photo (Optional)',
      photoPrivacy:
        'Photos remain private — shown only to you and the assigned department via short-lived secure links.',
      pinLabel: 'Place pin on Karachi map',
      myLocation: 'Use My Location',
      landmarkLabel: 'Nearby Landmark',
      landmarkPlaceholder: 'e.g. Opposite primary school gate, near main chowrangi',
      descriptionLabel: 'Describe the problem (Urdu, Roman Urdu, or English)',
      descriptionPlaceholder:
        'e.g. Streetlights have been dead for two weeks near Gulshan Block 5 park corner...',
      voiceStart: 'Voice Input',
      voiceStop: 'Stop Listening',
      urgencyLabel: 'Urgency Level',
      urgencyRubric: [
        '1 — Minor issue',
        '2 — Everyday inconvenience',
        '3 — Moderate disruption',
        '4 — Serious hazard / health risk',
        '5 — Immediate danger to life or limb',
      ],
      snatchingWarningTitle: 'Your safety comes first',
      snatchingWarningBody:
        'If an incident is happening now or just occurred, call Police 15 immediately. Public pins for snatching/theft are rounded to ~100 m for privacy. Never post names or suspect photos.',
      nearbyDuplicateTitle: 'Similar open report nearby — confirm it instead of duplicating?',
      nearbyDuplicateCta: 'Confirm Existing Report',
      submitCta: 'File Report Slip',
      submitting: 'Filing report…',
      nextStep: 'Continue →',
      prevStep: '← Back',
      successStamp: 'REPORT LOGGED',
      successTitle: 'Your complaint slip is on the public register',
      copyLink: 'Copy Link',
      copied: 'Copied',
      shareWhatsapp: 'Share on WhatsApp',
      trackCta: 'Track This Report',
      newReportCta: 'File Another Report',
      draftRestored: 'Restored your unsent draft from this browser.',
    },
    track: {
      title: 'Track a Report',
      subtitle:
        'Enter your MM-KHI tracking code to see live status, days open, assigned department, and timeline.',
      placeholder: 'e.g. MM-KHI-0009',
      searchBtn: 'Look Up Slip',
      notFound: 'No report found with that tracking code. Please check the code and try again.',
      myReportsTitle: 'Your Reports on This Device',
      myReportsEmpty: 'No reports filed from this browser yet.',
    },
    footer: {
      tagline: 'An open public civic register for Karachi neighborhoods.',
      about: 'About',
      privacy: 'Privacy',
      track: 'Track a Report',
      authority: 'Department Desk',
      emergencyHeading: 'Emergency Helplines',
      dataNote:
        'Includes sample reports for demonstration. Crime locations are rounded to ~100 m on the public map.',
    },
  },

  ur: {
    dir: 'rtl',
    emergencyBanner:
      'یہ ایمرجنسی سروس نہیں ہے — فوری مدد کے لیے پولیس 15 یا ریسکیو 1122 پر کال کریں۔',
    nav: {
      map: 'نقشہ',
      report: 'رپورٹ',
      track: 'ٹریک',
      stats: 'شہر کے اعداد',
      assistant: 'مددگار',
      authority: 'محکمہ ڈیسک',
      signIn: 'سائن ان',
      account: 'اکاؤنٹ',
    },
    ticker: {
      label: 'آج کا محلہ',
      pending: 'سے زیرِ التواء',
      openSuffix: 'درج',
    },
    home: {
      headline: 'گلی کا مسئلہ، سب کے سامنے۔',
      subheadline:
        'مین ہول کھلا ہے؟ اسٹریٹ لائٹ بند ہے؟ بغیر اکاؤنٹ کے رپورٹ درج کریں، پڑوسی تصدیق کریں، اور جب تک ٹھیک نہ ہو — ریکارڈ یہیں رہے گا۔',
      searchPlaceholder: 'اپنا علاقہ یا گلی تلاش کریں — مثلاً گلشن بلاک 5',
      sampleNotice:
        'اس وقت نقشے پر آزمائشی (نمونہ) کراچی رپورٹس بھی شامل ہیں تاکہ آپ نظام کا جائزہ لے سکیں۔',
      nearMe: 'میرے قریب',
      resetView: 'پورا کراچی',
      nightMap: 'رات کا محلہ',
      dayMap: 'دن کا نقشہ',
      ctrlScrollHint: 'زوم کے لیے Ctrl + اسکرول استعمال کریں',
      showingCount: (v, t) => `${t} میں سے ${v} رپورٹس نظر آ رہی ہیں`,
      allCategories: 'تمام مسائل',
      allStatuses: 'تمام حیثیتیں',
      openOnly: 'صرف کھلے مسائل',
      allAreas: 'تمام علاقے',
      allDepartments: 'تمام محکمے',
      sortNewest: 'تازہ ترین',
      sortUrgent: 'زیادہ خطرناک',
      sortOldest: 'سب سے پرانی',
      sortConfirmed: 'زیادہ تصدیق شدہ',
      hotspotsToggle: 'پولیس + بجلی ہاٹ اسپاٹ',
      resetFilters: 'فلٹر صاف کریں',
      emptyTitle: 'اس فلٹر میں کوئی رپورٹ نہیں ملی',
      emptyBody: 'دوسرا علاقہ یا زمرہ منتخب کریں، یا تمام فلٹرز ہٹا دیں۔',
      noPhotoCaption: 'تصویر موجود نہیں — قریب سے تصدیق کر کے مدد کریں',
      confirmationsLabel: (n) =>
        n === 1 ? '1 شہری نے درج کی' : `${n} پڑوسیوں نے تصدیق کی`,
      daysOpenLabel: (d, h) =>
        d >= 1 ? `${d} دن سے کھلا ہے` : `${h} گھنٹے سے کھلا ہے`,
      resolvedInLabel: (d, h) =>
        d >= 1 ? `${d} دن میں حل ہوا` : `${h} گھنٹے میں حل ہوا`,
      mapTab: 'نقشہ',
      listTab: 'رجسٹر فہرست',
      scorecardHeading: 'محلہ رجسٹر اور ذمہ دار محکمے',
      scorecardSub: 'کس علاقے میں کتنے مسائل کھلے ہیں اور کون سا محکمہ ذمہ دار ہے۔',
      fullScorecardLink: 'مکمل شہر کا اسکور کارڈ دیکھیں ←',
      howHeading: 'یہ نظام کیسے کام کرتا ہے',
      steps: [
        {
          title: 'بغیر اکاؤنٹ کے ایک منٹ میں رپورٹ درج کریں',
          body: 'مسئلے کی قسم چنیں، نقشے پر پن لگائیں اور اردو، رومن اردو یا انگریزی میں تفصیل لکھیں۔ فوراً MM-KHI پرچی نمبر ملے گا۔',
        },
        {
          title: 'پڑوسی تصدیق کرتے ہیں',
          body: 'آس پاس کے رہائشی ایک کلک میں تصدیق کرتے ہیں۔ 3 تصدیق پر رپورٹ پر "تصدیق شدہ" مہر لگ جاتی ہے۔',
        },
        {
          title: 'حل ہونے تک ریکارڈ سب کے سامنے',
          body: 'ہر تبدیلی اور محکمے کا نوٹ تاریخ کے ساتھ محفوظ رہتا ہے تاکہ کوئی شکایت خاموشی سے غائب نہ ہو۔',
        },
      ],
    },
    categories: {
      open_manhole: 'کھلا مین ہول',
      streetlight: 'بند اسٹریٹ لائٹ',
      broken_road: 'ٹوٹی سڑک',
      water_sewage: 'پانی / سیوریج',
      garbage: 'کچرا',
      snatching: 'چھینا جھپٹی',
      theft: 'چوری',
      other: 'دیگر مسئلہ',
    },
    stamps: {
      pending: { primary: 'درج شدہ', sub: 'PENDING' },
      confirmed: { primary: 'تصدیق شدہ', sub: 'CONFIRMED' },
      in_progress: { primary: 'کام جاری', sub: 'IN PROGRESS' },
      fixed: { primary: 'ٹھیک ہو گیا', sub: 'FIXED' },
      rejected: { primary: 'مسترد', sub: 'REJECTED' },
    },
    departments: {
      all: 'تمام محکمے',
      police: 'کراچی پولیس',
      roads: 'کے ایم سی روڈز',
      power: 'اسٹریٹ لائٹس اور بجلی',
      water_sewerage: 'واٹر اینڈ سیوریج کارپوریشن',
      sanitation: 'سالڈ ویسٹ صفائی',
    },
    report: {
      title: 'نئی شکایت درج کریں',
      subtitle:
        'اکاؤنٹ بنانے کی ضرورت نہیں۔ کراچی کی گلی کا مسئلہ درج کریں اور فوراً ٹریکنگ پرچی حاصل کریں۔',
      step1: '1۔ کیا مسئلہ ہے؟',
      step2: '2۔ کہاں ہے؟',
      step3: '3۔ تفصیل اور اندراج',
      selectCategory: 'مسئلے کی قسم منتخب کریں',
      photoLabel: 'ثبوت کی تصویر (اختیاری)',
      photoPrivacy:
        'تصویر نجی رہتی ہے — صرف آپ کو اور متعلقہ محکمے کو عارضی محفوظ لنک کے ذریعے نظر آتی ہے۔',
      pinLabel: 'نقشے پر مقام منتخب کریں',
      myLocation: 'میرا مقام',
      landmarkLabel: 'قریبی نشانی',
      landmarkPlaceholder: 'مثلاً پرائمری اسکول گیٹ کے سامنے، مسجد کے قریب',
      descriptionLabel: 'مختصر تفصیل (اردو، رومن اردو یا انگریزی)',
      descriptionPlaceholder:
        'مثلاً گلشن بلاک 5 میں دو ہفتے سے اسٹریٹ لائٹس بند ہیں...',
      voiceStart: 'بول کر لکھیں',
      voiceStop: 'سننا بند کریں',
      urgencyLabel: 'خطرے کی شدت',
      urgencyRubric: [
        '1 — معمولی مسئلہ',
        '2 — روزمرہ زحمت',
        '3 — درمیانی رکاوٹ',
        '4 — بڑا خطرہ یا صحت کا مسئلہ',
        '5 — جان یا چوٹ کا فوری خطرہ',
      ],
      snatchingWarningTitle: 'پہلے اپنی حفاظت یقینی بنائیں',
      snatchingWarningBody:
        'اگر واقعہ ابھی پیش آیا ہے تو فوراً پولیس 15 پر کال کریں۔ عوامی نقشے پر آپ کا مقام رازداری کے لیے 100 میٹر تک محدود رکھا جاتا ہے۔ کسی شخص کا نام یا تصویر شامل نہ کریں۔',
      nearbyDuplicateTitle: 'یہ مسئلہ قریب پہلے سے درج ہے — کیا آپ اس کی تصدیق کرنا چاہتے ہیں؟',
      nearbyDuplicateCta: 'جی ہاں، تصدیق کریں',
      submitCta: 'رپورٹ درج کریں',
      submitting: 'پرچی تیار ہو رہی ہے…',
      nextStep: 'آگے بڑھیں ←',
      prevStep: '→ واپس',
      successStamp: 'رپورٹ درج ہو گئی',
      successTitle: 'آپ کی شکایت عوامی رجسٹر میں محفوظ ہو گئی ہے',
      copyLink: 'لنک کاپی کریں',
      copied: 'کاپی ہو گیا',
      shareWhatsapp: 'واٹس ایپ پر شیئر کریں',
      trackCta: 'رپورٹ ٹریک کریں',
      newReportCta: 'ایک اور رپورٹ',
      draftRestored: 'آپ کا محفوظ شدہ مسودہ بحال کر دیا گیا ہے۔',
    },
    track: {
      title: 'اپنی رپورٹ ٹریک کریں',
      subtitle:
        'اپنا MM-KHI ٹریکنگ نمبر درج کریں اور موجودہ حیثیت، ذمہ دار محکمہ اور تفصیل دیکھیں۔',
      placeholder: 'مثلاً MM-KHI-0009',
      searchBtn: 'ریکارڈ تلاش کریں',
      notFound: 'اس ٹریکنگ نمبر پر کوئی رپورٹ نہیں ملی۔ نمبر دوبارہ چیک کریں۔',
      myReportsTitle: 'اس ڈیوائس سے درج رپورٹس',
      myReportsEmpty: 'ابھی اس براؤزر سے کوئی رپورٹ درج نہیں کی گئی۔',
    },
    footer: {
      tagline: 'کراچی کے محلوں کا کھلا عوامی رجسٹر۔',
      about: 'تعارف',
      privacy: 'رازداری',
      track: 'رپورٹ ٹریک کریں',
      authority: 'محکمہ ڈیسک',
      emergencyHeading: 'ایمرجنسی نمبرز',
      dataNote:
        'کچھ رپورٹس نمونے کے طور پر شامل ہیں۔ جرائم کی رپورٹس کا مقام 100 میٹر تک محدود رکھا جاتا ہے۔',
    },
  },
};
