/**
 * The literature tree (/agac): Azerbaijani literature from the first monuments to today,
 * era by era. Every published author on the site is placed automatically (by years, then by
 * period, then into «El şairləri»); PLACE overrides that where the dates mislead. MISSING lists
 * authors and texts the site does not have yet, GAPS what is missing of authors it does have.
 * The selection of missing names is editorial: a reader's map, not a bibliography.
 */

export type L = { az: string; ru: string; en: string };
export type EraKey =
  | 'early' | 'golden' | 'sufi' | 'safavid' | 'khanates' | 'enlightenment'
  | 'mollanasreddin' | 'soviet' | 'emigration' | 'south' | 'thaw' | 'independence';
export type BranchKey =
  | 'folk' | 'monuments' | 'arabic' | 'persian' | 'poetry' | 'masnavi' | 'asiq' | 'elsairleri'
  | 'prose' | 'satire' | 'chronicles' | 'russian' | 'children';

export interface Era {
  key: EraKey;
  /** Shown on the trunk */
  when: string;
  /** Floruit years that fall here; side eras (emigration, south) are reached only by PLACE */
  until?: number;
  title: L;
  gist: L;
}

export const ERAS: Era[] = [
  { key: 'early', when: '— 1000', until: 1000,
    title: { az: 'Köklər: şifahi dastan və ilk yazılar', ru: 'Корни: устный эпос и первые письмена', en: 'Roots: oral epic and the first writing' },
    gist: { az: 'Oğuz dastanı, Alban salnaməsi, xilafət dövrünün ərəbdilli şairləri.', ru: 'Огузский эпос, албанская хроника, арабоязычные поэты эпохи халифата.', en: 'Oghuz epic, the Caucasian Albanian chronicle, Arabic-language poets of the caliphate.' } },
  { key: 'golden', when: '1000 — 1250', until: 1250,
    title: { az: 'Qızıl dövr: Gəncə, Şirvan, Təbriz', ru: 'Золотой век: Гянджа, Ширван, Тебриз', en: 'The golden age: Ganja, Shirvan, Tabriz' },
    gist: { az: 'Fars dilində saray və sufi poeziyası, Nizaminin «Xəmsə»si.', ru: 'Придворная и суфийская поэзия на персидском, «Хамсе» Низами.', en: 'Persian-language court and Sufi poetry; Nizami’s Khamsa.' } },
  { key: 'sufi', when: '1250 — 1500', until: 1500,
    title: { az: 'Sufi divanları və türkdilli şeirin yüksəlişi', ru: 'Суфийские диваны и подъём тюркского стиха', en: 'Sufi divans and the rise of Turkic verse' },
    gist: { az: 'Hürufilik, ilk böyük türkdilli divanlar, Qaraqoyunlu və Ağqoyunlu sarayları.', ru: 'Хуруфизм, первые большие тюркские диваны, дворы Кара-Коюнлу и Ак-Коюнлу.', en: 'Hurufism, the first great Turkic divans, the Qara Qoyunlu and Aq Qoyunlu courts.' } },
  { key: 'safavid', when: '1500 — 1700', until: 1700,
    title: { az: 'Səfəvi klassikləri və ilk aşıqlar', ru: 'Сефевидская классика и первые ашуги', en: 'Safavid classics and the first aşıqs' },
    gist: { az: 'Xətainin sarayı, Füzulinin Bağdadı, Saibin İsfahanı; saz şeiri.', ru: 'Двор Хатаи, Багдад Физули, Исфахан Саиба; поэзия саза.', en: 'Xətai’s court, Füzuli’s Baghdad, Saib’s Isfahan; poetry of the saz.' } },
  { key: 'khanates', when: '1700 — 1830', until: 1830,
    title: { az: 'Vaqif və xanlıqlar dövrü', ru: 'Вагиф и эпоха ханств', en: 'Vaqif and the khanates' },
    gist: { az: 'Qoşma yazılı şeirə keçir; Qarabağ, Şəki, Şirvan sarayları; el şairləri.', ru: 'Гошма входит в письменную поэзию; дворы Карабаха, Шеки, Ширвана; народные поэты.', en: 'The qoşma enters written verse; Karabakh, Shaki and Shirvan courts; village poets.' } },
  { key: 'enlightenment', when: '1830 — 1895', until: 1895,
    title: { az: 'Maarifçilik, dram və mətbuat', ru: 'Просвещение, драма и пресса', en: 'Enlightenment, drama and the press' },
    gist: { az: 'Axundzadənin komediyaları, ilk nəsr, «Əkinçi», Şuşa və Şamaxı məclisləri.', ru: 'Комедии Ахундзаде, первая проза, «Экинчи», меджлисы Шуши и Шемахи.', en: 'Axundzadə’s comedies, the first prose, Əkinçi, the literary circles of Shusha and Shamakhi.' } },
  { key: 'mollanasreddin', when: '1895 — 1920', until: 1920,
    title: { az: '«Molla Nəsrəddin», «Füyuzat» və Cümhuriyyət', ru: '«Молла Насреддин», «Фюйузат» и Республика', en: 'Molla Nəsrəddin, Füyuzat and the Republic' },
    gist: { az: 'Satira, romantizm və 1918-ci il Cümhuriyyəti.', ru: 'Сатира, романтизм и Республика 1918 года.', en: 'Satire, romanticism and the 1918 Republic.' } },
  { key: 'soviet', when: '1920 — 1956', until: 1956,
    title: { az: 'Erkən sovet ədəbiyyatı', ru: 'Ранняя советская литература', en: 'Early Soviet literature' },
    gist: { az: 'Cabbarlının teatrı, Vurğun və Müşfiq, 1937-ci il repressiyaları.', ru: 'Театр Джаббарлы, Вургун и Мушфиг, репрессии 1937 года.', en: 'Cabbarlı’s theatre, Vurğun and Müşfiq, the purges of 1937.' } },
  { key: 'emigration', when: '1920 — 1991',
    title: { az: 'Mühacirət', ru: 'Эмиграция', en: 'Emigration' },
    gist: { az: 'İstanbul, Paris, Münhen: vətəndən kənarda yazanlar.', ru: 'Стамбул, Париж, Мюнхен: писавшие вдали от родины.', en: 'Istanbul, Paris, Munich: writers in exile.' } },
  { key: 'south', when: 'XX əsr',
    title: { az: 'Cənubi Azərbaycan', ru: 'Южный Азербайджан', en: 'Southern Azerbaijan' },
    gist: { az: 'Təbrizdən azərbaycanca və farsca şeir: senzura altında və 1945–46-cı illərin Milli hökuməti dövründə.', ru: 'Поэзия на азербайджанском и персидском из Тебриза: под цензурой и при Национальном правительстве 1945–46 гг.', en: 'Poetry in Azerbaijani and Persian from Tabriz, under censorship and the 1945–46 National Government.' } },
  { key: 'thaw', when: '1956 — 1991', until: 1991,
    title: { az: '«Altmışıncılar» və gec sovet dövrü', ru: '«Шестидесятники» и поздний советский период', en: 'The sixties generation and late Soviet years' },
    gist: { az: 'Lirikanın yenilənməsi, psixoloji nəsr, rusdilli Azərbaycan yazıçıları.', ru: 'Обновление лирики, психологическая проза, азербайджанские писатели на русском.', en: 'Lyric renewal, psychological prose, Azerbaijani writers in Russian.' } },
  { key: 'independence', when: '1991 — 2026',
    title: { az: 'Müstəqillik', ru: 'Независимость', en: 'Independence' },
    gist: { az: 'Qarabağ müharibəsi, postmodern nəsr, yeni poeziya. Müəlliflərin çoxu sağdır.', ru: 'Карабахская война, постмодернистская проза, новая поэзия. Большинство авторов живы.', en: 'The Karabakh war, postmodern prose, new poetry. Most authors are living.' } },
];

