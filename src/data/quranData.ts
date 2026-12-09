import { Surah, Riwaya } from '../types/quran';
import { getRiwayahTotalAyahs, getSurahMetaForRiwaya } from './riwayat';
import { WARSH_TOTAL_AYAHS } from './warshManifest';

// Core pre-loaded surahs with Uthmani Arabic script and authentic Tafsir Al-Muyassar (التفسير الميسر)
export const PRELOADED_SURAHS: Record<number, Surah> = {
  1: {
    number: 1,
    name: 'الفاتحة',
    englishName: 'Al-Faatiha',
    revelationType: 'مكية',
    numberOfAyahs: 7,
    juzStart: 1,
    pageStart: 1,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        juz: 1,
        tafsir:
          'أبتدئ قراءتي للقرآن باسم الله مستعيناً به، (الله) علم على الرب تبارك وتعالى، (الرحمن) ذو الرحمة العامة الشاملة لجميع خلقه، (الرحيم) بالمؤمنين.',
        keyWordsMeaning: [
          { word: 'الرحمن', meaning: 'ذو الرحمة الواسعة الشاملة لجميع الخلائق' },
          { word: 'الرحيم', meaning: 'ذو الرحمة الخاصة بالمؤمنين' },
        ],
      },
      {
        numberInSurah: 2,
        text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
        juz: 1,
        tafsir:
          'الثناء الكامل والشكر الخالص لله وحده، فهو المربي لجميع الخلق بنعمه وخالقهم ومالك أمرهم.',
        keyWordsMeaning: [
          { word: 'رب العالمين', meaning: 'مالك جميع الخلائق ومربيهم بنعمه الظاهرة والباطنة' },
        ],
      },
      {
        numberInSurah: 3,
        text: 'الرَّحْمَٰنِ الرَّحِيمِ',
        juz: 1,
        tafsir:
          'ثناء على الله تعالى بصفة الرحمة الواسعة التي وسعت كل شيء، والرحمة العظيمة بعباده الصالحين.',
        keyWordsMeaning: [{ word: 'الرحمن', meaning: 'كثير الرحمة والفضل' }],
      },
      {
        numberInSurah: 4,
        text: 'مَالِكِ يَوْمِ الدِّينِ',
        juz: 1,
        tafsir:
          'المالك المتصرف وحده في يوم القيامة والجزاء والحساب، وفيه تذكير بالوقوف بين يديه للحساب.',
        keyWordsMeaning: [{ word: 'يوم الدين', meaning: 'يوم الجزاء والحساب وهو يوم القيامة' }],
      },
      {
        numberInSurah: 5,
        text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        juz: 1,
        tafsir: 'نخصك وحدك بالعبادة والتذلل ولا نعبد غيرك، ونطلب العون منك وحدك في جميع شؤوننا.',
        keyWordsMeaning: [
          { word: 'إياك نعبد', meaning: 'نخصك بالعبادة إخلاصاً وخضوعاً' },
          { word: 'نستعين', meaning: 'نطلب المدد والمعونة منك وحدك' },
        ],
      },
      {
        numberInSurah: 6,
        text: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
        juz: 1,
        tafsir:
          'وفقنا وأرشدنا وثبتنا على الطريق الواضح القويم الموصل لرضوانك وجنتك، وهو دين الإسلام.',
        keyWordsMeaning: [
          { word: 'الصراط المستقيم', meaning: 'الطريق الحق المعتدل الذي لا عوج فيه' },
        ],
      },
      {
        numberInSurah: 7,
        text: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
        juz: 1,
        tafsir:
          'طريق النبيين والصديقين والشهداء والصالحين، لا طريق من غضبت عليهم لعلمهم بالحق وتركه، ولا طريق التائهين عن الحق لجهلهم به.',
        keyWordsMeaning: [
          { word: 'المغضوب عليهم', meaning: 'من عرفوا الحق ولم يعملوا به كاليهود' },
          { word: 'الضالين', meaning: 'من ضلوا عن الحق بجهلهم كالنصارى' },
        ],
      },
    ],
  },
  112: {
    number: 112,
    name: 'الإخلاص',
    englishName: 'Al-Ikhlaas',
    revelationType: 'مكية',
    numberOfAyahs: 4,
    juzStart: 30,
    pageStart: 604,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
        juz: 30,
        tafsir: 'قل أيها الرسول: الله هو المتفرد بالألوهية والربوبية والأسماء والصفات، لا شريك له.',
        keyWordsMeaning: [{ word: 'أحد', meaning: 'الواحد المتفرد الذي لا مثل له ولا شريك' }],
      },
      {
        numberInSurah: 2,
        text: 'اللَّهُ الصَّمَدُ',
        juz: 30,
        tafsir: 'السيد الذي تصمد إليه الخلائق وتقصده في جميع حوائجها ورغائبها ومهماتها.',
        keyWordsMeaning: [
          { word: 'الصمد', meaning: 'المقصود في قضاء الحوائج والمفتقر إليه كل شيء' },
        ],
      },
      {
        numberInSurah: 3,
        text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
        juz: 30,
        tafsir:
          'ليس له ولد، ولم يولد من أحد؛ لأنه الأول الذي ليس قبله شيء والآخر الذي ليس بعده شيء.',
        keyWordsMeaning: [{ word: 'لم يلد', meaning: 'منزه عن اتخاذ الولد والشريك' }],
      },
      {
        numberInSurah: 4,
        text: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
        juz: 30,
        tafsir: 'وليس له مثيل ولا نظير ولا مساوٍ في ذاته ولا في أسمائه وصفاته وأفعاله سبحانه.',
        keyWordsMeaning: [{ word: 'كفواً', meaning: 'مكافئاً ومماثلاً ونظيراً' }],
      },
    ],
  },
  113: {
    number: 113,
    name: 'الفلق',
    englishName: 'Al-Falaq',
    revelationType: 'مكية',
    numberOfAyahs: 5,
    juzStart: 30,
    pageStart: 604,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ',
        juz: 30,
        tafsir: 'قل: أعتصم وأتحصن برب الصبح الذي يفلق الظلام بنوره.',
        keyWordsMeaning: [{ word: 'الفلق', meaning: 'الصبح المنفلق من ظلمة الليل' }],
      },
      {
        numberInSurah: 2,
        text: 'مِن شَرِّ مَا خَلَقَ',
        juz: 30,
        tafsir: 'من شر جميع المخلوقات المؤذية من إنس وجن وحيوان وكل ذي شر.',
        keyWordsMeaning: [{ word: 'ما خلق', meaning: 'كل المخلوقات التي يصدر منها شر' }],
      },
      {
        numberInSurah: 3,
        text: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ',
        juz: 30,
        tafsir: 'ومن شر ليل مظلم شديد الظلمة إذا دخل وغمر الأشياء.',
        keyWordsMeaning: [
          { word: 'غاسق', meaning: 'الليل إذا اشتد ظلامه' },
          { word: 'وقب', meaning: 'دخل وأقبل بظلامه' },
        ],
      },
      {
        numberInSurah: 4,
        text: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ',
        juz: 30,
        tafsir:
          'ومن شر الساحرات والنفوس الخبيثة اللاتي ينفخن بريقهن في العقد طلباً للسحر والإيذاء.',
        keyWordsMeaning: [
          { word: 'النفاثات', meaning: 'النافخات بريقهن للضر والسحر' },
          { word: 'العقد', meaning: 'عقد الخيوط التي يُسحر بها' },
        ],
      },
      {
        numberInSurah: 5,
        text: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
        juz: 30,
        tafsir: 'ومن شر كل حاسد يتمنى زوال النعمة عن غيره ويسعى في إيقاع الضر به.',
        keyWordsMeaning: [{ word: 'حاسد', meaning: 'من يتمنى زوال نعمة الله عن غيره' }],
      },
    ],
  },
  114: {
    number: 114,
    name: 'الناس',
    englishName: 'An-Naas',
    revelationType: 'مكية',
    numberOfAyahs: 6,
    juzStart: 30,
    pageStart: 604,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
        juz: 30,
        tafsir: 'قل: ألتجئ وأعتصم برب البشر وخالقهم ومدبر شؤونهم.',
        keyWordsMeaning: [{ word: 'أعوذ', meaning: 'ألتجئ وأتحصن وأستجير' }],
      },
      {
        numberInSurah: 2,
        text: 'مَلِكِ النَّاسِ',
        juz: 30,
        tafsir: 'ملك البشر المتصرف فيهم بتمام القدرة والسلطان والغنى عنهم.',
        keyWordsMeaning: [{ word: 'ملك الناس', meaning: 'الحاكم والمالك المطلق لهم' }],
      },
      {
        numberInSurah: 3,
        text: 'إِلَٰهِ النَّاسِ',
        juz: 30,
        tafsir: 'معبودهم الحق الذي لا معبود سواه ولا إله بحق غيره.',
        keyWordsMeaning: [{ word: 'إله الناس', meaning: 'معبودهم المستحق للألوهية والعبادة' }],
      },
      {
        numberInSurah: 4,
        text: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ',
        juz: 30,
        tafsir: 'من شر الشيطان الذي يوسوس عند الغفلة ويختفي ويتأخر عند ذكر الله.',
        keyWordsMeaning: [
          { word: 'الوسواس', meaning: 'المتحدث بالسوء في الصدور سراً' },
          { word: 'الخناس', meaning: 'المتراجع المنقبض عند ذكر اسم الله' },
        ],
      },
      {
        numberInSurah: 5,
        text: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ',
        juz: 30,
        tafsir: 'الذي يبث الأفكار السيئة والشكوك والشهوات في قلوب بني آدم.',
        keyWordsMeaning: [{ word: 'يوسوس', meaning: 'يلقي الكلام الخفي المشوب بالشر' }],
      },
      {
        numberInSurah: 6,
        text: 'مِنَ الْجِنَّةِ وَالنَّاسِ',
        juz: 30,
        tafsir: 'من شياطين الجن وشياطين الإنس الذين يدعون للشر والفساد.',
        keyWordsMeaning: [{ word: 'الجنة', meaning: 'شياطين الجن' }],
      },
    ],
  },
  108: {
    number: 108,
    name: 'الكوثر',
    englishName: 'Al-Kawthar',
    revelationType: 'مكية',
    numberOfAyahs: 3,
    juzStart: 30,
    pageStart: 602,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
        juz: 30,
        tafsir:
          'إنا أعطيناك أيها النبي الخير الكثير، ومنه نهر الكوثر في الجنة الذي ماؤه أشد بياضاً من اللبن وأحلى من العسل.',
        keyWordsMeaning: [{ word: 'الكوثر', meaning: 'الخير الكثير العظيم ونهر في الجنة للنبي ﷺ' }],
      },
      {
        numberInSurah: 2,
        text: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
        juz: 30,
        tafsir: 'فأخلص لربك صلاتك كلها، وانحر ذبيحتك له وحده شكراً على نعمه العظيمة.',
        keyWordsMeaning: [{ word: 'وانحر', meaning: 'اذبح الأضاحي والبدن لله تعالى وحده' }],
      },
      {
        numberInSurah: 3,
        text: 'إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ',
        juz: 30,
        tafsir:
          'إن مبغضك وعدوك هو المقطوع أثره المنقطع من كل خير، وأما أنت فذكرك مرفوع إلى قيام الساعة.',
        keyWordsMeaning: [
          { word: 'شانئك', meaning: 'مبغضك وعدوك' },
          { word: 'الأبتر', meaning: 'المقطوع المنبوذ من كل بركة وخير' },
        ],
      },
    ],
  },
  110: {
    number: 110,
    name: 'النصر',
    englishName: 'An-Nasr',
    revelationType: 'مدنية',
    numberOfAyahs: 3,
    juzStart: 30,
    pageStart: 603,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
        juz: 30,
        tafsir: 'إذا تحقق نصر الله لدينك يا محمد وتم فتح مكة ودخولها عزيزة منتصرة.',
        keyWordsMeaning: [{ word: 'الفتح', meaning: 'فتح مكة المكرمة وانتصار الإسلام' }],
      },
      {
        numberInSurah: 2,
        text: 'وَرَأَيْتَ النَّاسَ يَدْخُلُونَ فِي دِينِ اللَّهِ أَفْوَاجًا',
        juz: 30,
        tafsir: 'ورأيت قبائل العرب تقبل على الدخول في دين الإسلام جماعات وفوداً بعد وفود.',
        keyWordsMeaning: [{ word: 'أفواجاً', meaning: 'جماعات كثيرة متتابعة' }],
      },
      {
        numberInSurah: 3,
        text: 'فَسَبِّحْ بِحَمْدِ رَبِّكَ وَاسْتَغْفِرْهُ ۚ إِنَّهُ كَانَ تَوَّابًا',
        juz: 30,
        tafsir:
          'فقابل نعمة الله بالتسبيح والحمد وسؤاله المغفرة، إنه سبحانه كثير التوبة على المسبحين المستغفرين.',
        keyWordsMeaning: [
          { word: 'فسبح بحمد ربك', meaning: 'نزه الله مقترناً بحمده وشكره' },
          { word: 'تواباً', meaning: 'يقبل توبة عباده ويرحمهم' },
        ],
      },
    ],
  },
  103: {
    number: 103,
    name: 'العصر',
    englishName: 'Al-Asr',
    revelationType: 'مكية',
    numberOfAyahs: 3,
    juzStart: 30,
    pageStart: 601,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'وَالْعَصْرِ',
        juz: 30,
        tafsir: 'أقسم الله تعالى بالدهر والزمان لما فيه من العبر والدلائل على قدرة الله وحكمته.',
        keyWordsMeaning: [{ word: 'العصر', meaning: 'الدهر والزمان أو وقت صلاة العصر' }],
      },
      {
        numberInSurah: 2,
        text: 'إِنَّ الْإِنسَانَ لَفِي خُسْرٍ',
        juz: 30,
        tafsir: 'إن كل إنسان في خسارة ونقصان وهلاك في عاقبة أمره.',
        keyWordsMeaning: [{ word: 'خسر', meaning: 'هلاك وضياع وخيبة' }],
      },
      {
        numberInSurah: 3,
        text: 'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ',
        juz: 30,
        tafsir:
          'إلا الذين جمعوا بين الإيمان الصادق والعمل الصالح، وأوصى بعضهم بعضاً بالتمسك بالحق والصبر على طاعة الله والبلاء.',
        keyWordsMeaning: [
          { word: 'وتواصوا بالحق', meaning: 'أوصى بعضهم بعضاً بالخير والتوحيد' },
          { word: 'وتواصوا بالصبر', meaning: 'بالصبر على الطاعات وعن المعاصي وعلى الأقدار' },
        ],
      },
    ],
  },
  109: {
    number: 109,
    name: 'الكافرون',
    englishName: 'Al-Kaafiroon',
    revelationType: 'مكية',
    numberOfAyahs: 6,
    juzStart: 30,
    pageStart: 603,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'قُلْ يَا أَيُّهَا الْكَافِرُونَ',
        juz: 30,
        tafsir: 'قل أيها الرسول للذين كفروا بالله وأشركوا به معلِناً البراءة من شركهم.',
        keyWordsMeaning: [{ word: 'الكافرون', meaning: 'الجاحدون بوحدانية الله ورسالته' }],
      },
      {
        numberInSurah: 2,
        text: 'لَا أَعْبُدُ مَا تَعْبُدُونَ',
        juz: 30,
        tafsir: 'لا أعبد في الحاضر ولا في المستقبل ما تعبدونه من الأصنام والأنداد الباطلة.',
        keyWordsMeaning: [{ word: 'لا أعبد', meaning: 'أبرأ من عبادة ما تعبدون' }],
      },
      {
        numberInSurah: 3,
        text: 'وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ',
        juz: 30,
        tafsir: 'ولستم عابدين الإله الحق الذي أعبده وأوحده سبحانه.',
        keyWordsMeaning: [{ word: 'ما أعبد', meaning: 'الله وحده لا شريك له' }],
      },
      {
        numberInSurah: 4,
        text: 'وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ',
        juz: 30,
        tafsir: 'ولا أنا بفاعل عبادتكم الفاسدة المبنية على الشرك في أي وقت.',
        keyWordsMeaning: [{ word: 'عابد ما عبدتم', meaning: 'متبع لطريقتكم الشركية' }],
      },
      {
        numberInSurah: 5,
        text: 'وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ',
        juz: 30,
        tafsir: 'ولا أنتم عابدون معبودي الحق ما دمتم مصرين على الشرك.',
        keyWordsMeaning: [{ word: 'عابدون', meaning: 'مخلصين العبادة لله' }],
      },
      {
        numberInSurah: 6,
        text: 'لَكُمْ دِينُكُمْ وَلِيَ دِينِ',
        juz: 30,
        tafsir:
          'لكم شرككم وباطلكم الذي اخترتموه وجزاؤه، ولي توحيدي وإيماني الذي هداني ربي إليه وجزاؤه الجنة.',
        keyWordsMeaning: [
          { word: 'لكم دينكم', meaning: 'باطلكم وشرككم' },
          { word: 'ولي دين', meaning: 'دين التوحيد الخالص لله' },
        ],
      },
    ],
  },
  97: {
    number: 97,
    name: 'القدر',
    englishName: 'Al-Qadr',
    revelationType: 'مكية',
    numberOfAyahs: 5,
    juzStart: 30,
    pageStart: 598,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ',
        juz: 30,
        tafsir:
          'إنا ابتدأنا إنزال القرآن الكريم جملة واحدة من اللوح المحفوظ إلى السماء الدنيا في ليلة القدر من شهر رمضان.',
        keyWordsMeaning: [
          { word: 'ليلة القدر', meaning: 'ليلة الشرف والعظمة وتقدير الأرزاق والآجال' },
        ],
      },
      {
        numberInSurah: 2,
        text: 'وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ',
        juz: 30,
        tafsir: 'وما أعلمك أيها النبي ما شأن هذه الليلة العظيمة ومقدار فضلها؟',
        keyWordsMeaning: [{ word: 'وما أدراك', meaning: 'تعظيم لشأنها وهيبتها' }],
      },
      {
        numberInSurah: 3,
        text: 'لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ',
        juz: 30,
        tafsir:
          'العمل الصالح والعبادة في هذه الليلة المباركة خير وأفضل من ثواب عبادة ألف شهر ليس فيها ليلة قدر.',
        keyWordsMeaning: [{ word: 'خير من ألف شهر', meaning: 'أفضل من عبادة أكثر من 83 سنة' }],
      },
      {
        numberInSurah: 4,
        text: 'تَنَزَّلُ الْمَلَائِكَةُ وَالرُّوحُ فِيهَا بِإِذْنِ رَبِّهِم مِّن كُلِّ أَمْرٍ',
        juz: 30,
        tafsir:
          'تهبط الملائكة وجبريل عليه السلام في هذه الليلة بإذن الله بكل أمر قضاه وقدره لتلك السنة إلى السنة القابلة.',
        keyWordsMeaning: [{ word: 'الروح', meaning: 'جبريل عليه السلام رئيس الملائكة' }],
      },
      {
        numberInSurah: 5,
        text: 'سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ',
        juz: 30,
        tafsir: 'أمن وسلام وخير وبركة كلها للمؤمنين حتى طلوع الفجر وانقضاء الليل.',
        keyWordsMeaning: [{ word: 'سلام هي', meaning: 'أمان وطمأنينة لا شر فيها' }],
      },
    ],
  },
  94: {
    number: 94,
    name: 'الشرح',
    englishName: 'Ash-Sharh',
    revelationType: 'مكية',
    numberOfAyahs: 8,
    juzStart: 30,
    pageStart: 596,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ',
        juz: 30,
        tafsir: 'ألم نفسح لك صدرك وننوره بالحكمة والنبوة واليقين يا محمد؟',
        keyWordsMeaning: [
          { word: 'نشرح لك صدرك', meaning: 'نفتحه ونوسعه بالنور والإيمان والهداية' },
        ],
      },
      {
        numberInSurah: 2,
        text: 'وَوَضَعْنَا عَنكَ وِزْرَكَ',
        juz: 30,
        tafsir: 'وحططنا وخففنا عنك حملك الثقيل الذي كان يثقل كاهلك.',
        keyWordsMeaning: [{ word: 'وزرَك', meaning: 'حملك الثقيل وأعباء الرسالة والهموم' }],
      },
      {
        numberInSurah: 3,
        text: 'الَّذِي أَنقَضَ ظَهْرَكَ',
        juz: 30,
        tafsir: 'الذي أثقل ظهرك حتى كاد أن ينقضه ويكسره من ثقله.',
        keyWordsMeaning: [{ word: 'أنقض ظهرك', meaning: 'أثقله حتى أسمع نقيضه (صوته)' }],
      },
      {
        numberInSurah: 4,
        text: 'وَرَفَعْنَا لَكَ ذِكْرَكَ',
        juz: 30,
        tafsir: 'وجعلنا اسمك مقروناً باسم الله في الشهادة والأذان والخطب وذكرك عالياً في الخافقين.',
        keyWordsMeaning: [
          { word: 'رفعنا لك ذكرك', meaning: 'أعلينا منزلتك وشرفك في الدنيا والآخرة' },
        ],
      },
      {
        numberInSurah: 5,
        text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا',
        juz: 30,
        tafsir: 'فإن مع كل ضيق وشدة فرجاً وسهولة وتيسيراً قريباً.',
        keyWordsMeaning: [
          { word: 'العسر', meaning: 'الشدة والضيق' },
          { word: 'يسراً', meaning: 'فرجة وتيسيراً' },
        ],
      },
      {
        numberInSurah: 6,
        text: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
        juz: 30,
        tafsir: 'تأكيد ووعد من الله تعالى أن اليسر ملازم للعسر ولن يغلب عسر يسرين.',
        keyWordsMeaning: [{ word: 'إن مع العسر يسراً', meaning: 'بشارة عظيمة بتفريج الكرب' }],
      },
      {
        numberInSurah: 7,
        text: 'فَإِذَا فَرَغْتَ فَانصَبْ',
        juz: 30,
        tafsir: 'فإذا فرغت من أعمالك وأمور دنياك فاجتهد وأتعب نفسك في عبادة ربك وطاعته.',
        keyWordsMeaning: [{ word: 'فانصب', meaning: 'أتعب نفسك واجتهد في العبادة والدعاء' }],
      },
      {
        numberInSurah: 8,
        text: 'وَإِلَىٰ رَبِّكَ فَارْغَب',
        juz: 30,
        tafsir: 'وإلى ربك وحده فوجه رغبتك ورجاءك وتضرعك وتوكلك.',
        keyWordsMeaning: [{ word: 'فارغب', meaning: 'اطلب ما عنده من الخير والمثوبة وأخلص له' }],
      },
    ],
  },
  93: {
    number: 93,
    name: 'الضحى',
    englishName: 'Ad-Duhaa',
    revelationType: 'مكية',
    numberOfAyahs: 11,
    juzStart: 30,
    pageStart: 596,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'وَالضُّحَىٰ',
        juz: 30,
        tafsir: 'أقسم الله تعالى بوقت الضحى وارتفاع الشمس وضياء نورها.',
        keyWordsMeaning: [{ word: 'الضحى', meaning: 'وقت ارتفاع الشمس أول النهار' }],
      },
      {
        numberInSurah: 2,
        text: 'وَاللَّيْلِ إِذَا سَجَىٰ',
        juz: 30,
        tafsir: 'وأقسم بالليل إذا سكن واشتد ظلامه وغطى الكون.',
        keyWordsMeaning: [{ word: 'سجى', meaning: 'سكن واشتد ظلامه وهدأ' }],
      },
      {
        numberInSurah: 3,
        text: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ',
        juz: 30,
        tafsir: 'ما تركك ربك يا محمد وما أبغضك منذ اصطفاك.',
        keyWordsMeaning: [
          { word: 'ما ودعك', meaning: 'ما تركك ولا تخلى عنك' },
          { word: 'وما قلى', meaning: 'وما أبغضك وكرهك' },
        ],
      },
      {
        numberInSurah: 4,
        text: 'وَلَلْآخِرَةُ خَيْرٌ لَّكَ مِنَ الْأُولَىٰ',
        juz: 30,
        tafsir: 'وللدار الآخرة وما أعده الله لك فيها خير وأعظم من الدنيا وما فيها.',
        keyWordsMeaning: [{ word: 'الآخرة', meaning: 'دار النعيم المقيم' }],
      },
      {
        numberInSurah: 5,
        text: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
        juz: 30,
        tafsir: 'ولسوف يمنحك ربك من أصناف الكرامات والشفاعة والأجر حتى ترضى.',
        keyWordsMeaning: [{ word: 'فترضى', meaning: 'تنال الرضا التام والسرور الأبدي' }],
      },
      {
        numberInSurah: 6,
        text: 'أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ',
        juz: 30,
        tafsir: 'ألم يجدك طفلاً يتيماً قد مات أبوك فضمك ورعاك وكفاك؟',
        keyWordsMeaning: [{ word: 'فآوى', meaning: 'ضمك ويسر لك من يحضنك ويرعاك' }],
      },
      {
        numberInSurah: 7,
        text: 'وَوَجَدَكَ ضَالًّا فَهَدَىٰ',
        juz: 30,
        tafsir: 'ووجدك غافلاً عما يراد بك من أمر النبوة والشريعة فهداك وعلمك ما لم تكن تعلم.',
        keyWordsMeaning: [{ word: 'فهدى', meaning: 'دلك على الحق والوحي والإيمان' }],
      },
      {
        numberInSurah: 8,
        text: 'وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ',
        juz: 30,
        tafsir: 'ووجدك فقيراً ذا عيال فأغناك بما أفاء عليك ورزقك القناعة.',
        keyWordsMeaning: [
          { word: 'عائلاً', meaning: 'فقيراً محتاجاً' },
          { word: 'فأغنى', meaning: 'رزقك وكفاك برحمته' },
        ],
      },
      {
        numberInSurah: 9,
        text: 'فَأَمَّا الْيَتِيمَ فَلَا تَقْهَرْ',
        juz: 30,
        tafsir: 'فأما اليتيـم فلا تظلمه ولا تسء معاملته بل أحسن إليه وعامله برفق.',
        keyWordsMeaning: [{ word: 'فلا تقهر', meaning: 'لا تذله ولا تغلظ عليه' }],
      },
      {
        numberInSurah: 10,
        text: 'وَأَمَّا السَّائِلَ فَلَا تَنْهَرْ',
        juz: 30,
        tafsir: 'وأما من يسألك حاجة أو علماً فلا تزجره ولا تطرده بل رده بمعروف ورفق.',
        keyWordsMeaning: [{ word: 'فلا تنهر', meaning: 'لا تزجره ولا تخاطبه بغلظة' }],
      },
      {
        numberInSurah: 11,
        text: 'وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ',
        juz: 30,
        tafsir: 'وأما بنعم ربك الدينية والدنيوية فأظهر شكرها وتحدث بها اعترافاً بفضله.',
        keyWordsMeaning: [{ word: 'فحدث', meaning: 'اذكرها شكراً واعترافاً بفضل الله' }],
      },
    ],
  },
  67: {
    number: 67,
    name: 'الملك',
    englishName: 'Al-Mulk',
    revelationType: 'مكية',
    numberOfAyahs: 30,
    juzStart: 29,
    pageStart: 562,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
        juz: 29,
        tafsir:
          'تعاظم وتكاثر خير الله وبركته، الذي بيده مقاليد الملك والسلطان والتصرف في الكون كله.',
        keyWordsMeaning: [
          { word: 'تبارك', meaning: 'تعاظم وكثر خيره ودام فضله' },
          { word: 'بيده الملك', meaning: 'له السلطان والتصرف المطلق' },
        ],
      },
      {
        numberInSurah: 2,
        text: 'الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ الْعَزِيزُ الْغَفُورُ',
        juz: 29,
        tafsir:
          'الذي أوجد الموت والحياة ليختبركم في هذه الدنيا: أيكم أخلص لله في عمله وأصوبه على شريعته.',
        keyWordsMeaning: [
          { word: 'ليبلوكم', meaning: 'ليختبركم ويمتحنكم' },
          { word: 'أحسن عملاً', meaning: 'أخلصه وأصوبه' },
        ],
      },
      {
        numberInSurah: 3,
        text: 'الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ ۖ فَارْجِعِ الْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍ',
        juz: 29,
        tafsir:
          'الذي خلق سبع سماوات بعضها فوق بعض، لا تشاهد في خلق الرحمن أي خلل أو عيب، فرد كرتك بالنظر هل ترى شقوقاً وتصدعات؟',
        keyWordsMeaning: [
          { word: 'طباقاً', meaning: 'بعضها فوق بعض' },
          { word: 'فطور', meaning: 'شقوق وصدوع وخلل' },
        ],
      },
      {
        numberInSurah: 4,
        text: 'ثُمَّ ارْجِعِ الْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ الْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ',
        juz: 29,
        tafsir:
          'ثم أعد النظر مرة بعد مرة متأملاً، يرجع إليك بصرك صاغراً ذليلاً وهو كليل من الإعياء دون أن يجد عيباً.',
        keyWordsMeaning: [
          { word: 'خاسئاً', meaning: 'ذليلاً صاغراً لم ير نقصاً' },
          { word: 'حسير', meaning: 'كليل متعب من طول النظر' },
        ],
      },
      {
        numberInSurah: 5,
        text: 'وَلَقَدْ زَيَّنَّا السَّمَاءَ الدُّنْيَا بِمَصَابِيحَ وَجَعَلْنَاهَا رُجُومًا لِّلشَّيَاطِينِ ۖ وَأَعْتَدْنَا لَهُمْ عَذَابَ السَّعِيرِ',
        juz: 29,
        tafsir:
          'ولقد جملنا السماء القريبة بالنجوم المضيئة كالمصابيح، وجعلنا شهباً ترجم الشياطين المسترقين للسمع.',
        keyWordsMeaning: [
          { word: 'بمصابيح', meaning: 'بالكواكب والنجوم المنيرة' },
          { word: 'رجوماً', meaning: 'شهباً محرقات للشياطين' },
        ],
      },
    ],
  },
  87: {
    number: 87,
    name: 'الأعلى',
    englishName: "Al-A'laa",
    revelationType: 'مكية',
    numberOfAyahs: 19,
    juzStart: 30,
    pageStart: 591,
    ayahs: [
      {
        numberInSurah: 1,
        text: 'سَبِّحِ اسْمَ رَبِّكَ الْأَعْلَى',
        juz: 30,
        tafsir: 'نزه وقدس اسم ربك العلي المتعالي عن كل نقص وعيب.',
        keyWordsMeaning: [{ word: 'سبح', meaning: 'نزه وعظم' }],
      },
      {
        numberInSurah: 2,
        text: 'الَّذِي خَلَقَ فَسَوَّىٰ',
        juz: 30,
        tafsir: 'الذي أوجد جميع المخلوقات فأتقن صنعها وبديع خلقها.',
        keyWordsMeaning: [{ word: 'فسوى', meaning: 'أتقن وأحسن خلقه' }],
      },
      {
        numberInSurah: 3,
        text: 'وَالَّذِي قَدَّرَ فَهَدَىٰ',
        juz: 30,
        tafsir: 'والذي قدر لكل مخلوق رزقه وأجله وما يصلحه وهداه لما خلق له.',
        keyWordsMeaning: [{ word: 'فهدى', meaning: 'أرشده لما يصلح معيشته' }],
      },
      {
        numberInSurah: 4,
        text: 'وَالَّذِي أَخْرَجَ الْمَرْعَىٰ',
        juz: 30,
        tafsir: 'والذي أنبت العشب والنبات الأخضر الذي ترعاه الماشية.',
        keyWordsMeaning: [{ word: 'المرعى', meaning: 'النبات الأخضر للرعي' }],
      },
      {
        numberInSurah: 5,
        text: 'فَجَعَلَهُ غُثَاءً أَحْوَىٰ',
        juz: 30,
        tafsir: 'ثم صيره بعد خضرته هشيماً يابساً مسوداً.',
        keyWordsMeaning: [{ word: 'غثاء أحوى', meaning: 'يابساً أسود متغيراً بعد خضرته' }],
      },
      {
        numberInSurah: 6,
        text: 'سَنُقْرِئُكَ فَلَا تَنسَىٰ',
        juz: 30,
        tafsir: 'سنعلمك هذا القرآن ونقرئك إياه بحفظ راسخ فلا تنسى منه شيئاً.',
        keyWordsMeaning: [{ word: 'سنقرئك', meaning: 'نلقنك الوحي بتمكن' }],
      },
      {
        numberInSurah: 7,
        text: 'إِلَّا مَا شَاءَ اللَّهُ ۚ إِنَّهُ يَعْلَمُ الْجَهْرَ وَمَا يَخْفَىٰ',
        juz: 30,
        tafsir: 'إلا ما اقتضت حكمة الله أن ينسخه ويذهب به، إنه يعلم كل ظاهر وخفي.',
        keyWordsMeaning: [{ word: 'الجهر', meaning: 'القول والعمل الظاهر' }],
      },
      {
        numberInSurah: 8,
        text: 'وَنُيَسِّرُكَ لِلْيُسْرَىٰ',
        juz: 30,
        tafsir: 'ونهيئك ونوفقك للطريقة السهلة السمحة في شريعة الإسلام وفي أداء الرسالة.',
        keyWordsMeaning: [{ word: 'لليسرى', meaning: 'للشريعة السمحة السهلة' }],
      },
      {
        numberInSurah: 9,
        text: 'فَذَكِّرْ إِن نَّفَعَتِ الذِّكْرَىٰ',
        juz: 30,
        tafsir: 'فعظ الناس وعلمهم بشرع الله أينما كانت التذكرة مقبولة ونافعة.',
        keyWordsMeaning: [{ word: 'فذكر', meaning: 'فعظ بالقرآن ونبه به' }],
      },
    ],
  },
};

