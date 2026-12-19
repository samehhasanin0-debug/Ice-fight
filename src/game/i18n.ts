import type { FaceShapeId, Language, MusicTrackId, ToolId } from './types';

export function applyDocumentLanguage(lang: Language): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title =
    lang === 'ar'
      ? 'صراع الحياة — لعبة البقاء الجليدية'
      : 'Struggle for Survival — Arctic 3D Survival';
}

export const MUSIC_TRACK_LABELS_BY_LANG: Record<Language, Record<MusicTrackId, string>> = {
  ar: {
    explore: 'هادئة',
    combat: 'قتال',
    storm: 'عاصفة',
    assault: 'ملحمية',
  },
  en: {
    explore: 'Calm',
    combat: 'Combat',
    storm: 'Storm',
    assault: 'Epic',
  },
};

export const TOOL_LABELS_BY_LANG: Record<Language, Record<ToolId, string>> = {
  ar: {
    axe: 'فأس',
    pickaxe: 'معول',
    spear: 'رمح',
    hammer: 'مطرقة',
    smg: 'رشاش',
    rifle: 'بندقية',
    lmg: 'ثقيل',
  },
  en: {
    axe: 'Axe',
    pickaxe: 'Pickaxe',
    spear: 'Spear',
    hammer: 'Hammer',
    smg: 'SMG',
    rifle: 'Rifle',
    lmg: 'LMG',
  },
};

export const TOOL_DETAILS_BY_LANG: Record<
  Language,
  Record<ToolId, { name: string; shortDesc: string }>
> = {
  ar: {
    axe: { name: 'فأس خشب', shortDesc: 'قطع الأخشاب وقتال متوسط' },
    pickaxe: { name: 'معول حجر', shortDesc: 'تعدين الحجر وكسر الدروع' },
    spear: { name: 'رمح قتالي', shortDesc: 'قتال بعيد ومدمر للأعداء' },
    hammer: { name: 'مطرقة بناء', shortDesc: 'تشييد وإصلاح المأوى والسور' },
    smg: { name: 'رشاش خفيف', shortDesc: 'إطلاق سريع جداً برصاص حي' },
    rifle: { name: 'بندقية آلية', shortDesc: 'مدى طويل وقوة نارية عالية' },
    lmg: { name: 'رشاش ثقيل', shortDesc: 'سلاح دمار سريع للمعارك الكبرى' },
  },
  en: {
    axe: { name: 'Wood Axe', shortDesc: 'Chops timber & medium combat' },
    pickaxe: { name: 'Stone Pickaxe', shortDesc: 'Mines stone & breaks armor' },
    spear: { name: 'Battle Spear', shortDesc: 'Long reach melee weapon' },
    hammer: { name: 'Build Hammer', shortDesc: 'Constructs & repairs shelter' },
    smg: { name: 'Light SMG', shortDesc: 'Very fast rapid-fire shots' },
    rifle: { name: 'Assault Rifle', shortDesc: 'Long range & high firepower' },
    lmg: { name: 'Heavy LMG', shortDesc: 'Heavy rapid-fire battle gun' },
  },
};

export const OUTFIT_DETAILS_BY_LANG: Record<
  Language,
  Record<string, { name: string; shortDesc: string }>
> = {
  ar: {
    default: { name: 'بدلة الاستكشاف', shortDesc: 'المعطف القطبي الأساسي' },
    hunter: { name: 'زي الصياد القرمزي', shortDesc: 'مقاومة برد +12% · مظهر قتالي' },
    snowwolf: { name: 'تمويه الذئب الأبيض', shortDesc: 'مقاومة برد +20% · تمويه ثلجي' },
    vanguard: { name: 'درع الحرس الفولاذي', shortDesc: 'مقاومة برد وضرر +28%' },
    commander: { name: 'بدلة القائد الذهبية', shortDesc: 'أقصى حماية +36% ومظهر ملكي' },
  },
  en: {
    default: { name: 'Explorer Suit', shortDesc: 'Standard arctic parka' },
    hunter: { name: 'Crimson Hunter', shortDesc: 'Cold resist +12% · combat look' },
    snowwolf: { name: 'Snow Wolf Camo', shortDesc: 'Cold resist +20% · snow camo' },
    vanguard: { name: 'Steel Vanguard', shortDesc: 'Cold & damage resist +28%' },
    commander: { name: 'Golden Commander', shortDesc: 'Max protection +36% royal suit' },
  },
};

export const FACE_SHAPE_LABELS: Record<Language, Record<FaceShapeId, string>> = {
  ar: {
    oval: 'بيضاوي',
    square: 'مربع',
    round: 'دائري',
    sharp: 'حاد',
  },
  en: {
    oval: 'Oval',
    square: 'Square',
    round: 'Round',
    sharp: 'Sharp',
  },
};