export const BRANCHES: Record<BranchKey, L> = {
  folk: { az: 'Xalq ədəbiyyatı', ru: 'Народное творчество', en: 'Folk literature' },
  monuments: { az: 'Abidələr və salnamələr', ru: 'Памятники и хроники', en: 'Monuments and chronicles' },
  arabic: { az: 'Ərəb dilində', ru: 'На арабском', en: 'In Arabic' },
  persian: { az: 'Fars dilində', ru: 'На персидском', en: 'In Persian' },
  poetry: { az: 'Poeziya', ru: 'Поэзия', en: 'Poetry' },
  masnavi: { az: 'Məsnəvi və poemalar', ru: 'Месневи и поэмы', en: 'Masnavis and long poems' },
  asiq: { az: 'Aşıqlar', ru: 'Ашуги', en: 'Aşıqs' },
  elsairleri: { az: '«El şairləri» (XVII–XIX əsrlər)', ru: '«Народные поэты» (XVII–XIX вв.)', en: '«El şairləri», village poets (17th–19th c.)' },
  prose: { az: 'Nəsr və dram', ru: 'Проза и драма', en: 'Prose and drama' },
  satire: { az: 'Satira', ru: 'Сатира', en: 'Satire' },
  chronicles: { az: 'Tarixnamələr', ru: 'Хроники', en: 'Chronicles' },
  russian: { az: 'Rus dilində', ru: 'На русском', en: 'In Russian' },
  children: { az: 'Uşaq ədəbiyyatı', ru: 'Детская литература', en: 'Children’s literature' },
};

/** Order branches appear in within an era */
export const BRANCH_ORDER: BranchKey[] = [
  'folk', 'monuments', 'poetry', 'masnavi', 'persian', 'arabic', 'satire', 'prose', 'children', 'russian', 'asiq', 'chronicles', 'elsairleri',
];