/**
 * In-memory caches for the locally bundled Quran text.
 */
const quranPageCache: Record<string, QuranPageAyah[]> = {};
let fullQuranTextCache: QuranTextAyah[] | null = null;
let fullQuranTextRequest: Promise<QuranTextAyah[]> | null = null;

export interface QuranPageAyah {
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
  juz: number;
}

export interface QuranTextAyah {
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

interface WarshSurahEntry {
  number: number;
  ayahCount: number;
  hasBasmalah: boolean;
  revelation: string;
  ayahs: string[];
  pages: number[];
  juz: number[];
  /** Hafs verse number whose recording covers each Warsh verse. */
  audio: (number | null)[];
}

export interface WarshDocument {
  riwaya: 'warsh';
  nameAr: string;
  totalAyahs: number;
  basmalah: string;
  surahs: WarshSurahEntry[];
}

const WARSH_TEXT_URL = `${import.meta.env.BASE_URL}quran/warsh.json`;

let warshDocumentCache: WarshDocument | null = null;
let warshDocumentRequest: Promise<WarshDocument> | null = null;

export function isWarshTextLoaded(): boolean {
  return warshDocumentCache !== null;
}

/**
 * Validates the generated Warsh file before any of it reaches a screen. The
 * file is built from a checksummed KFGQPC release, so a malformed download
 * means the asset is corrupt, not that the text needs "fixing".
 */
function parseWarshDocument(value: unknown): WarshDocument {
  if (!isRecord(value) || value.riwaya !== 'warsh' || !Array.isArray(value.surahs)) {
    throw new Error('ملف نص رواية ورش غير صالح.');
  }
  if (value.surahs.length !== 114) {
    throw new Error('ملف نص رواية ورش لا يحتوي على 114 سورة.');
  }

  const surahs: WarshSurahEntry[] = [];
  let total = 0;

  for (let index = 0; index < 114; index += 1) {
    const raw = value.surahs[index];
    if (!isRecord(raw) || raw.number !== index + 1) {
      throw new Error(`بيانات السورة ${index + 1} غير صالحة في نص ورش.`);
    }
    const { ayahs, pages, juz, audio } = raw;
    if (
      !Array.isArray(ayahs) ||
      !Array.isArray(pages) ||
      !Array.isArray(juz) ||
      !Array.isArray(audio)
    ) {
      throw new Error(`بيانات السورة ${index + 1} غير مكتملة في نص ورش.`);
    }

    const expected = getSurahMetaForRiwaya('warsh', index + 1).numberOfAyahs;
    if (
      ayahs.length !== expected ||
      pages.length !== expected ||
      juz.length !== expected ||
      audio.length !== expected
    ) {
      throw new Error(`عدد آيات السورة ${index + 1} لا يطابق ترقيم رواية ورش.`);
    }

    const texts: string[] = [];
    const pageNumbers: number[] = [];
    const juzNumbers: number[] = [];
    const audioNumbers: (number | null)[] = [];

    for (let position = 0; position < expected; position += 1) {
      const text = ayahs[position];
      const page = pages[position];
      const juzNumber = juz[position];
      const audioNumber = audio[position];

      if (typeof text !== 'string' || text.trim() === '') {
        throw new Error(`الآية ${index + 1}:${position + 1} فارغة في نص ورش.`);
      }
      if (typeof page !== 'number' || !Number.isInteger(page) || page < 1 || page > 604) {
        throw new Error(`رقم صفحة غير صالح للآية ${index + 1}:${position + 1}.`);
      }
      if (
        typeof juzNumber !== 'number' ||
        !Number.isInteger(juzNumber) ||
        juzNumber < 1 ||
        juzNumber > 30
      ) {
        throw new Error(`رقم جزء غير صالح للآية ${index + 1}:${position + 1}.`);
      }
      if (
        audioNumber !== null &&
        (typeof audioNumber !== 'number' || !Number.isInteger(audioNumber) || audioNumber < 1)
      ) {
        throw new Error(`رقم صوت غير صالح للآية ${index + 1}:${position + 1}.`);
      }

      texts.push(text);
      pageNumbers.push(page);
      juzNumbers.push(juzNumber);
      audioNumbers.push(audioNumber);
    }

    total += expected;
    surahs.push({
      number: index + 1,
      ayahCount: expected,
      hasBasmalah: raw.hasBasmalah === true,
      revelation: typeof raw.revelation === 'string' ? raw.revelation : '',
      ayahs: texts,
      pages: pageNumbers,
      juz: juzNumbers,
      audio: audioNumbers,
    });
  }

  if (total !== WARSH_TOTAL_AYAHS) {
    throw new Error(`نص رواية ورش غير مكتمل: ${total} آية بدل ${WARSH_TOTAL_AYAHS}.`);
  }

  return {
    riwaya: 'warsh',
    nameAr: typeof value.nameAr === 'string' ? value.nameAr : 'ورش عن نافع',
    totalAyahs: total,
    basmalah: typeof value.basmalah === 'string' ? value.basmalah : '',
    surahs,
  };
}

/**
 * Loads the bundled Warsh text once per session. The asset is local (served
 * from `public/quran`), so this does not depend on a Quran API.
 */
export function loadWarshText(): Promise<WarshDocument> {
  if (warshDocumentCache) return Promise.resolve(warshDocumentCache);
  if (warshDocumentRequest) return warshDocumentRequest;

  warshDocumentRequest = fetch(WARSH_TEXT_URL)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`تعذر تحميل نص رواية ورش (${response.status}).`);
      }
      const document = parseWarshDocument((await response.json()) as unknown);
      warshDocumentCache = document;
      return document;
    })
    .catch((error: unknown) => {
      warshDocumentRequest = null;
      throw error;
    });

  return warshDocumentRequest;
}