export const COLOR_LABELS_EN: Record<string, string> = {
  black: 'Black',
  brown: 'Brown',
  chestnut: 'Chestnut',
  blonde: 'Blonde',
  silver: 'Silver',
  arcticBlue: 'Arctic Blue',
  ember: 'Amber',
  crimson: 'Crimson',
  forest: 'Forest',
  teal: 'Teal',
  slate: 'Slate',
  leather: 'Leather',
  tan: 'Tan',
  snow: 'Ice Grey',
  burgundy: 'Burgundy',
};

export const INTRO_SCRIPT: Record<
  Language,
  {
    speechLang: string;
    platformTitle: string;
    platformSub: string;
    skip: string;
    enableAudio: string;
    muteLabel: string;
    unmuteLabel: string;
    cues: Record<'logo' | 'wake' | 'danger' | 'flee', { id: string; text: string; pitch: number; rate: number }>;
  }
> = {
  ar: {
    speechLang: 'ar-SA',
    platformTitle: 'منصة آدم للألعاب',
    platformSub: 'تُقدّم تجربة البقاء القطبية',
    skip: 'تخطي المقدمة',
    enableAudio: '🔊 اضغط لتشغيل الصوت والموسيقى',
    muteLabel: 'كتم الصوت',
    unmuteLabel: 'تشغيل الصوت',
    cues: {
      logo: {
        id: 'logo',
        text: 'منصة آدم للألعاب، تقدم لكم لعبة صراع الحياة.',
        pitch: 0.94,
        rate: 0.92,
      },
      wake: {
        id: 'wake',
        text: 'أين أنا؟ يا إلهي، المكان شديد البرودة هنا!',
        pitch: 0.98,
        rate: 0.92,
      },
      danger: {
        id: 'danger',
        text: 'النجدة! دببة قطبية تركض نحوي من بعيد!',
        pitch: 1.08,
        rate: 1.0,
      },
      flee: {
        id: 'flee',
        text: 'آاااه! عليّ أن أهرب فوراً، إنهم يطاردونني!',
        pitch: 1.22,
        rate: 1.06,
      },
    },
  },
  en: {
    speechLang: 'en-US',
    platformTitle: 'Adam Games Platform',
    platformSub: 'Presents the Arctic Survival Experience',
    skip: 'Skip Intro',
    enableAudio: '🔊 Tap to enable audio & music',
    muteLabel: 'Mute Audio',
    unmuteLabel: 'Unmute Audio',
    cues: {
      logo: {
        id: 'logo',
        text: 'Adam Games Platform presents Struggle for Survival.',
        pitch: 0.96,
        rate: 0.95,
      },
      wake: {
        id: 'wake',
        text: 'Where am I? Oh no, it is freezing cold out here!',
        pitch: 1.0,
        rate: 0.94,
      },
      danger: {
        id: 'danger',
        text: 'Help! Polar bears are charging right toward me!',
        pitch: 1.1,
        rate: 1.02,
      },
      flee: {
        id: 'flee',
        text: 'Aaaah! I have to run! They are right behind me!',
        pitch: 1.24,
        rate: 1.08,
      },
    },
  },
};