/** Placement by slug where years or defaults would put an author in the wrong place */
export const PLACE: Record<string, { era?: EraKey; branch?: BranchKey }> = {
  xalq: { era: 'early', branch: 'folk' },
  'orxon-yenisey': { era: 'early', branch: 'monuments' },
  'musa-kalankatli': { era: 'early', branch: 'monuments' },
  'essar-tebrizi': { branch: 'masnavi' },
  'arif-erdebili': { era: 'sufi', branch: 'masnavi' },
  xelili: { era: 'sufi', branch: 'masnavi' },
  'xetai-tebrizi': { era: 'sufi', branch: 'masnavi' },
  'mirze-kazim-bey': { era: 'enlightenment', branch: 'prose' },
  'semed-agaoglu': { era: 'emigration', branch: 'prose' },
  'qesem-isabeyli': { branch: 'children' },
  'sevinc-nuruqizi': { branch: 'children' },
  'sems-tebrizi': { era: 'golden', branch: 'persian' },
  'fezlullah-neimi': { era: 'sufi', branch: 'persian' },
  'seyid-yehya-bakuvi': { era: 'sufi', branch: 'persian' },
  'hesen-bey-zerdabi': { era: 'enlightenment', branch: 'prose' },
  'reziyye-gencevi': { era: 'golden', branch: 'persian' },
  'yusif-ziya-talibzade': { era: 'mollanasreddin', branch: 'prose' },
  'elisa-nicat': { era: 'thaw', branch: 'prose' },
  'kerim-mesrutechi-sonmez': { era: 'south', branch: 'poetry' },
  'yusif-meddah': { era: 'sufi', branch: 'masnavi' },
  'cefer-xendan': { era: 'soviet', branch: 'poetry' },
  'hacibaba-nezerli': { era: 'soviet', branch: 'prose' },
  'imran-qasimov': { era: 'thaw', branch: 'prose' },
  'hesen-seyidbeyli': { era: 'thaw', branch: 'prose' },
  'aqsin-babayev': { era: 'thaw', branch: 'prose' },
  'adil-babayev': { era: 'soviet', branch: 'poetry' },
  koroglu: { era: 'safavid', branch: 'folk' },
  'rehmeti-tebrizi': { era: 'safavid', branch: 'persian' },
  'nese-tebrizi': { era: 'khanates', branch: 'poetry' },
  'ugurlu-xan-musahib': { era: 'safavid', branch: 'poetry' },
  'molla-ibrahimxelil-dodui': { era: 'enlightenment', branch: 'poetry' },
  'melik-bey-avci': { era: 'safavid', branch: 'poetry' },
  'vaiz-qezvini': { era: 'safavid', branch: 'poetry' },
  'movci-eheri': { era: 'safavid', branch: 'poetry' },
  'vehid-qezvini': { era: 'safavid', branch: 'poetry' },
  'qeribi': { era: 'safavid', branch: 'poetry' },
  'ibrahim-mirze-cahi': { era: 'safavid', branch: 'poetry' },
  'hidayet': { era: 'sufi', branch: 'poetry' },
  'hamidi': { era: 'sufi', branch: 'poetry' },
  'sahi': { era: 'safavid', branch: 'poetry' },
  'xelife-tebrizi': { era: 'safavid', branch: 'poetry' },
  'sakir-sirvani': { era: 'khanates', branch: 'poetry' },
  'baba-sirvani': { era: 'khanates', branch: 'poetry' },
  'sekili-nebi': { era: 'khanates', branch: 'poetry' },
  'mesud-ibn-namdar': { era: 'golden', branch: 'arabic' },
  'devdek': { era: 'early', branch: 'monuments' },
  'mensur-tebrizi': { era: 'golden', branch: 'arabic' },
  'iskafi-zencani': { era: 'golden', branch: 'arabic' },
  'xettat-nizami-tebrizi': { era: 'golden', branch: 'arabic' },
  'omer-genci': { era: 'golden', branch: 'arabic' },
  'huseyn-tebrizi': { era: 'golden', branch: 'arabic' },
  'hilal-zencani': { era: 'golden', branch: 'arabic' },
  'eli-tebrizi': { era: 'golden', branch: 'arabic' },
  'xetibi-urmevi': { era: 'golden', branch: 'arabic' },
  'sems-esed-gencevi': { era: 'golden', branch: 'persian' },
  'eziz-sirvani': { era: 'golden', branch: 'persian' },
  'seref-saleh-beyleqani': { era: 'golden', branch: 'persian' },
  'cemal-xelil-sirvani': { era: 'golden', branch: 'persian' },
  'necib-gencevi': { era: 'golden', branch: 'persian' },
  'cemal-haci-sirvani': { era: 'golden', branch: 'persian' },
  'kemal-maragayi': { era: 'golden', branch: 'persian' },
  'burhan-gencevi': { era: 'golden', branch: 'persian' },
  'sems-ilyas-gencevi': { era: 'golden', branch: 'persian' },
  'resid-sirvani': { era: 'golden', branch: 'persian' },
  'bextiyar-sirvani': { era: 'golden', branch: 'persian' },
  'muhezzebeddin-sirvani': { era: 'golden', branch: 'persian' },
  'hemid-gencevi': { era: 'golden', branch: 'persian' },
  'eyani-gencevi': { era: 'golden', branch: 'persian' },
  'sihab-kagezi': { era: 'golden', branch: 'persian' },
  'rukneddin-xoyi': { era: 'golden', branch: 'persian' },
  'sems-sucasi': { era: 'golden', branch: 'persian' },
  'sedr-zencani': { era: 'golden', branch: 'persian' },
  'zeki-maragayi': { era: 'golden', branch: 'persian' },
  'sed-gencevi': { era: 'golden', branch: 'persian' },
  'ebdulaziz-gencevi': { era: 'golden', branch: 'persian' },
  'qutb-eheri': { era: 'golden', branch: 'persian' },
  'sihab-gencevi': { era: 'golden', branch: 'persian' },
  'sems-eqte-beyleqani': { era: 'golden', branch: 'persian' },
  'sefi-sirvani': { era: 'golden', branch: 'persian' },
  'hemid-sirvani': { era: 'golden', branch: 'persian' },
  'cemal-gencevi': { era: 'golden', branch: 'persian' },
  'osman-maragayi': { era: 'golden', branch: 'persian' },
  'fexr-maragayi': { era: 'golden', branch: 'persian' },
  'sededdin-lecami': { era: 'golden', branch: 'persian' },
  'ibn-xetib-gencevi': { era: 'golden', branch: 'persian' },
  'kemaleddin-ebheri': { era: 'golden', branch: 'persian' },
  'kemal-ibn-eziz': { era: 'golden', branch: 'persian' },
  'zeki-ekkaf': { era: 'golden', branch: 'persian' },
  'necm-gencevi': { era: 'golden', branch: 'persian' },
  'muxteser-gencevi': { era: 'golden', branch: 'persian' },
  'fexr-gencevi': { era: 'golden', branch: 'persian' },
  'imad-gencevi': { era: 'golden', branch: 'persian' },
  'nesir-gencevi': { era: 'golden', branch: 'persian' },
  'resid-gencevi': { era: 'golden', branch: 'persian' },
  'rezi-gencevi': { era: 'golden', branch: 'persian' },
  'sems-omer-gencevi': { era: 'golden', branch: 'persian' },
  'gence-xetibinin-qizi': { era: 'golden', branch: 'persian' },
  'beha-sirvani': { era: 'golden', branch: 'persian' },
  'teflisi-sirvani': { era: 'golden', branch: 'persian' },
  'imad-sirvani': { era: 'golden', branch: 'persian' },
  'seid-sirvani': { era: 'golden', branch: 'persian' },
  'edib-ebubekr-sirvani': { era: 'golden', branch: 'persian' },
  'nefis-sirvani': { era: 'golden', branch: 'persian' },
  'feriburz-iii': { era: 'golden', branch: 'persian' },
  'muqerreb-bakuyi': { era: 'golden', branch: 'persian' },
  'derbend-qazisinin-oglu': { era: 'golden', branch: 'persian' },
  'hemd-simger': { era: 'golden', branch: 'persian' },
  'bedi-beyleqani': { era: 'golden', branch: 'persian' },
  'resid-beyleqani': { era: 'golden', branch: 'persian' },
  'sefi-beyleqani': { era: 'golden', branch: 'persian' },
  'yehya-tebrizi': { era: 'golden', branch: 'persian' },
  'muzeffer-tebrizi': { era: 'golden', branch: 'persian' },
  'ebulfezl-tebrizi': { era: 'golden', branch: 'persian' },
  'hemid-tebrizi': { era: 'golden', branch: 'persian' },
  'sain-maragayi': { era: 'golden', branch: 'persian' },
  'seref-maragayi': { era: 'golden', branch: 'persian' },
  'zehireddin-maragayi': { era: 'golden', branch: 'persian' },
  'cemal-xoyi': { era: 'golden', branch: 'persian' },
  'sems-eheri': { era: 'golden', branch: 'persian' },
  'ebubekr-ebheri': { era: 'golden', branch: 'persian' },
  'tac-zencani': { era: 'golden', branch: 'persian' },
  'refi-bekrani-ebheri': { era: 'golden', branch: 'persian' },
  'mehemmed-tebib-erdebili': { era: 'golden', branch: 'persian' },
  'esref-maragayi': { era: 'sufi', branch: 'poetry' },
  'sah-abbas-i': { era: 'safavid', branch: 'poetry' },
  'sah-abbas-ii': { era: 'safavid', branch: 'poetry' },
  'el-sairleri-adsiz': { era: 'khanates', branch: 'elsairleri' },
  'izzeddin-hasanoglu': { era: 'sufi' },
  hemam: { era: 'golden', branch: 'persian' },
  meghribi: { era: 'sufi', branch: 'persian' },
  kisveri: { era: 'sufi' },
  'nitqi-sirvani': { era: 'safavid' },
  meczub: { era: 'safavid' },
  'cuya-tebrizi': { era: 'safavid', branch: 'persian' },
  veravini: { era: 'golden', branch: 'persian' },
  'asiq-qerib': { era: 'safavid', branch: 'asiq' },
  qaracaoglan: { branch: 'asiq' },
  'miskin-abdal': { branch: 'asiq' },
  'xeste-qasim': { era: 'safavid', branch: 'asiq' },
  'sari-asiq': { branch: 'asiq' },
  'coban-mehemmed': { era: 'soviet', branch: 'asiq' },
  'nebi-miskin': { era: 'soviet', branch: 'asiq' },
  'sair-agacan': { era: 'soviet', branch: 'asiq' },
  'sair-ebulfet': { era: 'soviet', branch: 'asiq' },
  'ululu-kerim': { era: 'enlightenment', branch: 'asiq' },
  'corlu-mehemmed': { era: 'mollanasreddin', branch: 'asiq' },
  'sair-aqil': { era: 'soviet', branch: 'asiq' },
  'dexil-maragayi': { era: 'enlightenment', branch: 'poetry' },
  'xaltanli-tagi': { era: 'enlightenment', branch: 'asiq' },
  'sair-aydin': { era: 'enlightenment', branch: 'asiq' },
  'dollu-mustafa': { era: 'enlightenment', branch: 'asiq' },
  'mirze-beyler': { era: 'enlightenment', branch: 'asiq' },
  'sair-ebdulezim': { era: 'soviet', branch: 'asiq' },
  'sair-besir': { era: 'soviet', branch: 'asiq' },
  'asiq-qurban': { era: 'mollanasreddin', branch: 'asiq' },
  'sair-almemmed': { era: 'enlightenment', branch: 'asiq' },
  'asiq-meherrem-alcali': { era: 'enlightenment', branch: 'asiq' },
  'simpirli-sevgili': { era: 'khanates', branch: 'asiq' },
  'derdli-nesib': { era: 'khanates', branch: 'asiq' },
  'asiq-eliqulu-goyce': { era: 'khanates', branch: 'asiq' },
  'asiq-islam-yarpizli': { era: 'soviet', branch: 'asiq' },
  'asiq-talib-dereleyezli': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-xudayar': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-tuccar': { era: 'khanates', branch: 'asiq' },
  'sirekli-hesen': { era: 'khanates', branch: 'asiq' },
  'miskin-hesen': { era: 'soviet', branch: 'asiq' },
  'veli-bozalqanli': { era: 'soviet', branch: 'asiq' },
  'oysuzlu-asiq-semed': { era: 'enlightenment', branch: 'asiq' },
  'asiq-qehreman': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-mesim-beyazidli': { era: 'soviet', branch: 'asiq' },
  'miskin-eli': { era: 'mollanasreddin', branch: 'asiq' },
  'qul-mahmud': { era: 'khanates', branch: 'asiq' },
  'ozan-ibrahim': { era: 'sufi', branch: 'asiq' },
  'asiq-cefer': { era: 'soviet', branch: 'asiq' },
  'asiq-hesenali': { era: 'enlightenment', branch: 'asiq' },
  'asiq-memmedcefer': { era: 'mollanasreddin', branch: 'asiq' },
  'huseyn-nadim-naxcivani': { era: 'mollanasreddin', branch: 'poetry' },
  'asiq-mehdi-xizi': { era: 'soviet', branch: 'asiq' },
  'asiq-sixmirhuseyn': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-zernisan': { era: 'enlightenment', branch: 'asiq' },
  'asiq-eliqulu-xizi': { era: 'khanates', branch: 'asiq' },
  'asiq-ciraqeli': { era: 'enlightenment', branch: 'asiq' },
  'asiq-sedreddin': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-ismi': { era: 'mollanasreddin', branch: 'asiq' },
  'molla-tubunise': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-babas': { era: 'enlightenment', branch: 'asiq' },
  'asiq-mursel': { era: 'enlightenment', branch: 'asiq' },
  'samli-cabbar': { era: 'enlightenment', branch: 'asiq' },
  'isoy-qurbanov': { era: 'soviet', branch: 'asiq' },
  'muxayil-goyceli': { era: 'soviet', branch: 'asiq' },
  'dirili-surxay': { era: 'soviet', branch: 'asiq' },
  'asiq-imanbaxis': { era: 'soviet', branch: 'asiq' },
  'eli-bimar': { era: 'soviet', branch: 'asiq' },
  'ayrim-ehmed': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-qurban-xizi': { era: 'soviet', branch: 'asiq' },
  'asiq-semed': { era: 'khanates', branch: 'asiq' },
  'ordubadli-kerim': { era: 'safavid', branch: 'asiq' },
  'sehriyar-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'asiq-penah-seyfeli': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-eziz': { era: 'enlightenment', branch: 'asiq' },
  'molla-oruc': { era: 'khanates', branch: 'asiq' },
  'molla-eliabbas': { era: 'mollanasreddin', branch: 'poetry' },
  'ozan-heyder': { era: 'sufi', branch: 'asiq' },
  'asiq-adigozel': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-agamemmed': { era: 'enlightenment', branch: 'asiq' },
  'asiq-bibiqulu': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-celil-xizi': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-lele': { era: 'khanates', branch: 'asiq' },
  'asiq-murad-mehemmedoglu': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-meher': { era: 'soviet', branch: 'asiq' },
  'asiq-nureli': { era: 'soviet', branch: 'asiq' },
  'asiq-necefali': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-xankisi': { era: 'mollanasreddin', branch: 'asiq' },
  'asiq-esedulla': { era: 'soviet', branch: 'asiq' },
  'deveci-heyder': { era: 'enlightenment', branch: 'asiq' },
  'geray-musaoglu': { era: 'enlightenment', branch: 'asiq' },
  'kelimullah-musa': { era: 'khanates', branch: 'asiq' },
  'mirze-aslanoglu': { era: 'mollanasreddin', branch: 'asiq' },
  'mehemmed-zulfuqaroglu': { era: 'mollanasreddin', branch: 'asiq' },
  'mesedi-bike': { era: 'mollanasreddin', branch: 'asiq' },
  'selminaz': { era: 'mollanasreddin', branch: 'asiq' },
  'salyanli-velican': { era: 'khanates', branch: 'asiq' },
  'sofu-dede': { era: 'khanates', branch: 'asiq' },
  'yaqub-mustafa-oglu': { era: 'mollanasreddin', branch: 'asiq' },
  'mucrum-kerim': { era: 'enlightenment' },
  neyyir: { era: 'enlightenment', branch: 'persian' },
  bakixanov: { branch: 'prose' },
  sabir: { era: 'mollanasreddin', branch: 'satire' },
  memmedquluzade: { era: 'mollanasreddin', branch: 'satire' },
  haqverdiyev: { branch: 'prose' },
  qemkusar: { branch: 'satire' },
  mocuz: { branch: 'satire' },
  'molla-mehemmed-sefili': { branch: 'satire' },
  nemanzade: { branch: 'prose' },
  kocerli: { era: 'mollanasreddin', branch: 'prose' },
  'resid-efendiyev': { era: 'mollanasreddin', branch: 'prose' },
  huseynzade: { era: 'mollanasreddin' },
  'suleyman-sani': { branch: 'prose' },
  nerimanov: { branch: 'prose' },
  resulzade: { branch: 'prose' },
  hacibeyov: { branch: 'prose' },
  ordubadi: { era: 'soviet', branch: 'prose' },
  saiq: { era: 'mollanasreddin' },
  cemenzeminli: { era: 'soviet', branch: 'prose' },
  vahid: { era: 'soviet' },
  'irec-mirze': { era: 'south', branch: 'persian' },
  'pervin-etisami': { era: 'south', branch: 'persian' },
  'hebib-sahir': { era: 'south' },
  sehriyar: { era: 'south' },
  biriya: { era: 'south' },
  'hekime-billuri': { era: 'south' },
  'tagi-refet': { era: 'south' },
  'cefer-kasif': { era: 'south' },
  'meftun-emini': { era: 'south' },
  ildirim: { era: 'emigration' },
  ummugulsum: { era: 'emigration' },
  fetelibeyli: { era: 'emigration', branch: 'prose' },
  'ilyas-efendiyev': { era: 'thaw' },
  'mirze-ibrahimov': { era: 'soviet' },
  'ismayil-sixli': { era: 'thaw' },
  'zeynal-cabbarzade': { era: 'thaw' },
  'zeynal-xelil': { era: 'thaw' },
  'neriman-hesenzade': { era: 'thaw' },
  'tofiq-bayram': { era: 'thaw' },
  'refiq-zeka-xendan': { era: 'thaw' },
  'sabir-rustemxanli': { era: 'thaw' },
  'eliaga-kurcayli': { era: 'thaw' },
  'huseyn-ibrahimov': { era: 'thaw' },
  'anar': { era: 'thaw' },
  'ekrem-eylisli': { era: 'thaw' },
  'isi-melikzade': { era: 'thaw' },
  'mikayil-rzaquluzade': { branch: 'children' },
  'bayrameli-abbaszade': { branch: 'satire' },
  'ebdulqadir-maragayi': { branch: 'persian' },
  'ehmed-bey-agaoglu': { era: 'emigration' },
  'eli-fitret': { era: 'south' },
  'balas-azeroglu': { era: 'south' },
  'medine-gulgun': { era: 'south' },
  'qulamrza-sebri-tebrizi': { era: 'south' },
  'kamal-abdulla': { era: 'independence' },
  'miskin-veli': { era: 'soviet', branch: 'asiq' },
  'asiq-semsir': { era: 'soviet', branch: 'asiq' },
  'asiq-huseyn-cavan': { era: 'south', branch: 'asiq' },
  'rustem-ibrahimbeyov': { era: 'thaw' },
  'salam-qedirzade': { era: 'thaw' },
  'natiq-resulzade': { era: 'independence' },
  'maqsud-ibrahimbeyov': { era: 'thaw', branch: 'russian' },
  'zahid-xelil': { era: 'thaw', branch: 'children' },
  'mirze-adigozel-bey': { era: 'khanates', branch: 'chronicles' },
  'murtezaqulu-xan-samli': { era: 'safavid', branch: 'poetry' },
  'abdulla-bey-asi': { era: 'enlightenment', branch: 'poetry' },
  'behram-bey-vezirov': { era: 'enlightenment', branch: 'poetry' },
  'abdulla-bey-velizade': { era: 'enlightenment', branch: 'poetry' },
  'mesedi-nesir-lovhi': { era: 'enlightenment', branch: 'poetry' },
  'mesedi-mahmud-bey-vezirov': { era: 'enlightenment', branch: 'poetry' },
  'mir-hesen-aga-mir': { era: 'enlightenment', branch: 'poetry' },
  'kerbelayi-abdulla-canizade': { era: 'khanates', branch: 'poetry' },
  'qenber-gulabli': { era: 'khanates', branch: 'poetry' },
  'yusif-kosa-qarabagi': { era: 'khanates', branch: 'poetry' },
  'mirze-meriz': { era: 'khanates', branch: 'poetry' },
  'mirze-eli-haqverdi-oglu': { era: 'khanates', branch: 'poetry' },
  'mirze-mehdi-bey-saricalli': { era: 'enlightenment', branch: 'poetry' },
  'mirze-hesen-mirze-cefer-oglu': { era: 'khanates', branch: 'poetry' },
  'mirzecan-mededov': { era: 'khanates', branch: 'poetry' },
  'rehim-bey-ugurlu-bey-oglu': { era: 'enlightenment', branch: 'poetry' },
  'esed-bey-vezirov': { era: 'enlightenment', branch: 'poetry' },
  'mirze-ibrahim-seba': { era: 'enlightenment', branch: 'poetry' },
  'mirze-haqverdi-sefa': { era: 'enlightenment', branch: 'poetry' },
  'molla-zeynalabdin-sageri': { era: 'khanates', branch: 'poetry' },
  'mirze-beybaba-fena': { era: 'khanates', branch: 'poetry' },
  'kerbelayi-qulu-yusifi': { era: 'enlightenment', branch: 'poetry' },
  'ibrahim-bey-azer': { era: 'enlightenment', branch: 'poetry' },
  'kerim-bey-vezirov': { era: 'enlightenment', branch: 'poetry' },
  'haci-ebdulmecid-efendi': { era: 'enlightenment', branch: 'poetry' },
  'mirze-mehemmed-katib': { era: 'enlightenment', branch: 'poetry' },
  'abbas-bey-perizade': { era: 'enlightenment', branch: 'poetry' },
  'eli-meded-qurtlar': { era: 'enlightenment', branch: 'poetry' },
  'mehemmedeli-bey-mexfi': { era: 'enlightenment', branch: 'poetry' },
  'xudadad-bey': { era: 'enlightenment', branch: 'poetry' },
  'semed-bey-vezirov': { era: 'enlightenment', branch: 'poetry' },
  'axund-mirze-celal': { era: 'enlightenment', branch: 'poetry' },
  'huseyn-aga-hidayet-oglu': { era: 'enlightenment', branch: 'poetry' },
  'mirze-sadiq-imanxan-oglu': { era: 'enlightenment', branch: 'poetry' },
  'mustafa-bey-behbudov': { era: 'enlightenment', branch: 'poetry' },
  'ebdussemed-bey-asiq': { era: 'enlightenment', branch: 'poetry' },
  'ismayil-bey-daruge': { era: 'enlightenment', branch: 'poetry' },
  'axund-necefqulu-sems-zakir': { era: 'enlightenment', branch: 'poetry' },
  'hesen-bey-hadi-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'mir-ibrahim-mirish': { era: 'enlightenment', branch: 'poetry' },
  'meshedi-cefer-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'mirze-heyder-tebib': { era: 'enlightenment', branch: 'poetry' },
  'molla-suleyman-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'mirze-huseyn-caker': { era: 'enlightenment', branch: 'poetry' },
  'mirze-muxtar': { era: 'enlightenment', branch: 'poetry' },
  'seyid-zeynalabdin-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'molla-saleh-bulbul': { era: 'enlightenment', branch: 'poetry' },
  'kerbelayi-mehemmed-sufi': { era: 'enlightenment', branch: 'poetry' },
  'ebdul-rehzen': { era: 'enlightenment', branch: 'poetry' },
  'eli-aga-cavansir': { era: 'enlightenment', branch: 'poetry' },
  'huseyn-aga-kerim-aga-oglu': { era: 'enlightenment', branch: 'poetry' },
  'baxis-bey-sebur': { era: 'enlightenment', branch: 'poetry' },
  'suleyman-faxir': { era: 'enlightenment', branch: 'poetry' },
  'saki-abdal': { era: 'enlightenment', branch: 'poetry' },
  'meshedi-mehemmed-bulbul': { era: 'enlightenment', branch: 'poetry' },
  'molla-mehemmed-mirze-ehmed-oglu': { era: 'enlightenment', branch: 'poetry' },
  'ibrahim-tahir': { era: 'enlightenment', branch: 'poetry' },
  'hamid-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'isgender-bey-rustembeyov': { era: 'enlightenment', branch: 'poetry' },
  'mehemmed-aga-muctehidzade': { era: 'enlightenment', branch: 'poetry' },
  'zakir-sani': { era: 'enlightenment', branch: 'poetry' },
  'ehmed-bey-xudadad-xan-oglu': { era: 'enlightenment', branch: 'poetry' },
  'ehmed-bey-cavansir': { era: 'enlightenment', branch: 'poetry' },
  'mesedi-esed-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'mirze-sadiq-mirze-letif-oglu': { era: 'enlightenment', branch: 'poetry' },
  'misri-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'nasir-qarabagi': { era: 'enlightenment', branch: 'poetry' },
  'mesedi-huseyn-sail': { era: 'enlightenment', branch: 'poetry' },
  'talib-bey-vezirov': { era: 'enlightenment', branch: 'poetry' },
  'aga-haci-molla-tagizade': { era: 'enlightenment', branch: 'poetry' },
  'mirze-mehemmedhesen': { era: 'enlightenment', branch: 'poetry' },
  'mehemmed-mucrum-lenkerani': { era: 'enlightenment', branch: 'poetry' },
  'mirze-elekber-muheqqir': { era: 'enlightenment', branch: 'poetry' },
  'mirze-mehdi-naci': { era: 'enlightenment', branch: 'poetry' },
  'mehemmed-sefa-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'ebulhesen-vaqif': { era: 'enlightenment', branch: 'poetry' },
  'allahverdi-refi-oglu': { era: 'enlightenment', branch: 'poetry' },
  'asiq-xelil': { era: 'enlightenment', branch: 'poetry' },
  'naci-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'mahmud-aga-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'husiyar-xinisli': { era: 'enlightenment', branch: 'poetry' },
  'asiq-ibrahim-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'haci-necef-bey-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'terrah-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'zikri-sirvani': { era: 'enlightenment', branch: 'poetry' },
  'mehemmed-bagir-xalxali': { era: 'enlightenment', branch: 'poetry' },
  'mirze-eli-asiq': { era: 'enlightenment', branch: 'poetry' },
  'kerbelayi-elekber-safi': { era: 'enlightenment', branch: 'poetry' },
  'xosrov-bey-poladov': { era: 'enlightenment', branch: 'poetry' },
  'meshedi-murteza-rusiyah': { era: 'enlightenment', branch: 'poetry' },
  'molla-ibrahim-allahverdi-oglu': { era: 'enlightenment', branch: 'poetry' },
  'hesen-lele': { era: 'enlightenment', branch: 'poetry' },
  'asef-lenberani': { era: 'enlightenment', branch: 'poetry' },
  'mirze-eli-muherrir': { era: 'enlightenment', branch: 'poetry' },
  'qilman-ilkin': { era: 'soviet', branch: 'prose' },
  'huseyn-abbaszade': { era: 'thaw', branch: 'prose' },
  'hemid-arzulu': { era: 'thaw', branch: 'prose' },
  'salam-sarvan': { era: 'independence', branch: 'poetry' },
  'selim-babullaoglu': { era: 'independence', branch: 'poetry' },
  'tesir-tebrizi': { era: 'safavid', branch: 'poetry' },
  'isa-ismayilzade': { era: 'thaw', branch: 'poetry' },
  'ilyas-tapdiq': { era: 'thaw', branch: 'poetry' },
  'abay-dagli': { era: 'emigration', branch: 'poetry' },
  'seyfeddin-dagli': { era: 'soviet', branch: 'prose' },
  'suleyman-veliyev': { era: 'soviet', branch: 'prose' },
  'sixeli-qurbanov': { era: 'thaw', branch: 'prose' },
  'sabir-azeri': { era: 'thaw', branch: 'prose' },
  'eyyub-abbasov': { era: 'soviet', branch: 'children' },
  'ali-emirli': { era: 'independence', branch: 'prose' },
  'cabbar-mecnunbeyov': { era: 'soviet', branch: 'prose' },
  'cemil-elibeyov': { era: 'thaw', branch: 'prose' },
  'heqiri-tebrizi': { era: 'safavid', branch: 'masnavi' },
  'ebulula-gencevi': { era: 'golden', branch: 'persian' },
  'izzeddin-sirvani': { era: 'golden', branch: 'persian' },
  'fedai-tebrizi': { era: 'safavid', branch: 'masnavi' },
  'yusif-xan': { era: 'safavid', branch: 'poetry' },
  'asiq-abdulla': { era: 'safavid', branch: 'asiq' },
  'zeynalabdin-sirvani': { era: 'khanates', branch: 'prose' },
  'mehdi-seyidzade': { era: 'soviet', branch: 'children' },
  'ehmedi-tebrizi': { era: 'sufi', branch: 'masnavi' },
  besiri: { era: 'safavid', branch: 'poetry' },
  'xetib-tebrizi': { era: 'golden', branch: 'arabic' },
  'baba-kuhi': { era: 'golden', branch: 'persian' },
  'musa-sehevat': { era: 'early', branch: 'arabic' },
  'qivami-gencevi': { era: 'golden', branch: 'persian' },
  'zulfuqar-sirvani': { era: 'golden', branch: 'persian' },
  'sultan-yaqub': { era: 'sufi', branch: 'poetry' },
  'abdulla-sur': { era: 'mollanasreddin', branch: 'prose' },
  'hasim-bey-vezirov': { era: 'mollanasreddin', branch: 'prose' },
  'ismayil-ibn-yesar': { era: 'early', branch: 'arabic' },
  'mehemmed-ibn-beis': { era: 'early', branch: 'arabic' },
  'terzi-efsar': { era: 'safavid', branch: 'poetry' },
  'gulhuseyn-huseynoglu': { era: 'thaw', branch: 'prose' },
  'eleviyye-babayeva': { era: 'soviet', branch: 'prose' },
  'ehmed-cemil': { era: 'soviet', branch: 'poetry' },
  'rafiq-tagi': { era: 'independence', branch: 'prose' },
  'cingiz-huseynov': { era: 'thaw', branch: 'russian' },
  'sabir-ehmedli': { era: 'thaw', branch: 'prose' },
  'tagi-sahbazi-simurq': { era: 'mollanasreddin', branch: 'prose' },
  'mehcur-sirvani': { era: 'khanates', branch: 'poetry' },
  'eli-tude': { era: 'south', branch: 'poetry' },
  'ceyhun-hacibeyli': { era: 'emigration', branch: 'prose' },
  'banin': { era: 'emigration', branch: 'prose' },
  'seyid-huseyn': { era: 'mollanasreddin', branch: 'prose' },
  'semed-behrengi': { era: 'south', branch: 'children' },
  'eli-razi-semcizade': { era: 'mollanasreddin', branch: 'satire' },
  fezli: { branch: 'masnavi' },
  matemi: { era: 'safavid' },
  'mesedi-eyyub-baki': { era: 'enlightenment' },
  mesihi: { branch: 'masnavi' },
  'mir-mehdi-xezani': { branch: 'chronicles' },
  'mirze-bala-memmedzade': { era: 'emigration' },
  'qurban-seid': { era: 'emigration', branch: 'prose' },
  'mirze-baxis-nadim': { era: 'enlightenment', branch: 'satire' },
  'nusret-kesemenli': { era: 'thaw' },
  'qul-qarani': { branch: 'asiq' },
  'sayat-nova': { branch: 'asiq' },
  'xeyyat-mirze': { era: 'mollanasreddin', branch: 'asiq' },
  'qemerbeyim-seyda': { era: 'mollanasreddin' },
};