async function getWarshSurah(surahNumber: number): Promise<Surah> {
  const meta = getSurahMetaForRiwaya('warsh', surahNumber);
  const document = await loadWarshText();
  const entry = document.surahs[surahNumber - 1];
  if (!entry) throw new Error(`السورة ${surahNumber} غير موجودة في نص رواية ورش.`);

  return {
    number: meta.number,
    name: meta.name,
    englishName: meta.englishName,
    revelationType: meta.revelationType,
    numberOfAyahs: meta.numberOfAyahs,
    juzStart: meta.juzStart,
    pageStart: meta.pageStart,
    basmalah: meta.standaloneBasmalah ?? undefined,
    ayahs: entry.ayahs.map((text, index) => ({
      numberInSurah: index + 1,
      text,
      juz: entry.juz[index],
      page: entry.pages[index],
      audioAyahNumber: entry.audio[index] ?? index + 1,
    })),
  };
}

async function getWarshQuranTextAyahs(): Promise<QuranTextAyah[]> {
  const document = await loadWarshText();
  return document.surahs.flatMap((entry) => {
    const meta = getSurahMetaForRiwaya('warsh', entry.number);
    return entry.ayahs.map((text, index) => ({
      surahNumber: entry.number,
      surahName: meta.name,
      numberInSurah: index + 1,
      text,
    }));
  });
}

