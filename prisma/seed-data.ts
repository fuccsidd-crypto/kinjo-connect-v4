// V3 provider data, lightly normalized. `source: SEED` makes demo trust data
// distinguishable from real signups in production queries.

export const SEED_CATEGORIES = [
  { slug: "repair", labelJa: "修理・工事", labelEn: "Repair", icon: "Wrench" },
  { slug: "tutor", labelJa: "家庭教師", labelEn: "Tutor", icon: "BookOpen" },
  { slug: "cooking", labelJa: "料理", labelEn: "Cooking", icon: "Utensils" },
  { slug: "garden", labelJa: "庭仕事", labelEn: "Garden", icon: "Leaf" },
  { slug: "cleaning", labelJa: "掃除", labelEn: "Cleaning", icon: "Home" },
  { slug: "errands", labelJa: "お手伝い", labelEn: "Errands", icon: "Users" },
] as const;

export type SeedProvider = {
  email: string;
  displayName: string;
  displayNameJa: string;
  originCountry: string;
  categorySlug: string;
  skillsJa: string[];
  hourlyRate: number;
  bio: string;
  area: { prefecture: string; city: string }[];
  languages: string[];
  responseTimeAvgMin: number;
  completedJobsCount: number;
  vouchNames: string[];
};

export const SEED_PROVIDERS: SeedProvider[] = [
  {
    email: "arun@kinjo.demo",
    displayName: "Arun Perera",
    displayNameJa: "アルン・ペレラ",
    originCountry: "スリランカ",
    categorySlug: "repair",
    skillsJa: ["水道修理", "電気工事", "エアコン設置"],
    hourlyRate: 3500,
    bio: "スリランカ出身、日本在住12年。水道・電気のプロフェッショナルです。丁寧な仕事を心がけています。",
    area: [
      { prefecture: "神奈川県", city: "海老名市" },
      { prefecture: "神奈川県", city: "厚木市" },
    ],
    languages: ["ja", "en", "si"],
    responseTimeAvgMin: 60,
    completedJobsCount: 156,
    vouchNames: ["田中美咲", "佐藤健一", "山本花子", "鈴木次郎", "中村愛", "小林誠", "渡辺由美", "高橋太郎"],
  },
  {
    email: "maria@kinjo.demo",
    displayName: "Maria Santos",
    displayNameJa: "マリア・サントス",
    originCountry: "フィリピン",
    categorySlug: "cleaning",
    skillsJa: ["ハウスクリーニング", "整理収納", "高齢者支援"],
    hourlyRate: 2800,
    bio: "フィリピン出身。お掃除と整理収納が得意です。高齢者のお手伝いも喜んでいたします。",
    area: [
      { prefecture: "神奈川県", city: "海老名市" },
      { prefecture: "神奈川県", city: "座間市" },
    ],
    languages: ["ja", "en", "tl"],
    responseTimeAvgMin: 30,
    completedJobsCount: 231,
    vouchNames: [
      "伊藤さくら", "吉田修", "松本恵子", "井上正", "木村芳子", "林大輔",
      "清水美紀", "森田健太", "藤井春子", "岡田浩二", "中島悦子", "前田光",
    ],
  },
  {
    email: "kenji@kinjo.demo",
    displayName: "Kenji Yamamoto",
    displayNameJa: "山本健二",
    originCountry: "日本",
    categorySlug: "repair",
    skillsJa: ["大工仕事", "家具修理", "リフォーム"],
    hourlyRate: 4000,
    bio: "地元の大工です。20年以上の経験があります。家具の修理やリフォームはお任せください。",
    area: [{ prefecture: "神奈川県", city: "海老名市" }],
    languages: ["ja"],
    responseTimeAvgMin: 120,
    completedJobsCount: 312,
    vouchNames: [
      "近藤真理", "斎藤洋子", "松井勇", "野村直美", "福田正義", "原田恵", "石井茂",
      "山口智子", "阿部隆", "上田文子", "西村浩", "太田美穂", "菅原正夫", "久保田節子", "三浦大介",
    ],
  },
  {
    email: "thanh@kinjo.demo",
    displayName: "Thanh Nguyen",
    displayNameJa: "タン・グエン",
    originCountry: "ベトナム",
    categorySlug: "cooking",
    skillsJa: ["ベトナム料理", "アジア料理", "料理教室"],
    hourlyRate: 3000,
    bio: "ベトナム出身の料理人です。本場のベトナム料理をお届けします。料理教室も開催中。",
    area: [
      { prefecture: "神奈川県", city: "綾瀬市" },
      { prefecture: "神奈川県", city: "海老名市" },
    ],
    languages: ["ja", "en", "vi"],
    responseTimeAvgMin: 60,
    completedJobsCount: 84,
    vouchNames: ["加藤美奈", "青木達也", "三宅仁美", "北村浩一", "平野さゆり"],
  },
  {
    email: "yuki@kinjo.demo",
    displayName: "Yuki Tanaka",
    displayNameJa: "田中ゆき",
    originCountry: "日本",
    categorySlug: "tutor",
    skillsJa: ["英語指導", "数学", "受験対策"],
    hourlyRate: 2500,
    bio: "現役大学院生です。中学・高校生の英語と数学を教えています。",
    area: [
      { prefecture: "神奈川県", city: "海老名市" },
      { prefecture: "神奈川県", city: "大和市" },
    ],
    languages: ["ja", "en"],
    responseTimeAvgMin: 60,
    completedJobsCount: 198,
    vouchNames: ["大森美智子", "河野太一", "杉山幸子", "武田真一", "小島恵理", "丸山広", "長谷川純", "岸田良子", "望月信"],
  },
  {
    email: "raj@kinjo.demo",
    displayName: "Raj Kumar",
    displayNameJa: "ラジ・クマール",
    originCountry: "インド",
    categorySlug: "tutor",
    skillsJa: ["プログラミング", "IT支援", "スマホ教室"],
    hourlyRate: 3200,
    bio: "インド出身のITエンジニアです。プログラミング指導やお年寄りのスマホ支援も対応可能です。",
    area: [
      { prefecture: "神奈川県", city: "海老名市" },
      { prefecture: "神奈川県", city: "藤沢市" },
    ],
    languages: ["ja", "en", "hi"],
    responseTimeAvgMin: 30,
    completedJobsCount: 127,
    vouchNames: ["古川智子", "中田誠一", "服部幸恵", "飯田正人", "柴田真由美", "宮崎健"],
  },
  {
    email: "sakura@kinjo.demo",
    displayName: "Sakura Ito",
    displayNameJa: "伊藤さくら",
    originCountry: "日本",
    categorySlug: "garden",
    skillsJa: ["庭の手入れ", "植木剪定", "花壇づくり"],
    hourlyRate: 3500,
    bio: "造園の家系で育ちました。お庭のことなら何でもお任せください。",
    area: [
      { prefecture: "神奈川県", city: "海老名市" },
      { prefecture: "神奈川県", city: "伊勢原市" },
    ],
    languages: ["ja"],
    responseTimeAvgMin: 180,
    completedJobsCount: 189,
    vouchNames: [
      "高木正雄", "村上美和", "安田浩二", "竹内文子", "横山修一", "桜井恵子",
      "内田俊夫", "片山千代", "堀田光男", "谷口節子", "秋山真理",
    ],
  },
];

// One demo customer + one demo conversation so the /api/translate loop is
// testable on first boot. The customer's email is also a magic-link target
// for local sign-in.
export const SEED_DEMO_CUSTOMER = {
  email: "demo@kinjo.demo",
  displayName: "デモ・ユーザー",
  preferredLanguage: "ja",
};

export const SEED_DEMO_CONVERSATION_MESSAGES = [
  {
    senderRole: "provider" as const,
    body: "こんにちは！水道修理のご依頼ですね。どのような状況でしょうか？",
    sourceLanguage: "ja",
  },
  {
    senderRole: "customer" as const,
    body: "台所の蛇口が水漏れしています。見てもらえますか？",
    sourceLanguage: "ja",
  },
  {
    senderRole: "provider" as const,
    body: "承知しました。明日の午前中はいかがですか？写真を送っていただけると、必要な部品を事前に準備できます。",
    sourceLanguage: "ja",
  },
];