/** What is still missing of an author the site has: titles, shown after "Not yet on the site" */
export const GAPS: Record<string, string> = {
  talibov: '«Kitabi-Əhməd»in I cildi',
  'xetib-tebrizi': 'Ərəbcə «Kitab əl-kafi»; Əbu Təmmam və Mütənəbbi şərhləri',
  'baba-kuhi': 'Ərəbcə sufi əsərləri («Əxbar əl-arifin», «Bidayət hal əl-Həllac»); farsca divanın müəllifliyi şübhəlidir',
  vazeh: 'Şeirlərin çoxu',
  'seyyad-aran': '«Soyuq Günəş»',
  qenizade: '«Xor-xor» məzhəkəsinin sonu',
};

export interface Missing {
  name: string;
  years?: string;
  era: EraKey;
  branch: BranchKey;
  /** Key work, in its own language */
  note?: string;
}

/** Authors and texts not on the site at all. Merged from an editorial pass over the standard histories. */
export const MISSING: Missing[] = [
  // early
  // golden
  // sufi
  // safavid
  { name: 'Sultan Məhəmməd', years: 'XVI əsr', era: 'safavid', branch: 'poetry' },
  // khanates
  // enlightenment
  { name: 'Mirzə Cəfər Topçubaşov', years: '1790–1869', era: 'enlightenment', branch: 'prose' },
  // mollanasreddin
  // soviet
  // emigration
  // south
  { name: 'Rza Bərahəni', years: '1935–2022', era: 'south', branch: 'persian' },
  // thaw
  // independence
  { name: 'Seymur Baycan', years: 'd. 1977', era: 'independence', branch: 'prose' },
  { name: 'Aqşin Yeniseyli', years: '', era: 'independence', branch: 'poetry' },
  // Second pass (2026-11-18): each name checked on its own az.wikipedia page
  { name: 'Fərrux Şirvani', years: '1125–1176', era: 'golden', branch: 'persian' },
  { name: 'Cəmali Təbrizi', years: '1402–1427', era: 'sufi', branch: 'masnavi', note: 'Nizaminə cavab «Xəmsə»' },
  { name: 'Yusif ibn Məhəmmədcan Qarabaği', years: '1532–1591', era: 'safavid', branch: 'persian', note: '«Həft cinan»' },
  { name: 'Kövsəri', years: 'XVI–XVII əsr', era: 'safavid', branch: 'masnavi', note: '«Şirin və Fərhad»' },
  { name: 'Səfiqulu bəy Şamlu', years: 'XVII əsr', era: 'safavid', branch: 'poetry' },
  { name: 'Mir Fəttah Marağayi', years: 'ö. 1761', era: 'khanates', branch: 'masnavi', note: '«Riyazül-fütuh», «Saqinamə»' },
  { name: 'Zari Ərəşi', years: 'XVIII əsr', era: 'khanates', branch: 'persian' },
  { name: 'Fətəli xan (Şəki xanı)', years: 'ö. 1815', era: 'khanates', branch: 'poetry', note: '«Möhnəti» təxəllüsü' },
  { name: 'Mirzə Əbdürrəhim Qarabaği', years: '1794–1858', era: 'khanates', branch: 'persian', note: '«Əlil» təxəllüsü, farsca şeir' },
  { name: 'Molla Ələkbər Aciz', years: '1836–1899', era: 'enlightenment', branch: 'poetry', note: '«Fövcül-füsəha»' },
  { name: 'Əhməd Ağa Şəmi', years: '', era: 'enlightenment', branch: 'poetry' },
  { name: 'Əhməd Əfəndi Zövqi', years: 'd. 1867', era: 'enlightenment', branch: 'poetry' },
  { name: 'Hacı Rəsul', years: '1802–1882', era: 'enlightenment', branch: 'poetry' },
  { name: 'Həsənəli bəy Əsgərxanov', years: '1855–1920', era: 'enlightenment', branch: 'poetry' },
  { name: 'Cəlal Ünsizadə', years: '1854–1933', era: 'enlightenment', branch: 'prose', note: '«Kəşkül» redaktoru' },
  { name: 'Aşıq Əhməd Qarabaldırlı', years: 'd. 1870', era: 'enlightenment', branch: 'asiq' },
  { name: 'Emin Sadıxov', years: '1905–1975', era: 'soviet', branch: 'poetry', note: '«Gənc qızıl qələmlər»' },
  { name: 'Məmmədkazım Ələkbərli', years: '1905–1938', era: 'soviet', branch: 'prose' },
  { name: 'Ənvər Ələkbərli', years: '1916–1968', era: 'soviet', branch: 'poetry' },
  { name: 'Səttar Axundov', years: '1914–1994', era: 'soviet', branch: 'prose' },
  { name: 'Aşıq Savad', years: '1885–1970', era: 'soviet', branch: 'asiq' },
  { name: 'Aşıq Bəylər Qədirov', years: 'd. 1914', era: 'soviet', branch: 'asiq' },
  { name: 'Alazan Baycan', years: '1913–1989', era: 'emigration', branch: 'poetry' },
  { name: 'Teymur Atəşli', years: '1923–1976', era: 'emigration', branch: 'poetry' },
  { name: 'Nahid Hacızadə', years: '1936–2018', era: 'thaw', branch: 'prose' },
  { name: 'Məmmədağa Sultanov', years: '1910–1991', era: 'thaw', branch: 'poetry' },
  { name: 'Eldar İsgəndərzadə', years: 'd. 1964', era: 'independence', branch: 'poetry' },
  { name: 'Mübariz Örən', years: 'd. 1967', era: 'independence', branch: 'prose' },
  // Third pass (2026-11-20): names neither on the site nor above, each checked on its az.wikipedia page
];