interface HafsSurahEntry {
  number: number;
  ayahCount: number;
  ayahs: string[];
  pages: number[];
  juz: number[];
}

export interface HafsDocument {
  riwaya: 'hafs';
  nameAr: string;
  totalAyahs: number;
  surahs: HafsSurahEntry[];
}

const HAFS_TEXT_URL = `${import.meta.env.BASE_URL}quran/hafs.json`;

let hafsDocumentCache: HafsDocument | null = null;
let hafsDocumentRequest: Promise<HafsDocument> | null = null;

export function isHafsTextLoaded(): boolean {
  return hafsDocumentCache !== null;
}

/**
 * Validates the generated Hafs file before any of it reaches a screen. The file
 * is built once by `scripts/build-hafs-data.mjs`, so a malformed download means
 * the asset is corrupt, not that the text needs "fixing".
 */
function parseHafsDocument(value: unknown): HafsDocument {
  if (!isRecord(value) || value.riwaya !== 'hafs' || !Array.isArray(value.surahs)) {
    throw new Error('ملف نص رواية حفص غير صالح.');
  }
  if (value.surahs.length !== 114) {
    throw new Error('ملف نص رواية حفص لا يحتوي على 114 سورة.');
  }

  const expectedTotal = getRiwayahTotalAyahs('hafs');
  const surahs: HafsSurahEntry[] = [];
  let total = 0;

  for (let index = 0; index < 114; index += 1) {
    const raw = value.surahs[index];
    if (!isRecord(raw) || raw.number !== index + 1) {
      throw new Error(`بيانات السورة ${index + 1} غير صالحة في نص حفص.`);
    }
    const { ayahs, pages, juz } = raw;
    if (!Array.isArray(ayahs) || !Array.isArray(pages) || !Array.isArray(juz)) {
      throw new Error(`بيانات السورة ${index + 1} غير مكتملة في نص حفص.`);
    }

    const expected = getSurahMetaForRiwaya('hafs', index + 1).numberOfAyahs;
    if (ayahs.length !== expected || pages.length !== expected || juz.length !== expected) {
      throw new Error(`عدد آيات السورة ${index + 1} لا يطابق ترقيم رواية حفص.`);
    }

    const texts: string[] = [];
    const pageNumbers: number[] = [];
    const juzNumbers: number[] = [];

    for (let position = 0; position < expected; position += 1) {
      const text = ayahs[position];
      const page = pages[position];
      const juzNumber = juz[position];

      if (typeof text !== 'string' || text.trim() === '') {
        throw new Error(`الآية ${index + 1}:${position + 1} فارغة في نص حفص.`);
      }
      if (typeof page !== 'number' || !Number.isInteger(page) || page < 1 || page > 604) {
        throw new Error(`رقم صفحة غير صالح للآية ${index + 1}:${position + 1}.`);
      }
      if (
        typeof juzNumber !== 'number' ||
        !Number.isInteger(juzNumber) ||
        juzNumber < 1 ||
        juzNumber > 30
      ) {
        throw new Error(`رقم جزء غير صالح للآية ${index + 1}:${position + 1}.`);
      }

      texts.push(text);
      pageNumbers.push(page);
      juzNumbers.push(juzNumber);
    }

    total += expected;
    surahs.push({
      number: index + 1,
      ayahCount: expected,
      ayahs: texts,
      pages: pageNumbers,
      juz: juzNumbers,
    });
  }

  if (total !== expectedTotal) {
    throw new Error(`نص رواية حفص غير مكتمل: ${total} آية بدل ${expectedTotal}.`);
  }

  return {
    riwaya: 'hafs',
    nameAr: typeof value.nameAr === 'string' ? value.nameAr : 'حفص عن عاصم',
    totalAyahs: total,
    surahs,
  };
}