export const UI_TEXT = {
  ar: {
    gameTitle: 'صراع الحياة',
    defaultName: 'طارق',
    highScore: 'أعلى نقاط',
    levelPrefix: 'م',
    friends: 'أصدقاء',
    replayIntro: 'عرض المقدمة',
    leaderboard: 'المتنافسون',
    musicOn: 'تشغيل الموسيقى',
    musicOff: 'إيقاف الموسيقى',
    mute: 'كتم الصوت',
    unmute: 'تشغيل الصوت',
    mutedShort: 'مكتوم',
    soundShort: 'صوت',
    playerNameLabel: 'اسم اللاعب',
    playerNamePlaceholder: 'اكتب اسمك...',
    characterLabel: 'الشخصية',
    male: 'رجل',
    female: 'امرأة',
    hairColor: 'لون الشعر',
    faceShape: 'شكل الوجه',
    outfit: 'اللبس',
    shoes: 'الحذاء',
    startAdventure: 'ابدأ المغامرة',
    langSwitchBtn: 'English',
    onlineInviteTitle: 'دعوة لعب أونلاين',
    invitingYou: 'يدعوك للانضمام',
    accept: 'قبول',
    decline: 'رفض',
    yourShelter: 'مأواك',
    mUnit: 'م',
    shelter: 'المأوى',
    threats: 'التهديدات',
    hunt: 'صيد',
    control: 'السيطرة',
    blizzard: 'عاصفة جليدية',
    secUnit: 'ث',
    soldiersAssault: 'الجنود: هجوم',
    soldiersDefend: 'الجنود: دفاع',
    firstPerson: 'منظور أول',
    thirdPerson: 'منظور ثالث',
    wood: 'خشب',
    stone: 'حجر',
    fur: 'فرو',
    yourSoldiers: 'جنودك',
    enemySoldiers: 'جنود العدو',
    enemyShort: 'عدو',
    turrets: 'أبراج',
    build: 'بناء',
    shelterShort: 'مأوى',
    fire: 'إطلاق',
    gather: 'جمع',
    open: 'فتح',
    attack: 'هجوم',
    pauseTitle: 'إيقاف مؤقت',
    resume: 'متابعة اللعب',
    restartLevel: 'إعادة المستوى',
    backToTitle: 'العودة للشاشة الرئيسية',
    shopTitle: 'متجر صراع الحياة',
    pointsUnit: 'نقطة',
    coinsUnit: 'عملة',
    close: 'إغلاق',
    tabWeapons: 'أسلحة آلية',
    tabDefenses: 'دفاع وجنود',
    tabOutfits: 'الملابس',
    tabUpgrades: 'تطوير',
    damageLabel: 'ضرر',
    equipped: 'مجهّز',
    equip: 'تجهيز',
    worn: 'مرتدى',
    wear: 'ارتداء',
    soldierTitle: 'جندي حراسة مسلح',
    soldierDesc: 'يحرس مأواك ويطلق النار على الذئاب والدببة والمنافسين',
    turretTitle: 'برج رشاش آلي',
    turretDesc: 'يرصد ويقتل أي عدو أو حيوان يقترب من المأوى تلقائياً',
    wallTitle: 'سور دفاعي حول المأوى',
    wallDesc: 'يمنع الحيوانات من دخول المأوى وقابل للتدمير والإصلاح',
    fullLabel: 'مكتمل',
    intactLabel: 'سليم',
    repairLabel: 'إصلاح',
    boatTitle: 'المركب القطبي السريع',
    boatDesc: 'للإبحار إلى الجزر البعيدة والسطو على معاقلها والغنائم الكبرى',
    boatLocked: 'سيطر على بيوت جزيرتك أولاً',
    boatOwnedLabel: 'متاح عند المرسى',
    boardBoat: 'اركب المركب',
    disembarkBoat: 'انزل للشاطئ',
    islandsLabel: 'الجزر',
    sailToIslands: 'استكشف الجزر بالمركب',
    upgWeapon: 'تطوير قوة الأسلحة',
    upgWeaponDesc: '+9 ضرر لجميع الأسلحة اليدوية والآلية',
    upgCoat: 'تعزيز المعطف الحراري',
    upgCoatDesc: 'مقاومة أعلى للعواصف الجليدية و+15 صحة قصوى',
    upgTool: 'أدوات جمع متقدمة',
    upgToolDesc: 'تكسير أسرع للأشجار والصخور',
    upgRation: 'مؤونة علاجية (+1)',
    upgRationDesc: 'تستعيد 40 صحة و25 دفء فوراً',
    friendsTitle: 'الأصدقاء واللعب أونلاين',
    connectedAs: 'متصل كـ',
    connecting: 'غير متصل — جارٍ المحاولة...',
    friendPlaceholder: 'اسم الصديق أو كوده (مثال: K4M92)...',
    invite: 'دعوة',
    yourCode: 'كودك الخاص',
    copy: 'نسخ',
    copied: 'تم النسخ',
    joinCodePlaceholder: 'أدخل كود صديقك للانضمام مباشرة...',
    joinBtn: 'انضمام',
    retryConnect: 'إعادة الاتصال',
    serverUrlLabel: 'رابط الخادم (للتطبيق على الجوال)',
    serverUrlPlaceholder: 'https://...',
    connectServer: 'اتصال',
    moreControls: 'التحكم',
    inTeamRoom: 'أنت داخل فريق مشترك مع أصدقائك',
    leave: 'مغادرة',
    onlineNow: 'اللاعبون المتصلون الآن',
    noOthersOnline: 'لا يوجد لاعبون آخرون متصلون حالياً — شارك كودك أو افتح اللعبة من جهاز آخر!',
    adventurerM: 'مغامِر',
    adventurerF: 'مغامِرة',
    inRoomWithYou: 'معك في الغرفة',
    leaderboardTitle: 'لوحة المتنافسين',
    youTag: '(أنت)',
    levelCompleteTitle: 'أحسنت! اجتزت المستوى',
    levelCompleteDesc: 'سيطرت على المآوي وصمدت أمام العواصف والحيوانات المفترسة.',
    rewardPoints: 'مكافأة النقاط',
    rewardCoins: 'مكافأة العملات',
    nextLevel: 'الانتقال للمستوى',
    buyDefensesBtn: 'شراء أسلحة آلية وجنود ودفاعات',
    gameOverTitle: 'انتهت الحياة',
    failCold: 'تغلب عليك البرد القارس خارج المأوى.',
    failCombat: 'هُزمت في المعركة ضد أخطار الجليد.',
    levelLabel: 'المستوى',
    scoreLabel: 'النقاط',
    coinsLabel: 'العملات',
    playAgain: 'ابدأ من جديد',
    changeHero: 'تغيير الشخصية أو الاسم',
    install: 'تثبيت',
    iosTitle: 'تثبيت صراع الحياة على الجوال',
    iosStep1Prefix: '1. اضغط على زر ',
    iosShare: 'المشاركة',
    iosStep1Suffix: ' في شريط Safari.',
    iosStep2Prefix: '2. اختر ',
    iosAddHome: 'إضافة إلى الشاشة الرئيسية',
    iosStep3: '3. افتح اللعبة مباشرة من أيقونتها كتطبيق كامل!',
    gotIt: 'فهمت',
  },
  en: {
    gameTitle: 'Struggle for Survival',
    defaultName: 'Tarek',
    highScore: 'Best',
    levelPrefix: 'L',
    friends: 'Friends',
    replayIntro: 'Replay Intro',
    leaderboard: 'Leaderboard',
    musicOn: 'Play Music',
    musicOff: 'Mute Music',
    mute: 'Mute Audio',
    unmute: 'Unmute Audio',
    mutedShort: 'Muted',
    soundShort: 'Sound',
    playerNameLabel: 'Player Name',
    playerNamePlaceholder: 'Enter your name...',
    characterLabel: 'Character',
    male: 'Male',
    female: 'Female',
    hairColor: 'Hair',
    faceShape: 'Face',
    outfit: 'Outfit',
    shoes: 'Shoes',
    startAdventure: 'Start Adventure',
    langSwitchBtn: 'العربية',
    onlineInviteTitle: 'Online Invite',
    invitingYou: 'invites you to join',
    accept: 'Accept',
    decline: 'Decline',
    yourShelter: 'Your Base',
    mUnit: 'm',
    shelter: 'Shelter',
    threats: 'Threats',
    hunt: 'Kills',
    control: 'Captured',
    blizzard: 'Blizzard',
    secUnit: 's',
    soldiersAssault: 'Soldiers: Attack',
    soldiersDefend: 'Soldiers: Defend',
    firstPerson: '1st Person',
    thirdPerson: '3rd Person',
    wood: 'Wood',
    stone: 'Stone',
    fur: 'Fur',
    yourSoldiers: 'Allies',
    enemySoldiers: 'Enemies',
    enemyShort: 'Enemy',
    turrets: 'Turrets',
    build: 'Build',
    shelterShort: 'Base',
    fire: 'Fire',
    gather: 'Gather',
    open: 'Open',
    attack: 'Attack',
    pauseTitle: 'Paused',
    resume: 'Resume',
    restartLevel: 'Restart Level',
    backToTitle: 'Back to Title',
    shopTitle: 'Survival Shop',
    pointsUnit: 'pts',
    coinsUnit: 'coins',
    close: 'Close',
    tabWeapons: 'Auto Guns',
    tabDefenses: 'Defense',
    tabOutfits: 'Outfits',
    tabUpgrades: 'Upgrades',
    damageLabel: 'DMG',
    equipped: 'Equipped',
    equip: 'Equip',
    worn: 'Worn',
    wear: 'Wear',
    soldierTitle: 'Armed Guard Soldier',
    soldierDesc: 'Protects your base & shoots wolves, bears, and rivals',
    turretTitle: 'Auto Machine-Gun Turret',
    turretDesc: 'Tracks and fires automatically at approaching enemies',
    wallTitle: 'Perimeter Defense Wall',
    wallDesc: 'Blocks beasts from entering & can be repaired',
    fullLabel: 'Maxed',
    intactLabel: 'Intact',
    repairLabel: 'Repair',
    boatTitle: 'Arctic Expedition Boat',
    boatDesc: 'Sail across the ocean to raid distant islands & claim rich loot',
    boatLocked: 'Capture all home island bases first',
    boatOwnedLabel: 'Docked at harbor',
    boardBoat: 'Board Boat',
    disembarkBoat: 'Go Ashore',
    islandsLabel: 'Islands',
    sailToIslands: 'Sail to Outer Islands',
    upgWeapon: 'Upgrade Weapons',
    upgWeaponDesc: '+9 damage to all melee & automatic weapons',
    upgCoat: 'Thermal Coat Armor',
    upgCoatDesc: 'Better blizzard resistance & +15 max health',
    upgTool: 'Advanced Gathering Tools',
    upgToolDesc: 'Faster chopping & mining speed',
    upgRation: 'Healing Ration (+1)',
    upgRationDesc: 'Restores 40 HP & 25 warmth immediately',
    friendsTitle: 'Friends & Online Play',
    connectedAs: 'Connected as',
    connecting: 'Disconnected — retrying...',
    friendPlaceholder: 'Friend name or code (e.g. K4M92)...',
    invite: 'Invite',
    yourCode: 'Your Code',
    copy: 'Copy',
    copied: 'Copied',
    joinCodePlaceholder: 'Enter friend code to join directly...',
    joinBtn: 'Join',
    retryConnect: 'Reconnect',
    serverUrlLabel: 'Server URL (for mobile APK)',
    serverUrlPlaceholder: 'https://...',
    connectServer: 'Connect',
    moreControls: 'Controls',
    inTeamRoom: 'You are in a shared team room with friends',
    leave: 'Leave',
    onlineNow: 'Players online now',
    noOthersOnline: 'No other players online right now — share your code or open on another device!',
    adventurerM: 'Explorer',
    adventurerF: 'Explorer',
    inRoomWithYou: 'in your room',
    leaderboardTitle: 'Leaderboard',
    youTag: '(You)',
    levelCompleteTitle: 'Victory! Level Cleared',
    levelCompleteDesc: 'You captured rival bases and survived the arctic storm.',
    rewardPoints: 'Bonus Points',
    rewardCoins: 'Bonus Coins',
    nextLevel: 'Next Level',
    buyDefensesBtn: 'Buy Auto Guns, Guards & Defenses',
    gameOverTitle: 'Game Over',
    failCold: 'The freezing cold overcame you outside the shelter.',
    failCombat: 'You fell in battle against arctic threats.',
    levelLabel: 'Level',
    scoreLabel: 'Score',
    coinsLabel: 'Coins',
    playAgain: 'Play Again',
    changeHero: 'Change Character / Name',
    install: 'Install',
    iosTitle: 'Install Game on Phone',
    iosStep1Prefix: '1. Tap the ',
    iosShare: 'Share',
    iosStep1Suffix: ' button in Safari.',
    iosStep2Prefix: '2. Choose ',
    iosAddHome: 'Add to Home Screen',
    iosStep3: '3. Launch directly from its icon as a full app!',
    gotIt: 'Got it',
  },
} as const;