// ── placement ───────────────────────────────────────────────────────────────

export interface TreeAuthor {
  id: string;
  slug: string;
  nameAz: string;
  nameRu: string | null;
  nameEn: string | null;
  bornYear: number | null;
  bornYearApprox: boolean;
  diedYear: number | null;
  diedYearApprox: boolean;
  type: string;
  period: string | null;
  writingLangs: string[];
  works: number;
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50 };
function roman(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN[s[i]], next = ROMAN[s[i + 1]] ?? 0;
    n += v < next ? -v : v;
  }
  return n;
}

/** The literature tree's eras a century runs through; emigration and the south, which have no years of their own, left out */
export function erasOfCentury(century: number): Era[] {
  const from = (century - 1) * 100;
  let start = -Infinity;
  return ERAS.filter((era) => {
    if (era.until === undefined && era.key !== 'independence') return false;
    const end = era.until ?? Infinity;
    const overlaps = start < from + 100 && end > from;
    start = end;
    return overlaps;
  });
}

/** The year an author was most active: born + 35 (not past death), else death − 15, else mid-century of `period` */
export function floruit(a: Pick<TreeAuthor, 'bornYear' | 'diedYear' | 'period'>): number | null {
  if (a.bornYear) return a.diedYear ? Math.min(a.bornYear + 35, a.diedYear) : a.bornYear + 35;
  if (a.diedYear) return a.diedYear - 15;
  const m = a.period?.match(/^([IVXL]+)/);
  if (m) return (roman(m[1]) - 1) * 100 + 50;
  return null;
}