/**
 * Loads the bundled Hafs text once per session. The asset is local (served from
 * `public/quran`), so the app never needs a Quran API for its text.
 */
export function loadHafsText(): Promise<HafsDocument> {
  if (hafsDocumentCache) return Promise.resolve(hafsDocumentCache);
  if (hafsDocumentRequest) return hafsDocumentRequest;

  hafsDocumentRequest = fetch(HAFS_TEXT_URL)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`تعذر تحميل نص رواية حفص (${response.status}).`);
      }
      const document = parseHafsDocument((await response.json()) as unknown);
      hafsDocumentCache = document;
      return document;
    })
    .catch((error: unknown) => {
      hafsDocumentRequest = null;
      throw error;
    });

  return hafsDocumentRequest;
}

async function getHafsSurah(surahNumber: number): Promise<Surah> {
  const meta = getSurahMetaForRiwaya('hafs', surahNumber);
  const document = await loadHafsText();
  const entry = document.surahs[surahNumber - 1];
  if (!entry) throw new Error(`السورة ${surahNumber} غير موجودة في نص رواية حفص.`);

  // The bundled tafsir and keyword meanings live in PRELOADED_SURAHS; the text,
  // page and juz always come from the generated asset.
  const preloaded = PRELOADED_SURAHS[surahNumber];

  return {
    number: meta.number,
    name: meta.name,
    englishName: meta.englishName,
    revelationType: meta.revelationType,
    numberOfAyahs: meta.numberOfAyahs,
    juzStart: meta.juzStart,
    pageStart: meta.pageStart,
    ayahs: entry.ayahs.map((text, index) => {
      const extra = preloaded?.ayahs[index];
      return {
        numberInSurah: index + 1,
        text,
        juz: entry.juz[index],
        page: entry.pages[index],
        tafsir: extra?.tafsir,
        keyWordsMeaning: extra?.keyWordsMeaning,
      };
    }),
  };
}

