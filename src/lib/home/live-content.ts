import { defaultHomeCopy } from './hero.ts'

export const homePhotos = {
  hero: [1672, 941], pain: [1600, 900], audience: [1120, 630], tracks: [1600, 900],
  steps: [1120, 630], about: [896, 1120], courses: [1600, 900], books: [1120, 840],
  sessions: [1600, 900], cta: [1600, 686],
} as const

const media = (image: keyof typeof homePhotos, alt = '') => ({ image: String(image), alt, focusX: '50', focusY: '50' })
const link = (label: string, href: string) => ({ label, href })
const card = (title: string, text: string, label: string, href: string) => ({ title, text, label, href })
const item = (text: string) => ({ text })
const sections = {
  hero: {
    ...media('hero'), eyebrow: 'كوتش حياة ومدرّبة · كاتبة وروائية', headlineStart: defaultHomeCopy.headlineStart,
    headlineAccent: defaultHomeCopy.headlineAccent, headlineMiddle: defaultHomeCopy.headlineMiddle,
    headlinePath: defaultHomeCopy.headlinePath, headlineEnd: defaultHomeCopy.headlineEnd,
    headlineAwareness: defaultHomeCopy.headlineAwareness, lead: defaultHomeCopy.lead,
    primaryLabel: defaultHomeCopy.secondaryCta, primaryHref: '/booking', secondaryLabel: defaultHomeCopy.primaryCta, secondaryHref: '#tracks',
    credentialLabel: 'ICF · ACC',
  },
  credentials: { heading: 'الاعتماد المهني', items: [{ title: 'ICF · ACC', text: 'Associate Certified Coach' }] },
  pain: {
    ...media('pain'), heading: 'هل تشعرين بهذا؟', items: [
      item('أشعر أنني أتحرّك كثيرًا، لكنني لا أعرف إلى أين.'),
      item('أحاول أن أوازن بين ما أريده وما ينتظره الآخرون مني.'),
      item('أعرف أنني بحاجة إلى تغيير، لكن البداية تبدو بعيدة.'),
    ], closing: 'وهنا يبدأ الخيط في الاستقامة',
  },
  audience: {
    ...media('audience', 'مقعدان متقابلان في غرفة هادئة مضاءة من النافذة'), heading: 'لمن هذه الرحلة؟',
    lead: 'لكل امرأة تبحث عن مساحة تفهم فيها ما يشغلها وتختار الخطوة التي تناسبها.',
    items: ['مفترق طرق في الحياة', 'بناء الثقة بالنفس', 'وضوح المسار المهني', 'توازن العلاقات', 'تنمية الذات'].map(item),
  },
  tracks: {
    ...media('tracks'), heading: 'مسارات تتقدّمين فيها بطريقتك', lead: 'جلسة تخصّك، ومعرفة ترافقك، ومساحة تتسع لإيقاعك.',
    items: [card('الجلسات', 'مساحة خاصة لفهم سؤالكِ واختيار خطوتكِ التالية.', 'استكشفي الجلسات', '/booking'),
      card('الدورات', 'تصفّحي البرامج المتاحة ومحتوى كل مسار وطريقة الوصول إليه.', 'اكتشفي التفاصيل', '/courses')],
    primaryLabel: 'الكتب والقراءات', primaryHref: '#books',
  },
  steps: {
    ...media('steps', 'درجات حجرية يصعد عبرها ضوء الشمس'), heading: 'كيف نعمل معًا',
    items: [
      { title: 'جلسة تعارف', text: 'نتعرّف على ما يشغلكِ وما تأملين أن يتغيّر.' },
      { title: 'تحديد الهدف', text: 'نختار هدفًا واضحًا يناسب احتياجكِ الآن.' },
      { title: 'الخطة والتطبيق', text: 'نرتّب خطوة عملية تبدئين بها على إيقاعكِ.' },
      { title: 'المتابعة والتثبيت', text: 'نراجع ما جرّبتِه ونحدّد ما تريدين الاستمرار فيه.' },
    ],
  },
  about: {
    ...media('about', 'مكتب للكتابة تطلّ نافذته على المدينة'), eyebrow: 'عن هبة', heading: 'التغيير الحقيقي يبدأ بالفهم',
    lead: 'أنا هبة الشريف، لايف كوتش ومدرّبة وعي بالذات وكاتبة. أساندكِ في رحلة فهم نفسكِ، واستعادة الوضوح، واختيار خطوة تناسب حياتكِ؛ من خلال جلسات فردية وبرامج تعلّم وأدوات عملية.',
    items: [item('ICF · ACC معتمدة دوليًا'), item('كاتبة وروائية')], primaryLabel: 'تعرّفي على هبة', primaryHref: '/about',
  },
  press: { heading: 'حضور إعلامي', primaryLabel: 'كل الظهور الإعلامي', primaryHref: '/press' },
  courses: {
    ...media('courses'), heading: 'الدورات', items: [
      card('خطوة هادئة نحو يوم أوضح', 'دورة نصية قصيرة لترتيب أفكاركِ واختيار خطوة صغيرة تناسب يومكِ.', 'تفاصيل الدورة', '/courses/a-quiet-first-step'),
      card('برامج تمشي معك خطوة بخطوة', 'قارني موضوعات الدورات ومناهجها وطريقة تقديمها، واختاري ما يناسب وقتكِ وهدفكِ.', 'تصفّحي الدورات', '/courses'),
      card('فكرة تفهمينها، وخطوة تختارينها', 'جرّبي نموذجًا قصيرًا: افهمي فكرة، طبّقيها على موقف، ثم راجعي الخطوة التي اخترتِها.', 'جرّبي التطبيق', '#practice'),
    ],
  },
  practice: {
    eyebrow: 'تعلّم يرتبط بحياتكِ', heading: 'فكرة تفهمينها، وخطوة تختارينها',
    body: 'الفائدة لا تتوقف عند الشرح. جرّبي نموذجًا قصيرًا: افهمي فكرة، طبّقيها على موقف، ثم راجعي الخطوة التي اخترتِها.',
    primaryLabel: 'استكشفي الدورات', primaryHref: '/courses', secondaryLabel: 'اختاري البداية', secondaryHref: '/start-here',
    workspace: 'من سؤال يشغلكِ إلى خطوة تختارينها', idea: 'ابدئي بما تستطيعين فعله، لا بكل ما تتمنّين تغييره.',
    explanation: 'حين تتسع الأسئلة، قد يصعب اختيار البداية. جرّبي تحديد أمر واحد يشغلكِ، ثم خطوة صغيرة تقع ضمن قدرتكِ الآن.',
    example: '«أريد تنظيم يومي» يمكن أن تبدأ بـ «سأختار مهمة واحدة وأخصص لها وقتًا قصيرًا غدًا».',
    thoughtLabel: 'ما الأمر الواحد الذي يشغلكِ؟', stepLabel: 'ما أول خطوة صغيرة تستطيعين تجربتها؟',
    reviewHeading: 'هل تبدو الخطوة محددة وممكنة؟', reviewItems: [item('هل تعرفين ما ستفعلينه تحديدًا؟'),
      item('هل حجم الخطوة يناسب وقتكِ وقدرتكِ؟'), item('ما الوقت المناسب لتجربتها ومراجعة ما حدث؟')],
  },
  books: {
    ...media('books', 'ثلاثة كتب بأغلفة بترولية وعنابية وكريمية، موضوعة فوق بعضها'), eyebrow: 'الكتب',
    heading: 'اقرئي ما يفتح لكِ بابًا جديدًا', lead: 'مساحات قصيرة للتأمل والفهم والتطبيق.',
    primaryLabel: 'تصفّحي الكتب', primaryHref: '/books', secondaryLabel: 'خطوة هادئة في أسبوعك', secondaryHref: '/books/quiet-week-workbook',
  },
  sessions: {
    ...media('sessions'), eyebrow: 'الثقة والخصوصية', heading: 'الجلسات الفردية',
    lead: 'لقاء فردي عن بُعد لمناقشة أهدافك وترتيب خطوات عملية تناسب احتياجك.',
    items: ['خصوصية من بداية الحجز', 'إنصات حقيقي وأسئلة تفتح الطريق', 'خطوات عملية بعد كل جلسة'].map(item),
    primaryLabel: 'احجزي جلستك', primaryHref: '/booking', secondaryLabel: 'سياسة الخصوصية', secondaryHref: '/privacy',
  },
  cta: {
    ...media('cta'), heading: 'خطوتك الأولى تبدأ بكلمة', lead: 'ابدئي بالمسار الأقرب لكِ اليوم. خطوة واحدة تكفي للبداية.',
    primaryLabel: 'احجزي جلستك', primaryHref: '/booking',
  },
}

