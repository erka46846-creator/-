export type AppLang = 'mn' | 'en';
export type AppTheme = 'light' | 'dark';

const LANG_KEY = 'tz_lang';
const THEME_KEY = 'tz_theme';

const DICT: Record<AppLang, Record<string, string>> = {
  mn: {
    appName: 'Цахилгаан Залуус',
    navHome: 'Нүүр',
    navMap: 'Газрын зураг',
    navJobs: 'Захиалга',
    navHub: 'Ажлын зар',
    navProfile: 'Профайл',
    heroTitle: 'Мэргэжлийн цахилгаанчин дуудах',
    heroSub: '24/7 дуудлага • Бригад • Барилгын компани',
    gpsFinding: 'Байршил тогтоож байна...',
    termsLabel: 'Үйлчилгээний нөхцөл',
    privacyLabel: 'Нууцлалын бодлого',
    darkMode: 'Харанхуй горим',
    lightMode: 'Цайвар горим',
    language: 'Хэл',
    settingsTitle: 'Харагдац ба хэл',
    searchPlaceholder: 'Нэр, ур чадвар, дүүрэг хайх...',
    workActBtn: '📄 Акт & И-Баримт',
    workActTitle: 'Цахим ажлын акт & И-Баримт',
    close: 'Хаах',
    save: 'Хадгалах',
    print: 'Хэвлэх',
    enableNotif: 'Мэдэгдэл идэвхжүүлэх',
    roleClient: 'Захиалагч',
    roleElectrician: 'Цахилгаанчин',
    roleBrigade: 'Бригад',
    roleCompany: 'Компани'
  },
  en: {
    appName: 'Tsahilgaan Zaluus',
    navHome: 'Home',
    navMap: 'Map',
    navJobs: 'Orders',
    navHub: 'Jobs Hub',
    navProfile: 'Profile',
    heroTitle: 'Book a Verified Electrician',
    heroSub: '24/7 Dispatch • Brigades • Contractors',
    gpsFinding: 'Locating your position...',
    termsLabel: 'Terms of Service',
    privacyLabel: 'Privacy Policy',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    language: 'Language',
    settingsTitle: 'Appearance & Language',
    searchPlaceholder: 'Search name, skill, district...',
    workActBtn: '📄 Work Act & Receipt',
    workActTitle: 'Digital Work Act & E-Barimt Summary',
    close: 'Close',
    save: 'Save',
    print: 'Print',
    enableNotif: 'Enable Notifications',
    roleClient: 'Client',
    roleElectrician: 'Electrician',
    roleBrigade: 'Brigade',
    roleCompany: 'Company'
  }
};

export function getAppLang(): AppLang {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    return raw === 'en' ? 'en' : 'mn';
  } catch {
    return 'mn';
  }
}

export function getAppTheme(): AppTheme {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyPrefsToDom(lang: AppLang, theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('lang', lang);
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#07111f' : '#0a192f');
  }
}

export function setAppLang(lang: AppLang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
  applyPrefsToDom(lang, getAppTheme());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tz-prefs-updated', { detail: { lang, theme: getAppTheme() } }));
  }
}

export function setAppTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  applyPrefsToDom(getAppLang(), theme);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tz-prefs-updated', { detail: { lang: getAppLang(), theme } }));
  }
}

export function toggleAppTheme(): AppTheme {
  const next: AppTheme = getAppTheme() === 'dark' ? 'light' : 'dark';
  setAppTheme(next);
  return next;
}

export function toggleAppLang(): AppLang {
  const next: AppLang = getAppLang() === 'en' ? 'mn' : 'en';
  setAppLang(next);
  return next;
}

export function initPrefs(): void {
  applyPrefsToDom(getAppLang(), getAppTheme());
}

export function t(key: string, lang?: AppLang): string {
  const cur = lang || getAppLang();
  return DICT[cur]?.[key] ?? DICT.mn[key] ?? key;
}