async function getHafsQuranTextAyahs(): Promise<QuranTextAyah[]> {
  const document = await loadHafsText();
  return document.surahs.flatMap((entry) => {
    const meta = getSurahMetaForRiwaya('hafs', entry.number);
    return entry.ayahs.map((text, index) => ({
      surahNumber: entry.number,
      surahName: meta.name,
      numberInSurah: index + 1,
      text,
    }));
  });
}

export async function getAllQuranAyahs(riwaya: Riwaya = 'hafs'): Promise<QuranTextAyah[]> {
  if (riwaya === 'warsh') return getWarshQuranTextAyahs();

  if (fullQuranTextCache) return fullQuranTextCache;
  if (fullQuranTextRequest) return fullQuranTextRequest;

  fullQuranTextRequest = getHafsQuranTextAyahs()
    .then((ayahs) => {
      fullQuranTextCache = ayahs;
      return ayahs;
    })
    .catch((error: unknown) => {
      fullQuranTextRequest = null;
      throw error;
    });

  return fullQuranTextRequest;
}

/**
 * Loads a Surah from the text bundled with the app, for the requested riwayah.
 */
export async function getSurahWithAyahs(
  surahNumber: number,
  riwaya: Riwaya = 'hafs',
): Promise<Surah> {
  if (riwaya === 'warsh') return getWarshSurah(surahNumber);
  return getHafsSurah(surahNumber);
}