export function placeAuthor(a: TreeAuthor): { era: EraKey; branch: BranchKey } {
  const o = PLACE[a.slug] ?? {};
  const year = floruit(a);
  let era: EraKey | undefined = o.era;
  let branch: BranchKey | undefined = o.branch;
  if (!era) {
    if (year == null) return { era: 'khanates', branch: branch ?? 'elsairleri' };
    era = (ERAS.find((e) => e.until != null && year < e.until) ?? ERAS[ERAS.length - 1]).key;
  }
  if (!branch) {
    const langs = a.writingLangs;
    const turkic = langs.some((l) => l.startsWith('AZ_'));
    if (a.type === 'FOLK') branch = 'folk';
    else if (/(^|\s)Aşıq(\s|$)/.test(a.nameAz)) branch = 'asiq';
    else if (!turkic && langs.includes('FA')) branch = 'persian';
    else if (!turkic && langs.includes('AR')) branch = 'arabic';
    else if (a.type !== 'POET') branch = 'prose';
    else branch = 'poetry';
  }
  return { era, branch };
}

// ── the drawing ─────────────────────────────────────────────────────────────

/** A bough of the drawn tree: a kind of writing, or one of the two lines that run beside the eras */
export type BoughKey = BranchKey | 'emigration' | 'south';