const header = {
  items: [link('عن هبة', '#about'), link('المسارات', '#tracks'), link('الدورات', '#courses'), link('الكتب', '#books'), link('الجلسات', '#sessions')],
  primaryLabel: 'احجزي جلستك', primaryHref: '/booking',
}
const footer = {
  body: 'مساحة عربية للتعلّم والتطوّر الواعي؛ تجمع بين المعرفة الهادئة، الأدوات العملية، وتجارب واضحة الحدود تساعدك على اختيار خطوتك التالية.',
  facebookHref: 'https://www.facebook.com/hebaelsherifAcademy',
  instagramHref: '', youtubeHref: '', linkedinHref: '', tiktokHref: '',
  platformHeading: 'اختاري تجربتك', platform: [link('ابدئي من هنا', '/start-here'), link('الدورات التدريبية', '/courses'), link('الكتب الرقمية', '/books'), link('ورش العمل', '/workshops'), link('الجلسات الفردية', '/booking'), link('البرامج والباقات', '/programs')],
  aboutHeading: 'اكتشفي المنصة', about: [link('عن هبة الشريف', '/about'), link('المقالات', '/articles'), link('مكتبة الموارد', '/resources'), link('تجارب موثقة', '/testimonials'), link('الظهور الإعلامي', '/press'), link('الأسئلة الشائعة', '/faq')],
  legalHeading: 'الثقة والخصوصية', legal: [link('سياسة الخصوصية', '/privacy'), link('الشروط والأحكام', '/terms'), link('الحجز والإلغاء والاسترداد', '/refund'), link('إخلاء المسؤولية', '/disclaimer'), link('تواصلي معنا', '/contact')],
}

export type HomeSectionId = keyof typeof sections
export type HomeImage = ReturnType<typeof media>
export type LiveHomeContent = { schema: 1; sections: typeof sections; order: HomeSectionId[]; hidden: HomeSectionId[]; header: typeof header; footer: typeof footer }
export const defaultLiveHome: LiveHomeContent = { schema: 1, sections, order: ['hero', 'pain', 'audience', 'tracks', 'steps', 'about', 'credentials', 'press', 'courses', 'practice', 'books', 'sessions', 'cta'], hidden: [], header, footer }

export const homeSectionLabels: Record<HomeSectionId, string> = {
  hero: 'الواجهة الرئيسية', credentials: 'الاعتماد المهني', pain: 'هل تشعرين بهذا؟', audience: 'لمن هذه الرحلة؟', tracks: 'المسارات',
  steps: 'كيف نعمل معًا', about: 'عن هبة', press: 'حضور إعلامي', courses: 'الدورات', practice: 'التجربة العملية',
  books: 'الكتب', sessions: 'الجلسات الفردية', cta: 'الدعوة الختامية',
}
