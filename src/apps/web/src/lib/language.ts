import { create } from 'zustand';

let english: typeof import('./english').english;

type Language = 'vi' | 'en';
const key = 'tripmate.language';
function initialLanguage(): Language {
  try { return localStorage.getItem(key) === 'en' ? 'en' : 'vi'; }
  catch { return 'vi'; }
}

type LanguageState = {
  language: Language;
  starting: boolean;
  pending: boolean;
  failed: boolean;
  select: (language: Language, persist?:boolean) => Promise<void>;
};

let revision = 0;
export const useLanguage = create<LanguageState>((set) => ({
  language: 'vi', starting: initialLanguage() === 'en', pending: false, failed: false,
  async select(language,persist=true) {
    const visit = ++revision;
    if (language === 'en' && !english) {
      set({ pending: true, failed: false });
      try {
        english = (await import('./english')).english;
      } catch {
        if (revision === visit) set({ pending: false, failed: true });
        return;
      }
      if (revision !== visit) return;
    }
    // A slow startup must not overwrite a newer choice made in another tab.
    if (persist) {
      try { localStorage.setItem(key, language); } catch { /* Private browsing may disable storage. */ }
    }
    document.documentElement.lang = language;
    set({ language, starting: false, pending: false, failed: false });
  },
}));

if (useLanguage.getState().starting) void useLanguage.getState().select('en',false);

function languageChanged(event:StorageEvent){
  if(event.key!==key && event.key!==null)return;
  // Read the current preference, not a possibly superseded queued event.
  const value=initialLanguage();
  const state=useLanguage.getState();
  if(value!==state.language || state.pending || state.starting)void state.select(value,false);
}
if(typeof window!=='undefined'){
  window.addEventListener('storage',languageChanged);
  import.meta.hot?.dispose(()=>window.removeEventListener('storage',languageChanged));
}

// Only pass interface copy here. Stored values, place names and member content stay intact.
const vi = (copy: string) => copy;
const singular: Record<string, string> = {
  'quán cà phê':'café', 'bài viết':'post', 'địa điểm':'place', 'lượt thích':'like', 'lần ghé cần gắn địa điểm':'visit without a place',
  'Hôm nay · {n} hoạt động': 'Today · {n} activity',
  'Chia {n} người': 'Split with {n} person',
  '{n} đề xuất chờ duyệt': '{n} pending suggestion',
  'Chuyến đi': 'Trip', 'Cẩm nang': 'Guide', 'Bài viết': 'Post', 'Địa điểm': 'Place',
  'hoạt động đổi giờ':'activity rescheduled', 'ảnh': 'photo', 'ngày': 'day', 'đêm': 'night', 'điểm dừng': 'stop',
  'hoạt động, gồm tên và giờ': 'activity, including name and time',
};
const en = (copy: string, count?: number) => {
  if (count === 1 && Object.hasOwn(singular, copy)) return singular[copy];
  return Object.hasOwn(english, copy) ? english[copy] : copy;
};
export function useTranslate() {
  return useLanguage(state => state.language === 'en' ? en : vi);
}