/** Boughs from the crown's left to its right: the spoken word, the old languages, verse, prose, abroad */
export const BOUGH_ORDER: BoughKey[] = [
  'elsairleri', 'asiq', 'folk', 'arabic', 'persian', 'masnavi', 'poetry', 'satire', 'prose', 'south', 'emigration',
];

/** Branches too small for a bough of their own grow on a neighbour's */
const GRAFT: Partial<Record<BranchKey, BoughKey>> = { monuments: 'folk', chronicles: 'prose', children: 'prose', russian: 'prose' };

/** The bough a leaf is drawn on, and the kind of writing named beside it */
export function boughOf(era: EraKey, branch: BranchKey): { bough: BoughKey; kind: BoughKey } {
  if (era === 'emigration' || era === 'south') return { bough: era, kind: era };
  return { bough: GRAFT[branch] ?? branch, kind: branch };
}

/** Bough names as written on the drawing, where the branch's own name is too long for it */
const BOUGH_SHORT: Partial<Record<BoughKey, L>> = {
  elsairleri: { az: 'El şairləri', ru: 'Народные поэты', en: 'Village poets' },
  masnavi: { az: 'Məsnəvi', ru: 'Месневи', en: 'Masnavi' },
  emigration: { az: 'Mühacirət', ru: 'Эмиграция', en: 'Emigration' },
  south: { az: 'Cənub', ru: 'Юг', en: 'The South' },
};
export const boughName = (b: BoughKey): L => BOUGH_SHORT[b] ?? BRANCHES[b as BranchKey];