export async function getAyahPageNumber(
  surahNumber: number,
  ayahNumber: number,
  riwaya: Riwaya = 'hafs',
): Promise<number> {
  if (riwaya === 'warsh') {
    const document = await loadWarshText();
    const pageNumber = document.surahs[surahNumber - 1]?.pages[ayahNumber - 1];
    if (
      typeof pageNumber !== 'number' ||
      !Number.isInteger(pageNumber) ||
      pageNumber < 1 ||
      pageNumber > 604
    ) {
      throw new Error(`لم يُعثر على رقم صفحة الآية ${ayahNumber} من السورة ${surahNumber}.`);
    }
    return pageNumber;
  }

  const document = await loadHafsText();
  const pageNumber = document.surahs[surahNumber - 1]?.pages[ayahNumber - 1];
  if (
    typeof pageNumber !== 'number' ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > 604
  ) {
    throw new Error(`لم يُعثر على رقم صفحة الآية ${ayahNumber} من السورة ${surahNumber}.`);
  }

  return pageNumber;
}

export async function getQuranPage(
  pageNumber: number,
  riwaya: Riwaya = 'hafs',
): Promise<QuranPageAyah[]> {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
    throw new Error('رقم صفحة المصحف غير صالح.');
  }

  const cacheKey = `${riwaya}:${pageNumber}`;
  if (quranPageCache[cacheKey]) {
    return quranPageCache[cacheKey];
  }

  if (riwaya === 'warsh') {
    const document = await loadWarshText();
    const pageAyahs: QuranPageAyah[] = [];

    for (const entry of document.surahs) {
      const meta = getSurahMetaForRiwaya('warsh', entry.number);
      entry.pages.forEach((page, index) => {
        if (page !== pageNumber) return;
        pageAyahs.push({
          surahNumber: entry.number,
          surahName: meta.name,
          numberInSurah: index + 1,
          text: entry.ayahs[index],
          juz: entry.juz[index],
        });
      });
    }

    if (pageAyahs.length === 0) {
      throw new Error(`لم تُعثر على آيات في صفحة المصحف رقم ${pageNumber}.`);
    }

    quranPageCache[cacheKey] = pageAyahs;
    return pageAyahs;
  }

  const document = await loadHafsText();
  const pageAyahs: QuranPageAyah[] = [];

  for (const entry of document.surahs) {
    const meta = getSurahMetaForRiwaya('hafs', entry.number);
    entry.pages.forEach((page, index) => {
      if (page !== pageNumber) return;
      pageAyahs.push({
        surahNumber: entry.number,
        surahName: meta.name,
        numberInSurah: index + 1,
        text: entry.ayahs[index],
        juz: entry.juz[index],
      });
    });
  }

  if (pageAyahs.length === 0) {
    throw new Error(`لم تُعثر على آيات في صفحة المصحف رقم ${pageNumber}.`);
  }

  quranPageCache[cacheKey] = pageAyahs;
  return pageAyahs;
}

interface TafsirSurahEntry {
  number: number;
  ayahCount: number;
  ayahs: string[];
}

export interface TafsirDocument {
  riwaya: 'hafs';
  edition: string;
  nameAr: string;
  totalAyahs: number;
  surahs: TafsirSurahEntry[];
}

const TAFSIR_URL = `${import.meta.env.BASE_URL}quran/tafsir.json`;

let tafsirDocumentCache: TafsirDocument | null = null;
let tafsirDocumentRequest: Promise<TafsirDocument> | null = null;

/**
 * Validates the generated tafsir file before it reaches any screen. The file
 * is built once by `scripts/build-tafsir-data.mjs`, so a malformed download
 * means the asset is corrupt, not that the tafsir needs "fixing".
 */
function parseTafsirDocument(value: unknown): TafsirDocument {
  if (!isRecord(value) || !Array.isArray(value.surahs)) {
    throw new Error('ملف التفسير غير صالح.');
  }
  if (value.surahs.length !== 114) {
    throw new Error('ملف التفسير لا يحتوي على 114 سورة.');
  }

  const expectedTotal = getRiwayahTotalAyahs('hafs');
  const surahs: TafsirSurahEntry[] = [];
  let total = 0;

  for (let index = 0; index < 114; index += 1) {
    const raw = value.surahs[index];
    if (!isRecord(raw) || raw.number !== index + 1 || !Array.isArray(raw.ayahs)) {
      throw new Error(`بيانات السورة ${index + 1} غير صالحة في ملف التفسير.`);
    }

    const expected = getSurahMetaForRiwaya('hafs', index + 1).numberOfAyahs;
    if (raw.ayahs.length !== expected) {
      throw new Error(`عدد آيات تفسير السورة ${index + 1} لا يطابق ترقيم رواية حفص.`);
    }

    const texts: string[] = [];
    for (let position = 0; position < expected; position += 1) {
      const text = raw.ayahs[position];
      if (typeof text !== 'string' || text.trim() === '') {
        throw new Error(`تفسير الآية ${index + 1}:${position + 1} فارغ.`);
      }
      texts.push(text);
    }

    total += expected;
    surahs.push({ number: index + 1, ayahCount: expected, ayahs: texts });
  }

  if (total !== expectedTotal) {
    throw new Error(`ملف التفسير غير مكتمل: ${total} آية بدل ${expectedTotal}.`);
  }

  return {
    riwaya: 'hafs',
    edition: typeof value.edition === 'string' ? value.edition : 'ar.muyassar',
    nameAr: typeof value.nameAr === 'string' ? value.nameAr : 'التفسير الميسر',
    totalAyahs: total,
    surahs,
  };
}

/**
 * Loads the bundled tafsir once per session. The asset is local (served from
 * `public/quran`), so the app never needs a tafsir API.
 */
export function loadTafsir(): Promise<TafsirDocument> {
  if (tafsirDocumentCache) return Promise.resolve(tafsirDocumentCache);
  if (tafsirDocumentRequest) return tafsirDocumentRequest;

  tafsirDocumentRequest = fetch(TAFSIR_URL)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`تعذر تحميل التفسير (${response.status}).`);
      }
      const document = parseTafsirDocument((await response.json()) as unknown);
      tafsirDocumentCache = document;
      return document;
    })
    .catch((error: unknown) => {
      tafsirDocumentRequest = null;
      throw error;
    });

  return tafsirDocumentRequest;
}