export function formatInviteFeedback(
  language: Language,
  code: string | undefined,
  targetName: string | undefined,
  fallback: string
): string {
  const name = targetName || '';
  if (language === 'en') {
    switch (code) {
      case 'sent':
        return `Invite sent to ${name}`;
      case 'joined':
        return `Joined ${name}'s team!`;
      case 'peer_joined':
        return `${name} joined your team!`;
      case 'declined':
        return `${name} declined the invite`;
      case 'empty':
        return 'Enter a friend name or code first';
      case 'self':
        return 'You cannot invite or join yourself';
      case 'not_found':
        return `Player "${name}" is not online right now`;
      case 'code_not_found':
        return `No online player found with code ${name}`;
      case 'offline':
        return 'That player is currently offline';
      case 'disconnected':
        return 'Disconnected from server — tap Reconnect';
      default:
        return fallback;
    }
  }
  switch (code) {
    case 'sent':
      return `تم إرسال دعوة إلى ${name}`;
    case 'joined':
      return `انضممت إلى فريق ${name}!`;
    case 'peer_joined':
      return `انضم ${name} إلى فريقك!`;
    case 'declined':
      return `رفض ${name} الدعوة`;
    case 'empty':
      return 'اكتب اسم الصديق أو الكود أولاً';
    case 'self':
      return 'لا يمكنك دعوة نفسك أو الانضمام لكودك';
    case 'not_found':
      return `اللاعب "${name}" غير متصل حالياً`;
    case 'code_not_found':
      return `لم يتم العثور على لاعب متصل بالكود ${name}`;
    case 'offline':
      return 'هذا اللاعب غير متصل حالياً';
    case 'disconnected':
      return 'غير متصل بالخادم — اضغط إعادة الاتصال';
    default:
      return fallback;
  }
}