/**
 * The tree's pomegranates: authors drawn as fruit and named on the picture. An editorial choice of
 * the names a reader looks for first, like the rest of this file; the name is the one set beside
 * the fruit.
 */
export const FRUITS: Record<string, L> = {
  xalq: { az: 'Xalq ədəbiyyatı', ru: 'Фольклор', en: 'Folklore' },
  qatran: { az: 'Qətran', ru: 'Гатран', en: 'Qatran' },
  mahsati: { az: 'Məhsəti', ru: 'Мехсети', en: 'Mahsati' },
  xaqani: { az: 'Xaqani', ru: 'Хагани', en: 'Khaqani' },
  nizami: { az: 'Nizami', ru: 'Низами', en: 'Nizami' },
  ovhadi: { az: 'Əvhədi', ru: 'Авхади', en: 'Awhadi' },
  'izzeddin-hasanoglu': { az: 'Həsənoğlu', ru: 'Гасаноглы', en: 'Hasanoghlu' },
  burhaneddin: { az: 'Qazi Bürhanəddin', ru: 'Кади Бурханеддин', en: 'Qazi Burhaneddin' },
  nasimi: { az: 'Nəsimi', ru: 'Насими', en: 'Nasimi' },
  xetai: { az: 'Xətai', ru: 'Хатаи', en: 'Khatai' },
  fuzuli: { az: 'Füzuli', ru: 'Физули', en: 'Fuzuli' },
  qurbani: { az: 'Qurbani', ru: 'Гурбани', en: 'Qurbani' },
  saib: { az: 'Saib', ru: 'Саиб', en: 'Saib' },
  vidadi: { az: 'Vidadi', ru: 'Видади', en: 'Vidadi' },
  vaqif: { az: 'Vaqif', ru: 'Вагиф', en: 'Vagif' },
  zakir: { az: 'Zakir', ru: 'Закир', en: 'Zakir' },
  bakixanov: { az: 'Bakıxanov', ru: 'Бакиханов', en: 'Bakikhanov' },
  axundzade: { az: 'Axundzadə', ru: 'Ахундзаде', en: 'Akhundzade' },
  natavan: { az: 'Natəvan', ru: 'Натаван', en: 'Natavan' },
  'seyid-ezim': { az: 'Seyid Əzim', ru: 'Сеид Азим', en: 'Seyid Azim' },
  elesger: { az: 'Aşıq Ələsgər', ru: 'Ашуг Алескер', en: 'Ashiq Alasgar' },
  sabir: { az: 'Sabir', ru: 'Сабир', en: 'Sabir' },
  memmedquluzade: { az: 'Mirzə Cəlil', ru: 'Мирза Джалил', en: 'Mirza Jalil' },
  hadi: { az: 'Hadi', ru: 'Хади', en: 'Hadi' },
  saiq: { az: 'Şaiq', ru: 'Шаиг', en: 'Shaiq' },
  cavid: { az: 'Cavid', ru: 'Джавид', en: 'Javid' },
  hacibeyov: { az: 'Hacıbəyov', ru: 'Гаджибеков', en: 'Hajibeyov' },
  cavad: { az: 'Əhməd Cavad', ru: 'Ахмед Джавад', en: 'Ahmad Javad' },
  vahid: { az: 'Vahid', ru: 'Вахид', en: 'Vahid' },
  cabbarli: { az: 'Cabbarlı', ru: 'Джаббарлы', en: 'Jabbarli' },
  ordubadi: { az: 'Ordubadi', ru: 'Ордубади', en: 'Ordubadi' },
  sehriyar: { az: 'Şəhriyar', ru: 'Шахрияр', en: 'Shahriyar' },
  vurgun: { az: 'Vurğun', ru: 'Вургун', en: 'Vurgun' },
  musfiq: { az: 'Müşfiq', ru: 'Мушфиг', en: 'Mushfiq' },
  'mir-celal': { az: 'Mir Cəlal', ru: 'Мир Джалал', en: 'Mir Jalal' },
  'resul-rza': { az: 'Rəsul Rza', ru: 'Расул Рза', en: 'Rasul Rza' },
  'bextiyar-vahabzade': { az: 'Vahabzadə', ru: 'Вагабзаде', en: 'Vahabzade' },
  'memmed-araz': { az: 'Məmməd Araz', ru: 'Мамед Араз', en: 'Mammad Araz' },
  anar: { az: 'Anar', ru: 'Анар', en: 'Anar' },
  elcin: { az: 'Elçin', ru: 'Эльчин', en: 'Elchin' },
  'ramiz-rovsen': { az: 'Ramiz Rövşən', ru: 'Рамиз Ровшан', en: 'Ramiz Rovshan' },
};

function seed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/**
 * The year a leaf is drawn at. It is the given year where that falls inside the leaf's era; a leaf
 * placed in an era by hand, or with no year, sits somewhere inside the era (the same place every
 * time). The undated «El şairləri» are spread over the two and a half centuries the anthology covers.
 */
export function drawnYear(era: EraKey, branch: BranchKey, year: number | null, key: string): number {
  if (year == null && branch === 'elsairleri') return 1620 + seed(key) * 270;
  if (era === 'emigration' || era === 'south') return Math.min(2015, Math.max(1900, year ?? 1930 + seed(key) * 50));
  const at = ERAS.findIndex((e) => e.key === era);
  const from = ERAS.slice(0, at).reverse().find((e) => e.until != null)?.until ?? 600;
  const until = ERAS[at].until ?? 2026;
  if (year != null && year >= from && year < until) return year;
  return from + (0.15 + 0.7 * seed(key)) * (until - from);
}