/**
 * يعيد نصّ التفسير الميسّر لآية واحدة بترقيم حفص، أو null إن لم يتوفر.
 */
export async function getAyahTafsir(
  surahNumber: number,
  ayahNumber: number,
): Promise<string | null> {
  const document = await loadTafsir();
  const text = document.surahs[surahNumber - 1]?.ayahs[ayahNumber - 1];
  return typeof text === 'string' && text.trim() !== '' ? text : null;
}

// ═══════════════════════════════════════════════════════════════
// أحكام التجويد — تلوين النص
// ═══════════════════════════════════════════════════════════════

export interface TajweedRule {
  code: string;
  nameAr: string;
  color: string;
}

/** مقطع متتابع من نصّ الآية يحمل حكمًا واحدًا ('' = غير ملوّن). */
export interface TajweedRun {
  code: string;
  length: number;
}

interface TajweedSurahEntry {
  number: number;
  ayahCount: number;
  /** مقاطع مضغوطة بصيغة `<رمز><طول>…`، أو null إذا لم تحوِ الآية أحكامًا. */
  ayahs: (string | null)[];
}

export interface TajweedDocument {
  riwaya: 'hafs';
  edition: string;
  nameAr: string;
  totalAyahs: number;
  legend: TajweedRule[];
  surahs: TajweedSurahEntry[];
}

const TAJWEED_URL = `${import.meta.env.BASE_URL}quran/tajweed.json`;
const TAJWEED_RUN_PATTERN = /^([a-z.]\d+)+$/;

let tajweedDocumentCache: TajweedDocument | null = null;
let tajweedDocumentRequest: Promise<TajweedDocument> | null = null;

/**
 * يفكّ المقاطع المضغوطة إلى أزواج (رمز، طول). الصيغة `<رمز><طول>` حيث الرمز
 * حرف واحد و `.` يعني نصًّا غير ملوّن، والطول عدد عشري.
 */
export function decodeTajweedRuns(packed: string): TajweedRun[] {
  const runs: TajweedRun[] = [];
  let index = 0;

  while (index < packed.length) {
    const code = packed[index];
    index += 1;
    let digits = '';
    while (index < packed.length && packed[index] >= '0' && packed[index] <= '9') {
      digits += packed[index];
      index += 1;
    }
    runs.push({ code: code === '.' ? '' : code, length: Number(digits) });
  }

  return runs;
}

/**
 * Validates the generated tajweed file before it reaches the reader. The asset
 * is built once by `scripts/build-tajweed-data.mjs`; a malformed download means
 * the file is corrupt, not that the rules need fixing.
 */
function parseTajweedDocument(value: unknown): TajweedDocument {
  if (!isRecord(value) || !Array.isArray(value.surahs) || !Array.isArray(value.legend)) {
    throw new Error('ملف أحكام التجويد غير صالح.');
  }
  if (value.surahs.length !== 114) {
    throw new Error('ملف أحكام التجويد لا يحتوي على 114 سورة.');
  }

  const legend: TajweedRule[] = [];
  for (const raw of value.legend) {
    if (
      !isRecord(raw) ||
      typeof raw.code !== 'string' ||
      !/^[a-z]$/.test(raw.code) ||
      typeof raw.nameAr !== 'string' ||
      typeof raw.color !== 'string'
    ) {
      throw new Error('قائمة أحكام التجويد غير صالحة.');
    }
    legend.push({ code: raw.code, nameAr: raw.nameAr, color: raw.color });
  }
  if (legend.length === 0) {
    throw new Error('ملف أحكام التجويد لا يحتوي على أي حكم.');
  }

  const expectedTotal = getRiwayahTotalAyahs('hafs');
  const surahs: TajweedSurahEntry[] = [];
  let total = 0;

  for (let index = 0; index < 114; index += 1) {
    const raw = value.surahs[index];
    if (!isRecord(raw) || raw.number !== index + 1 || !Array.isArray(raw.ayahs)) {
      throw new Error(`بيانات السورة ${index + 1} غير صالحة في ملف أحكام التجويد.`);
    }

    const expected = getSurahMetaForRiwaya('hafs', index + 1).numberOfAyahs;
    if (raw.ayahs.length !== expected) {
      throw new Error(`عدد آيات تجويد السورة ${index + 1} لا يطابق ترقيم رواية حفص.`);
    }

    const ayahs: (string | null)[] = [];
    for (let position = 0; position < expected; position += 1) {
      const packed = raw.ayahs[position];
      if (packed === null || packed === undefined) {
        ayahs.push(null);
        continue;
      }
      if (typeof packed !== 'string' || !TAJWEED_RUN_PATTERN.test(packed)) {
        throw new Error(`مقاطع تجويد الآية ${index + 1}:${position + 1} غير صالحة.`);
      }
      ayahs.push(packed);
    }

    total += expected;
    surahs.push({ number: index + 1, ayahCount: expected, ayahs });
  }

  if (total !== expectedTotal) {
    throw new Error(`ملف أحكام التجويد غير مكتمل: ${total} آية بدل ${expectedTotal}.`);
  }

  return {
    riwaya: 'hafs',
    edition: typeof value.edition === 'string' ? value.edition : 'quran-tajweed',
    nameAr: typeof value.nameAr === 'string' ? value.nameAr : 'أحكام التجويد',
    totalAyahs: total,
    legend,
    surahs,
  };
}

/**
 * Loads the bundled tajweed asset once per session. The colours are drawn over
 * the Hafs text the app already ships, so no network call is needed.
 */
export function loadTajweed(): Promise<TajweedDocument> {
  if (tajweedDocumentCache) return Promise.resolve(tajweedDocumentCache);
  if (tajweedDocumentRequest) return tajweedDocumentRequest;

  tajweedDocumentRequest = fetch(TAJWEED_URL)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`تعذر تحميل أحكام التجويد (${response.status}).`);
      }
      const document = parseTajweedDocument((await response.json()) as unknown);
      tajweedDocumentCache = document;
      return document;
    })
    .catch((error: unknown) => {
      tajweedDocumentRequest = null;
      throw error;
    });

  return tajweedDocumentRequest;
}

/**
 * يعيد مقاطع أحكام التجويد لآية واحدة بترقيم حفص، أو null إن لم تتوفر.
 */
export async function getAyahTajweed(
  surahNumber: number,
  ayahNumber: number,
): Promise<TajweedRun[] | null> {
  const document = await loadTajweed();
  const packed = document.surahs[surahNumber - 1]?.ayahs[ayahNumber - 1];
  return typeof packed === 'string' ? decodeTajweedRuns(packed) : null;
}

export interface JuzStart {
  juz: number;
  /** رقم الصفحة التي يبدأ عندها الجزء في المصحف. */
  page: number;
  surahNumber: number;
  surahName: string;
}

/**
 * يعيد بداية كل جزء (رقم الصفحة والسورة) بمسح النص المحمّل في الذاكرة،
 * لتفادي تحميل كل صفحات المصحف عند بناء قائمة الأجزاء في القارئ.
 */
export async function getJuzStartPages(riwaya: Riwaya = 'hafs'): Promise<JuzStart[]> {
  const document = riwaya === 'warsh' ? await loadWarshText() : await loadHafsText();
  const starts = new Map<number, JuzStart>();

  for (const entry of document.surahs) {
    const meta = getSurahMetaForRiwaya(riwaya, entry.number);
    entry.juz.forEach((juzNumber, index) => {
      if (starts.has(juzNumber)) return;
      starts.set(juzNumber, {
        juz: juzNumber,
        page: entry.pages[index],
        surahNumber: entry.number,
        surahName: meta.name,
      });
    });
  }

  return Array.from(starts.values()).sort((a, b) => a.juz - b.juz);
}
