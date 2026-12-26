/* eslint-disable @typescript-eslint/no-explicit-any */
import type React from 'react';
// Full runtime controller for Цахилгаан Залуус.
// Preserves all existing Supabase RPCs, live Broadcast sync, GPS tracking,
// Leaflet/Google Maps rendering, chat negotiation, QR/QPay payments, reviews,
// complaints, and admin dashboard.

declare global {
  interface Window {
    supabase: any;
    L: any;
    google: any;
    qrcode: any;
    __gmapReady?: () => void;
    __openPwaInstall?: () => void;
    _tt?: ReturnType<typeof setTimeout>;
    openUserProfile?: (uid: string) => Promise<void>;
    openRequestModal?: (preId: string | null) => void;
    openCancelModal?: (jobId: string) => void;
    openChatModal?: (id: string) => void;
    openPaymentModal?: (jobId: string) => Promise<void>;
    openReviewModal?: (id: string) => void;
    openComplaintModal?: (jobId: string | null, targetId: string) => void;
    openAdminModal?: () => void;
    jobAction?: (jobId: string, action: string, price?: number | null) => Promise<void>;
    shareLink?: (elecId?: string | null) => Promise<void>;
    copyText?: (t: string) => void;
    closeModal?: (id: string) => void;
    openFallbackBank?: (n: string, a: string, amt: number, ref: string) => void;
    markPaid?: (id: string) => Promise<void>;
    resolveComplaint?: (id: string) => Promise<void>;
    saveBankSettings?: (e: Event) => Promise<void>;
    installPwaApp?: () => void;
    setAdminTab?: (t: 'users' | 'complaints' | 'payouts' | 'settings') => void;
    filterAdminUsers?: (q?: string) => void;
    setAdminUserRole?: (r: string) => void;
    clearAdminUserSearch?: () => void;
    filterAdminPayouts?: (q?: string) => void;
    togglePayConfirm?: (checked: boolean) => void;
    revealAndCall?: (jobId: string) => void;
    askDeleteJob?: (jobId: string) => void;
    cancelDeleteJob?: () => void;
    confirmDeleteJob?: (jobId: string) => void;
    openLicenseModal?: (uid: string) => void;
    openJobPhotoModal?: (jobId: string) => void;
    approveCompany?: (uid: string) => Promise<void>;
    resetCompanyApproval?: (uid: string) => Promise<void>;
    askRejectCompany?: (uid: string) => void;
    cancelRejectCompany?: () => void;
    confirmRejectCompany?: (uid: string) => Promise<void>;
    reviewPendingCompanies?: () => void;
    askSuspendUser?: (uid: string) => void;
    cancelSuspendUser?: () => void;
    setSuspendDays?: (days: number) => void;
    confirmSuspendUser?: (uid: string) => Promise<void>;
    unsuspendUser?: (uid: string) => Promise<void>;
    askDeleteUser?: (uid: string) => void;
    cancelDeleteUser?: () => void;
    confirmDeleteUser?: (uid: string) => Promise<void>;
    openSuspendFromComplaint?: (uid: string) => void;
    openPremiumModal?: () => void;
    selectPremiumPlan?: (days: number) => void;
    submitPremiumRequest?: () => Promise<void>;
    adminSetPremium?: (
      uid: string,
      days: number,
      requestId?: string,
    ) => Promise<void>;
    adminRejectPremiumRequest?: (requestId: string) => Promise<void>;
    openWorkActModal?: (jobId: string) => void;
    saveWorkAct?: (jobId: string) => void;
    printWorkAct?: () => void;
    recalcWorkAct?: (jobId: string) => void;
    sendTestPushNotification?: () => Promise<void>;
    switchTab?: (t: 'home' | 'map' | 'jobs' | 'profile' | 'tools') => void;
  }
}

const SUPABASE_URL = 'https://krciuqaeatijpmbrelku.supabase.co';
const SUPABASE_KEY = 'sb_publishable_DFFL3FpLkDHV-ERoyTo-eg_zUrhCPi0';
const SESSION_KEY = 'tz_session_v2';

let initialized = false;
let sb: any = null;
let liveChannel: any = null;
let currentFilter = 'all';
let currentMapFilter: 'all' | 'brigade' | 'electrician' | 'company' | 'jobs' =
  'all';
let currentJobTab = 'active';
let regRole: 'customer' | 'electrician' | 'brigade' | 'company' = 'customer';
let activeChatJobId: string | null = null;
let activeReviewJobId: string | null = null;
let cancelTargetJobId: string | null = null;
let selectedStar = 5;
let compState: {jobId: string | null; targetId: string | null} = {
  jobId: null,
  targetId: null,
};
let regAvatarData = '';
let editAvatarData: string | null = null;
let regLicenseData = '';
let editLicenseData: string | null = null;
let reqPhotoData = '';
let homeSearchQuery = '';
let homeSortBy: 'distance' | 'rating' | 'price' | 'available' = 'distance';
let gMap: any = null;
let gMarkers: any[] = [];
let gInfoWin: any = null;
let gMapLoading = false;
let leafletMap: any = null;
let leafletLayer: any = null;
let gpsWatchId: number | null = null;
let gpsRetryTimer: ReturnType<typeof setTimeout> | null = null;
let liveGpsLocked = false;
let lastServerLoc: {lat: number | null; lng: number | null; time: number} = {
  lat: null,
  lng: null,
  time: 0,
};
let adminTab: 'users' | 'complaints' | 'payouts' | 'settings' = 'users';
let adminUserQuery = '';
let adminUserRole = 'all';
let adminPayoutQuery = '';
let pendingDeleteJobId: string | null = null;
const revealedPhoneJobs = new Set<string>();

function hiddenJobsStorageKey(userId: string): string {
  return `tz_hidden_jobs_${userId}`;
}

function getHiddenJobIds(userId?: string | null): Set<string> {
  if (!userId) return new Set();
  try {
    const raw = localStorage.getItem(hiddenJobsStorageKey(userId));
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function addHiddenJobId(userId: string, jobId: string) {
  const next = getHiddenJobIds(userId);
  next.add(jobId);
  try {
    localStorage.setItem(
      hiddenJobsStorageKey(userId),
      JSON.stringify(Array.from(next)),
    );
  } catch {
    // ignore storage errors
  }
}

const appState: {
  session: {id: string; token: string} | null;
  profile: any | null;
  electricians: any[];
  relatedUsers: Record<string, any>;
  jobs: any[];
  messagesByJob: Record<string, any[]>;
  reviews: any[];
  complaints: any[];
  platformSettings: {
    bank_name: string;
    account_number: string;
    account_holder: string;
    commission_rate: number;
    static_qr_text: string;
    qpay_edge_url: string;
  };
  userLocation: {lat: number; lng: number; label: string};
} = {
  session: null,
  profile: null,
  electricians: [],
  relatedUsers: {},
  jobs: [],
  messagesByJob: {},
  reviews: [],
  complaints: [],
  platformSettings: {
    bank_name: 'Хаан Банк',
    account_number: '5779346403',
    account_holder: 'Цахилгаан Залуус Админ',
    commission_rate: 0.05,
    static_qr_text: '',
    qpay_edge_url: '',
  },
  userLocation: {
    lat: 47.9188,
    lng: 106.9176,
    label: 'Улаанбаатар (GPS хайж байна...)',
  },
};

const COMPANY_META_PREFIX = '__TZ_COMP__';
const JOB_PHOTO_MARKER = '\n__TZ_IMG__:';
type CompanyApprovalStatus = 'pending' | 'approved' | 'rejected';
interface CompanyApprovalRecord {
  status: CompanyApprovalStatus;
  note: string;
  reviewed_at?: string;
}
let companyApprovalsReady = false;
let companyApprovalsById: Record<string, CompanyApprovalRecord> = {};
let rejectingCompanyId: string | null = null;
interface UserSuspensionRecord {
  user_id: string;
  suspended_until: string;
  days: number;
  reason: string;
}
interface ComplaintWarningItem {
  id: string;
  reason: string;
  status: string;
  created_at?: string;
}
let moderationReady = false;
let suspensionsById: Record<string, UserSuspensionRecord> = {};
let myComplaintWarnings: ComplaintWarningItem[] = [];
let suspendingUserId: string | null = null;
let selectedSuspendDays = 3;
let deletingUserId: string | null = null;
let activeProfileUserId: string | null = null;

interface PremiumRecord {
  user_id: string;
  plan_days: number;
  expires_at: string;
}
interface PremiumRequestRecord {
  id: string;
  user_id: string;
  plan_days: number;
  amount_mnt: number;
  status: string;
  note?: string;
  created_at?: string;
}
const PREMIUM_PLANS: {
  days: number;
  price: number;
  label: string;
  badge?: string;
}[] = [{days: 30, price: 9900, label: '1 сар (30 хоног)', badge: 'Онцгой үнэ'}];
let premiumReady = false;
let premiumById: Record<string, PremiumRecord> = {};
let premiumRequests: PremiumRequestRecord[] = [];
let myPremiumRequest: PremiumRequestRecord | null = null;
let selectedPremiumDays = 30;
let premiumSubmitting = false;

const isProv = (r?: string) =>
  r === 'electrician' || r === 'brigade' || r === 'company';
const esc = (s: any = '') =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const safeJsArg = (s: any = '') =>
  esc(
    String(s ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r/g, '')
      .replace(/\n/g, ' '),
  );
const safeHref = (raw?: string): string => {
  const s = String(raw || '').trim();
  if (!s || /[\s"'<>]/.test(s)) return '';
  if (s.startsWith('/')) return s;
  const lower = s.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : '';
};
const safeQrSrc = (raw?: string): string => {
  const s = String(raw || '').trim();
  if (!s || /[\s"'<>]/.test(s)) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) {
    return s;
  }
  if (/^https:\/\//i.test(s)) return s;
  return '';
};
const safeHexColor = (raw?: string, fallback = '#0a192f') =>
  raw && /^#[0-9a-f]{3,8}$/i.test(raw.trim()) ? raw.trim() : fallback;
const fmt = (n: any) => Number(n || 0).toLocaleString('mn-MN') + ' ₮';
const normP = (r: any) => String(r || '').replace(/\D/g, '');
const distKm = (a: number, b: number, c: number, d: number) =>
  6371 *
  2 *
  Math.atan2(
    Math.sqrt(
      Math.sin(((c - a) * Math.PI) / 180 / 2) ** 2 +
        Math.cos((a * Math.PI) / 180) *
          Math.cos((c * Math.PI) / 180) *
          Math.sin(((d - b) * Math.PI) / 180 / 2) ** 2,
    ),
    Math.sqrt(
      1 -
        (Math.sin(((c - a) * Math.PI) / 180 / 2) ** 2 +
          Math.cos((a * Math.PI) / 180) *
            Math.cos((c * Math.PI) / 180) *
            Math.sin(((d - b) * Math.PI) / 180 / 2) ** 2),
    ),
  );
const fmtTime = (i?: string) => {
  if (!i) return '';
  const d = new Date(i);
  return (
    String(d.getHours()).padStart(2, '0') +
    ':' +
    String(d.getMinutes()).padStart(2, '0')
  );
};
const navUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

function el<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function showToast(m: string) {
  const e = el('toast');
  if (!e) return;
  e.textContent = m;
  e.classList.add('show');
  if (window._tt) clearTimeout(window._tt);
  window._tt = setTimeout(() => e.classList.remove('show'), 3200);
}

export function copyText(t: string) {
  navigator.clipboard
    ?.writeText(t)
    .then(
      () => showToast('📋 Хууллаа: ' + t),
      () => showToast('Хуулах: ' + t),
    );
}

function playSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext: typeof AudioContext})
        .webkitAudioContext;
    const c = new AudioCtx();
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(880, c.currentTime);
    g.gain.setValueAtTime(0.1, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.3);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.3);
  } catch {
    // ignore audio errors
  }
}

function stInfo(s: string) {
  return (
    (
      {
        pending: {label: 'Хүлээгдэж буй', cls: 'st-pending'},
        negotiating: {label: 'Үнэ тохиролцож буй', cls: 'st-negotiating'},
        accepted: {label: 'Зөвшөөрсөн', cls: 'st-accepted'},
        completed: {label: 'Дууссан', cls: 'st-completed'},
        rejected: {label: 'Татгалзсан', cls: 'st-rejected'},
        cancelled: {label: 'Цуцалсан', cls: 'st-rejected'},
      } as Record<string, {label: string; cls: string}>
    )[s] || {label: s, cls: 'st-pending'}
  );
}

function makeQr(t: string) {
  try {
    if (!window.qrcode) return '';
    const q = window.qrcode(0, 'M');
    q.addData(t);
    q.make();
    return q.createDataURL(6, 2);
  } catch {
    return '';
  }
}

const safeImg = (u?: string) => {
  const s = String(u || '').trim();
  if (!s || /[\s"'<>]/.test(s)) return '';
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) {
    return s;
  }
  return /^https:\/\//i.test(s) ? s : '';
};

const safeLicenseImg = (u?: string) => {
  const s = String(u || '').trim();
  if (!s || /[\s"'<>]/.test(s)) return '';
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) {
    return s;
  }
  return /^https:\/\//i.test(s) ? s : '';
};

const STORAGE_BUCKET = 'tz-media';
const WORK_ACTS_KEY = 'tz_work_acts_v1';

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length !== 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], {type: mime});
  } catch {
    return null;
  }
}

async function uploadImageToStorage(
  dataUrl: string,
  folder: 'avatars' | 'licenses' | 'jobs',
): Promise<string> {
  if (!sb?.storage || !dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) return dataUrl;
    const uid = appState.profile?.id || appState.session?.id || 'guest';
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `${folder}/${String(uid).replace(/[^a-z0-9_-]/gi, '')}-${Date.now()}-${rand}.jpg`;
    const {error} = await sb.storage
      .from(STORAGE_BUCKET)
      .upload(path, blob, {contentType: blob.type || 'image/jpeg', upsert: true});
    if (error) return dataUrl;
    const {data} = sb.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    const pubUrl = safeImg(data?.publicUrl);
    return pubUrl || dataUrl;
  } catch {
    return dataUrl;
  }
}

function parseCompanyMeta(u: any): {
  isCompany: boolean;
  scope: string;
  licenseUrl: string;
} {
  if (!u) return {isCompany: false, scope: '', licenseUrl: ''};
  if (u.role === 'company') {
    return {
      isCompany: true,
      scope: String(u.equipment || ''),
      licenseUrl: safeLicenseImg(u.license_image_url),
    };
  }
  const rawEq = typeof u.equipment === 'string' ? u.equipment : '';
  if (rawEq.startsWith(COMPANY_META_PREFIX)) {
    try {
      const parsed = JSON.parse(rawEq.slice(COMPANY_META_PREFIX.length));
      return {
        isCompany: true,
        scope: typeof parsed?.s === 'string' ? parsed.s : '',
        licenseUrl: safeLicenseImg(
          typeof parsed?.l === 'string' ? parsed.l : '',
        ),
      };
    } catch {
      return {isCompany: true, scope: '', licenseUrl: ''};
    }
  }
  return {isCompany: false, scope: rawEq, licenseUrl: ''};
}

function encodeCompanyMeta(scope: string, licenseUrl: string): string {
  return (
    COMPANY_META_PREFIX +
    JSON.stringify({
      v: 1,
      s: String(scope || '').trim(),
      l: safeLicenseImg(licenseUrl),
    })
  );
}

function effectiveRole(
  u: any,
): 'customer' | 'electrician' | 'brigade' | 'company' {
  if (!u) return 'customer';
  if (parseCompanyMeta(u).isCompany) return 'company';
  if (u.role === 'brigade') return 'brigade';
  if (u.role === 'electrician') return 'electrician';
  return 'customer';
}

function getCompanyApproval(u: any): CompanyApprovalRecord {
  const id = String(u?.id || '');
  const rec = id ? companyApprovalsById[id] : undefined;
  if (rec && ['approved', 'rejected', 'pending'].includes(rec.status)) {
    return rec;
  }
  return {status: 'pending', note: ''};
}

function isCompanyApproved(u: any): boolean {
  if (effectiveRole(u) !== 'company') return true;
  return getCompanyApproval(u).status === 'approved';
}

function getPendingCompaniesCount(): number {
  return getAllKnownUsers().filter(
    (u) => effectiveRole(u) === 'company' && getCompanyApproval(u).status === 'pending',
  ).length;
}

function companyStatusBadgeHtml(u: any): string {
  if (effectiveRole(u) !== 'company') return '';
  const st = getCompanyApproval(u).status;
  if (st === 'approved') {
    return `<span class="comp-status-approved">✅ Админ баталгаажуулсан</span>`;
  }
  if (st === 'rejected') {
    return `<span class="comp-status-rejected">❌ Баталгаажуулаагүй</span>`;
  }
  return `<span class="comp-status-pending">⏳ Админы шалгалтад</span>`;
}

async function loadCompanyApprovals() {
  if (!sb) return;
  try {
    const {data, error} = await sb.rpc('get_company_approvals_rpc', {
      p_user_id: appState.session?.id || null,
      p_token: appState.session?.token || null,
    });
    if (error || !Array.isArray(data)) {
      companyApprovalsReady = false;
      return;
    }
    companyApprovalsReady = true;
    const next: Record<string, CompanyApprovalRecord> = {};
    data.forEach((row: any) => {
      if (!row?.user_id) return;
      const st = String(row.status || 'pending');
      next[String(row.user_id)] = {
        status:
          st === 'approved' || st === 'rejected' ? st : 'pending',
        note: typeof row.note === 'string' ? row.note : '',
        reviewed_at: row.reviewed_at || undefined,
      };
    });
    companyApprovalsById = next;
  } catch {
    companyApprovalsReady = false;
  }
}

function getActiveSuspension(userId?: string): UserSuspensionRecord | null {
  const id = String(userId || '');
  if (!id) return null;
  const rec = suspensionsById[id];
  if (!rec?.suspended_until) return null;
  const endMs = new Date(rec.suspended_until).getTime();
  if (!Number.isFinite(endMs) || endMs <= Date.now()) return null;
  return rec;
}

function isUserSuspended(userId?: string): boolean {
  return Boolean(getActiveSuspension(userId));
}

function formatSuspendRemaining(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'дууссан';
  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0 && hours > 0) return `${days} хоног ${hours} цаг`;
  if (days > 0) return `${days} хоног`;
  return `${totalHours} цаг`;
}

function formatSuspendDate(iso: string): string {
  try {
    const d = new Date(iso);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${d.getFullYear()}.${mm}.${dd} ${hh}:${mi}`;
  } catch {
    return '';
  }
}

function suspensionBadgeHtml(u: any): string {
  const susp = getActiveSuspension(u?.id);
  if (!susp) return '';
  return `<span class="mod-badge-suspended">⛔ Эрх хаасан • ${formatSuspendRemaining(susp.suspended_until)}</span>`;
}

async function loadModerationState() {
  if (!sb) return;
  try {
    const {data, error} = await sb.rpc('get_moderation_state_rpc', {
      p_user_id: appState.session?.id || null,
      p_token: appState.session?.token || null,
    });
    if (error || !data || typeof data !== 'object') {
      moderationReady = false;
      return;
    }
    moderationReady = true;
    const nextSusp: Record<string, UserSuspensionRecord> = {};
    (Array.isArray(data.suspensions) ? data.suspensions : []).forEach(
      (row: any) => {
        if (!row?.user_id || !row?.suspended_until) return;
        nextSusp[String(row.user_id)] = {
          user_id: String(row.user_id),
          suspended_until: String(row.suspended_until),
          days: Number(row.days) || 3,
          reason: typeof row.reason === 'string' ? row.reason : '',
        };
      },
    );
    suspensionsById = nextSusp;
    myComplaintWarnings = Array.isArray(data.my_warnings)
      ? data.my_warnings.map((w: any) => ({
          id: String(w.id || ''),
          reason: String(w.reason || 'Гомдол'),
          status: String(w.status || 'open'),
          created_at: w.created_at || undefined,
        }))
      : [];
  } catch {
    moderationReady = false;
  }
}

function buildAdminModerationHtml(
  u: any,
  reasonInputId = 'adminSuspendReasonInput',
): string {
  const viewerIsAdmin = Boolean(appState.profile?.is_admin);
  const canModerate =
    viewerIsAdmin &&
    u?.id &&
    !u.is_admin &&
    appState.profile?.id &&
    String(u.id) !== String(appState.profile.id);
  if (!canModerate) return '';
  const activeSusp = getActiveSuspension(u.id);
  const dayChipsHtml = [3, 4, 5, 6, 7, 8, 9, 10]
    .map(
      (d) =>
        `<button type="button" class="admin-day-chip ${selectedSuspendDays === d ? 'active' : ''}" onclick="setSuspendDays(${d})">${d}х</button>`,
    )
    .join('');
  const suspendBoxHtml =
    suspendingUserId === String(u.id)
      ? `<div class="admin-suspend-box"><div style="font-size:11.5px;font-weight:800;color:#9a3412;">⏳ Ажил хийх эрх хаах хугацаа сонгох (3–10 хоног):</div><div class="admin-day-chips">${dayChipsHtml}</div><input class="input" id="${reasonInputId}" type="text" placeholder="Шалтгаан (жнь: Давтан гомдол, хариуцлага алдсан)..." /><div style="display:flex;gap:6px;"><button class="btn btn-red btn-sm" style="flex:1;" type="button" onclick="confirmSuspendUser('${esc(u.id)}')">⛔ ${selectedSuspendDays} хоног хаах</button><button class="btn btn-outline btn-sm" type="button" onclick="cancelSuspendUser()">Болих</button></div></div>`
      : '';
  const deleteBoxHtml =
    deletingUserId === String(u.id)
      ? `<div class="admin-delete-box"><span>🗑️ «${esc(u.full_name || 'Хэрэглэгч')}» аккаунтыг бүрмөсөн устгах уу? Энэ үйлдлийг буцаах боломжгүй.</span><div style="display:flex;gap:6px;"><button class="btn btn-red btn-sm" style="flex:1;" type="button" onclick="confirmDeleteUser('${esc(u.id)}')">🗑️ Устгах</button><button class="btn btn-outline btn-sm" type="button" onclick="cancelDeleteUser()">Болих</button></div></div>`
      : '';
  return `<div class="admin-mod-row">${
    activeSusp
      ? `<button class="btn btn-green btn-sm" style="flex:1;" type="button" onclick="unsuspendUser('${esc(u.id)}')">🔓 Эрх нээх</button>`
      : `<button class="btn btn-outline btn-sm" style="flex:1;color:#9a3412;border-color:#fdba74;" type="button" onclick="askSuspendUser('${esc(u.id)}')">⏳ Эрх хаах (3–10х)</button>`
  }<button class="btn btn-red btn-sm" style="flex:1;" type="button" onclick="askDeleteUser('${esc(u.id)}')">🗑️ Устгах</button></div>${suspendBoxHtml}${deleteBoxHtml}`;
}

function refreshModerationViews() {
  if (el('adminModal')?.classList.contains('open')) {
    renderAdminUsersList();
  }
  const pBox = el('profileModerationBox');
  if (
    pBox &&
    activeProfileUserId &&
    el('profileModal')?.classList.contains('open')
  ) {
    const u =
      appState.relatedUsers[activeProfileUserId] ||
      appState.electricians.find((x) => String(x.id) === activeProfileUserId);
    pBox.innerHTML = u ? buildAdminModerationHtml(u, 'profileSuspendReasonInput') : '';
  }
}

function getActivePremium(userId?: string): PremiumRecord | null {
  const id = String(userId || '');
  if (!id) return null;
  const rec = premiumById[id];
  if (!rec?.expires_at) return null;
  const endMs = new Date(rec.expires_at).getTime();
  if (!Number.isFinite(endMs) || endMs <= Date.now()) return null;
  return rec;
}

function isUserPremium(userId?: string): boolean {
  return Boolean(getActivePremium(userId));
}

function formatPremiumRemaining(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'дууссан';
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `${days} хоног`;
}

function broadcastPremiumIds() {
  const ids = Object.keys(premiumById).filter((uid) => isUserPremium(uid));
  (window as unknown as {__tzPremiumIds?: string[]}).__tzPremiumIds = ids;
  window.dispatchEvent(new CustomEvent('tz-premium-updated', {detail: ids}));
}

async function loadPremiumState() {
  if (!sb) return;
  try {
    const {data, error} = await sb.rpc('get_premium_state_rpc', {
      p_user_id: appState.session?.id || null,
      p_token: appState.session?.token || null,
    });
    if (error || !data || typeof data !== 'object') {
      premiumReady = false;
      broadcastPremiumIds();
      return;
    }
    premiumReady = true;
    const nextActive: Record<string, PremiumRecord> = {};
    (Array.isArray(data.active) ? data.active : []).forEach((row: any) => {
      if (!row?.user_id || !row?.expires_at) return;
      nextActive[String(row.user_id)] = {
        user_id: String(row.user_id),
        plan_days: Number(row.plan_days) || 30,
        expires_at: String(row.expires_at),
      };
    });
    premiumById = nextActive;
    premiumRequests = Array.isArray(data.requests)
      ? data.requests.map((r: any) => ({
          id: String(r.id || ''),
          user_id: String(r.user_id || ''),
          plan_days: Number(r.plan_days) || 30,
          amount_mnt: Number(r.amount_mnt) || 0,
          status: String(r.status || 'pending'),
          note: typeof r.note === 'string' ? r.note : '',
          created_at: r.created_at || undefined,
        }))
      : [];
    myPremiumRequest =
      data.my_request && data.my_request.id
        ? {
            id: String(data.my_request.id),
            user_id: String(data.my_request.user_id || ''),
            plan_days: Number(data.my_request.plan_days) || 30,
            amount_mnt: Number(data.my_request.amount_mnt) || 0,
            status: String(data.my_request.status || 'pending'),
            note:
              typeof data.my_request.note === 'string'
                ? data.my_request.note
                : '',
            created_at: data.my_request.created_at || undefined,
          }
        : null;
  } catch {
    premiumReady = false;
  }
  broadcastPremiumIds();
}

function buildAdminPremiumHtml(u: any): string {
  if (!appState.profile?.is_admin || !u?.id) return '';
  const act = getActivePremium(u.id);
  return `<div class="admin-premium-row"><span class="admin-prem-label">👑 Premium:</span><button class="admin-prem-chip" type="button" onclick="adminSetPremium('${esc(u.id)}',7)">+7х</button><button class="admin-prem-chip" type="button" onclick="adminSetPremium('${esc(u.id)}',30)">+30х</button><button class="admin-prem-chip" type="button" onclick="adminSetPremium('${esc(u.id)}',90)">+90х</button>${
    act
      ? `<button class="btn btn-outline btn-sm" style="padding:3px 7px;font-size:10.5px;color:#b91c1c;border-color:#fca5a5;" type="button" onclick="adminSetPremium('${esc(u.id)}',0)">Цуцлах</button>`
      : ''
  }</div>`;
}

function renderPremiumBanners() {
  const p = appState.profile;
  const active = p ? getActivePremium(p.id) : null;
  const pendingReq = p && myPremiumRequest?.status === 'pending' ? myPremiumRequest : null;

  const homeBox = el('homePremiumBanner');
  if (homeBox) {
    if (active) {
      homeBox.innerHTML = `<div class="premium-offer-card is-active"><div class="premium-offer-top"><div><div class="premium-offer-title">👑 Таны Premium идэвхтэй байна!</div><div class="premium-offer-sub">Таны зар алтан хүрээтэй хамгийн дээр, идэвхтэй статус онцгой гэрэлтэй харагдаж байна. (${formatPremiumRemaining(active.expires_at)} үлдсэн)</div></div><button type="button" class="btn btn-yellow btn-sm" onclick="openPremiumModal()">Сунгах</button></div></div>`;
    } else if (pendingReq) {
      homeBox.innerHTML = `<div class="premium-offer-card"><div class="premium-offer-top"><div><div class="premium-offer-title">⏳ Premium хүсэлт шалгагдаж байна</div><div class="premium-offer-sub">${pendingReq.plan_days} хоногийн багц (${fmt(pendingReq.amount_mnt)}) — Админ баталгаажуулангуут таны зар болон идэвхтэй харагдац онцгой болно.</div></div><button type="button" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,.12);color:#fef08a;border-color:#fbbf24;" onclick="openPremiumModal()">Харах</button></div></div>`;
    } else {
      homeBox.innerHTML = `<div class="premium-offer-card"><div class="premium-offer-top"><div><div class="premium-offer-title">👑 Premium үйлчилгээ — 9,900 ₮</div><div class="premium-offer-sub">Энэ үйлчилгээг <b>9,900 ₮</b>-өөр авснаар таны <b>зар болон идэвхтэй харагдац</b> бусдаас онцгой ялгаран харагдана!</div></div></div><div class="premium-offer-perks"><span class="premium-perk-tag">✨ Зар алтан хүрээтэй дээр гарна</span><span class="premium-perk-tag">🟢 Идэвх онцгой гэрэлтэй</span><span class="premium-perk-tag">📅 30 хоног • 9,900 ₮</span></div><button type="button" class="btn btn-yellow btn-sm btn-full" onclick="openPremiumModal()">👑 9,900 ₮-өөр Premium авах</button></div>`;
    }
  }

  const profBox = el('profilePremiumBox');
  if (profBox && p) {
    profBox.innerHTML = active
      ? `<div class="premium-offer-card is-active" style="margin-top:10px;margin-bottom:4px;"><div class="premium-offer-top"><div><div class="premium-offer-title">👑 Premium гишүүнчлэл идэвхтэй</div><div class="premium-offer-sub">${formatPremiumRemaining(active.expires_at)} үлдсэн • ${formatSuspendDate(active.expires_at)} хүртэл</div></div><button type="button" class="btn btn-yellow btn-sm" onclick="openPremiumModal()">Сунгах</button></div></div>`
      : pendingReq
        ? `<div class="premium-offer-card" style="margin-top:10px;margin-bottom:4px;"><div class="premium-offer-top"><div><div class="premium-offer-title">⏳ Premium хүсэлт хүлээгдэж байна</div><div class="premium-offer-sub">${pendingReq.plan_days} хоног • ${fmt(pendingReq.amount_mnt)}</div></div><button type="button" class="btn btn-yellow btn-sm" onclick="openPremiumModal()">Дэлгэрэнгүй</button></div></div>`
        : `<div class="premium-offer-card" style="margin-top:10px;margin-bottom:4px;"><div class="premium-offer-top"><div><div class="premium-offer-title">👑 Premium — 9,900 ₮</div><div class="premium-offer-sub">Таны зар болон идэвхтэй харагдац онцгой ялгаран хамгийн дээр гарна.</div></div><button type="button" class="btn btn-yellow btn-sm" onclick="openPremiumModal()">Авах</button></div></div>`;
  }
}

function renderPremiumModalContent() {
  const body = el('premiumModalBody');
  if (!body) return;
  const p = appState.profile;
  const s = appState.platformSettings;
  const plan =
    PREMIUM_PLANS.find((x) => x.days === selectedPremiumDays) ||
    PREMIUM_PLANS[0];
  const active = p ? getActivePremium(p.id) : null;
  const pendingReq =
    p && myPremiumRequest?.status === 'pending' ? myPremiumRequest : null;
  const memo = `PREM ${p?.phone ? normP(p.phone) || p.phone : 'УТАС'}`;

  body.innerHTML = `
    <div class="premium-lead-text">
      <b>Premium үйлчилгээг 9,900 ₮-өөр авснаар таны зар болон идэвхтэй харагдац бусдаас онцгой өөрөөр харагдана.</b> Бүх хэрэглэгч, цахилгаанчин, бригад болон компани авах боломжтой.
    </div>
    <div class="premium-compare-grid">
      <div class="premium-preview-box">
        <div class="premium-preview-label">ЭНГИЙН</div>
        <div class="premium-preview-title">Ажлын зар</div>
        <div class="premium-preview-sub">⚪ Энгийн хүрээтэй, ээлжээр харагдана</div>
      </div>
      <div class="premium-preview-box is-gold">
        <div class="premium-badge" style="margin-top:0;margin-bottom:3px;">👑 PREMIUM ЗАР</div>
        <div class="premium-gold-title">Таны зар &amp; Идэвх</div>
        <div class="premium-gold-sub">🟢 Алтан гэрэлтэй дээр гарна</div>
      </div>
    </div>
    ${
      active
        ? `<div class="comp-approval-banner is-approved" style="margin-bottom:10px;">👑 Таны Premium идэвхтэй (${formatPremiumRemaining(active.expires_at)} үлдсэн • ${formatSuspendDate(active.expires_at)} хүртэл).</div>`
        : ''
    }
    ${
      pendingReq
        ? `<div class="comp-approval-banner is-pending" style="margin-bottom:10px;">⏳ Таны <b>${pendingReq.plan_days} хоногийн (${fmt(pendingReq.amount_mnt)})</b> Premium хүсэлт админд очсон байна. Шалгаж баталгаажуулангуут шууд идэвхжинэ.</div>`
        : ''
    }
    <div class="premium-plan-btn active" style="margin:10px 0 12px;cursor:default;">
      <div class="premium-plan-days">👑 ${plan.label}</div>
      <div class="premium-plan-price" style="font-size:20px;margin-top:3px;">${fmt(plan.price)}</div>
      <div class="premium-plan-tag">★ Зар болон идэвхтэй харагдац онцгой ялгарна</div>
    </div>
    <div class="split-box premium-bank-box">
      <div class="split-row"><span>Шилжүүлэх банк:</span><b>${esc(s.bank_name)}</b></div>
      <div class="split-row"><span>Дансны дугаар:</span><span><b>${esc(s.account_number)}</b> <button class="link-btn" type="button" onclick="copyText('${safeJsArg(s.account_number)}')">📋</button></span></div>
      <div class="split-row"><span>Хүлээн авагч:</span><b>${esc(s.account_holder)}</b></div>
      <div class="split-row"><span>Төлөх дүн:</span><b class="premium-price-val">${fmt(plan.price)}</b></div>
      <div class="split-row"><span>Гүйлгээний утга:</span><span><b class="premium-memo-val">${esc(memo)}</b> <button class="link-btn" type="button" onclick="copyText('${safeJsArg(memo)}')">📋</button></span></div>
    </div>
    ${
      !p
        ? `<button type="button" class="btn btn-yellow btn-full" onclick="closeModal('premiumModal');switchTab('profile')">👤 Эхлээд нэвтэрч / бүртгүүлж авах</button>`
        : `<button type="button" class="btn btn-yellow btn-full" ${premiumSubmitting ? 'disabled' : ''} onclick="submitPremiumRequest()">${premiumSubmitting ? '⏳ Илгээж байна...' : `📩 9,900 ₮ шилжүүлсэн — Идэвхжүүлэх хүсэлт`}</button>`
    }
  `;
}

export function openPremiumModal() {
  renderPremiumModalContent();
  openModal('premiumModal');
}

export function selectPremiumPlan(days: number) {
  if (!PREMIUM_PLANS.some((p) => p.days === days)) return;
  selectedPremiumDays = days;
  renderPremiumModalContent();
}

export async function submitPremiumRequest() {
  if (!sb || !appState.session || !appState.profile) {
    showToast('⚠️ Эхлээд нэвтэрнэ үү.');
    closeModal('premiumModal');
    return switchTab('profile');
  }
  if (!premiumReady) {
    return showToast(
      'ℹ️ Premium тохиргоо сервер дээр хараахан хийгдээгүй байна. Админ SQL ажиллуулсны дараа идэвхжинэ.',
    );
  }
  const plan =
    PREMIUM_PLANS.find((x) => x.days === selectedPremiumDays) ||
    PREMIUM_PLANS[0];
  premiumSubmitting = true;
  renderPremiumModalContent();
  try {
    const {data, error} = await sb.rpc('request_premium_rpc', {
      p_user_id: appState.session.id,
      p_token: appState.session.token,
      p_plan_days: plan.days,
      p_amount_mnt: plan.price,
      p_note: `PREM ${normP(appState.profile.phone) || appState.profile.phone}`,
    });
    if (error || data?.error) {
      showToast('⚠️ Хүсэлт илгээхэд алдаа гарлаа.');
    } else {
      notifyLive('premium_update', {
        action: 'request',
        targetId: appState.profile.id,
      });
      await loadPremiumState();
      renderPremiumBanners();
      showToast('📩 Premium хүсэлт админд илгээгдлээ!');
    }
  } finally {
    premiumSubmitting = false;
    renderPremiumModalContent();
  }
}

export async function adminSetPremium(
  uid: string,
  days: number,
  requestId?: string,
) {
  if (!sb || !appState.session || !appState.profile?.is_admin) {
    return showToast('🔒 Зөвхөн админ Premium идэвхжүүлэх эрхтэй.');
  }
  if (!premiumReady) {
    return showToast(
      'ℹ️ Supabase дээр Premium SQL тохиргоо ажиллуулах шаардлагатай.',
    );
  }
  const {data, error} = await sb.rpc('admin_set_premium_rpc', {
    p_admin_id: appState.session.id,
    p_token: appState.session.token,
    p_target_id: uid,
    p_days: days,
    p_request_id: requestId || null,
  });
  if (error || data?.error) {
    return showToast('⚠️ Premium шинэчлэхэд алдаа гарлаа.');
  }
  notifyLive('premium_update', {
    action: days > 0 ? 'activate' : 'revoke',
    targetId: uid,
    days,
  });
  await loadPremiumState();
  renderAll();
  if (el('adminModal')?.classList.contains('open')) {
    openAdminModal();
  }
  if (
    activeProfileUserId === String(uid) &&
    el('profileModal')?.classList.contains('open')
  ) {
    void openUserProfile(uid);
  }
  showToast(
    days > 0
      ? `👑 Premium ${days} хоногоор идэвхжлээ!`
      : '↩️ Premium эрх цуцлагдлаа.',
  );
}

export async function adminRejectPremiumRequest(requestId: string) {
  if (!sb || !appState.session || !appState.profile?.is_admin) {
    return showToast('🔒 Зөвхөн админ.');
  }
  const {data, error} = await sb.rpc('admin_reject_premium_request_rpc', {
    p_admin_id: appState.session.id,
    p_token: appState.session.token,
    p_request_id: requestId,
    p_note: 'Төлбөр баталгаажаагүй тул буцаалаа.',
  });
  if (error || data?.error) {
    return showToast('⚠️ Хүсэлт буцаахад алдаа гарлаа.');
  }
  notifyLive('premium_update', {action: 'reject'});
  await loadPremiumState();
  renderPremiumBanners();
  if (el('adminModal')?.classList.contains('open')) {
    openAdminModal();
  }
  showToast('❌ Premium хүсэлтийг татгалзлаа.');
}

function avHtml(u: any, dot = '') {
  const im = safeImg(u?.avatar_url);
  const role = effectiveRole(u);
  const ini = esc((u?.full_name || 'ЦЗ').slice(0, 2).toUpperCase());
  const cls = role === 'company' ? 'comp' : role === 'brigade' ? 'brig' : '';
  return `<div class="avatar ${cls}">${
    im
      ? `<img src="${im}" alt="" referrerPolicy="no-referrer"/>`
      : role === 'company'
        ? '🏢'
        : role === 'brigade'
          ? '🏗️'
          : ini
  }${dot}</div>`;
}

export function installPwaApp() {
  if (window.__openPwaInstall) {
    window.__openPwaInstall();
  }
}

export async function shareLink(elecId: string | null = null) {
  const PUBLIC_APP_URL = 'https://direct-image-installer.ai.studio';
  const isPrivateHost =
    window.self !== window.top ||
    /ais-dev-|ais-pre-|aistudio\.google\.com/i.test(window.location.hostname);
  let shareUrl = isPrivateHost ? PUBLIC_APP_URL : window.location.href;
  let title = '⚡ Цахилгаан Залуус';
  let text = 'Ойролцоох цахилгаанчин, бригад дуудах апп:';
  try {
    const uObj = new URL(isPrivateHost ? PUBLIC_APP_URL : window.location.href);
    uObj.searchParams.delete('elec');
    if (elecId) {
      uObj.searchParams.set('elec', elecId);
      const u =
        appState.relatedUsers[elecId] ||
        appState.electricians.find((x) => x.id === elecId);
      if (u) {
        const er = effectiveRole(u);
        title = `${er === 'company' ? '🏢' : er === 'brigade' ? '🏗️' : '⚡'} ${u.full_name} — Цахилгаан Залуус`;
        text = `${u.full_name} (${u.district}) — шууд дуудах:`;
      }
    }
    shareUrl = uObj.toString();
  } catch {
    // ignore URL parse error
  }
  if (navigator.share) {
    try {
      await navigator.share({title, text, url: shareUrl});
      return;
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }
  }
  copyText(shareUrl);
}

export function shareMyProfileLink() {
  shareLink(appState.profile?.id || null);
}

export function pickPhoto(
  input: HTMLInputElement,
  prevId: string,
  target: 'reg' | 'edit',
) {
  const f = input.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const x = c.getContext('2d');
      if (!x) return;
      const m = Math.min(im.width, im.height);
      x.drawImage(
        im,
        (im.width - m) / 2,
        (im.height - m) / 2,
        m,
        m,
        0,
        0,
        160,
        160,
      );
      const u = c.toDataURL('image/jpeg', 0.72);
      const prev = el(prevId);
      if (prev) {
        const previewImg = document.createElement('img');
        previewImg.src = safeImg(u);
        previewImg.alt = 'Профайл зураг';
        prev.replaceChildren(previewImg);
      }
      if (target === 'reg') regAvatarData = u;
      else editAvatarData = u;
      showToast('📷 Зураг бэлэн!');
      void uploadImageToStorage(u, 'avatars').then((storedUrl) => {
        if (storedUrl && storedUrl !== u) {
          if (target === 'reg' && regAvatarData === u) regAvatarData = storedUrl;
          else if (target === 'edit' && editAvatarData === u) {
            editAvatarData = storedUrl;
          }
        }
      });
    };
    im.src = String(ev.target?.result || '');
  };
  r.readAsDataURL(f);
}

function updateLicensePreview(target: 'reg' | 'edit', dataUrl: string) {
  const wrap = el(target === 'reg' ? 'regLicensePrevWrap' : 'editLicensePrevWrap');
  const img = el<HTMLImageElement>(
    target === 'reg' ? 'regLicensePrevImg' : 'editLicensePrevImg',
  );
  const clr = el(target === 'reg' ? 'regLicenseClearBtn' : 'editLicenseClearBtn');
  const safe = safeLicenseImg(dataUrl);
  if (safe) {
    if (img) img.src = safe;
    wrap?.classList.add('has-img');
    if (clr) clr.style.display = 'inline-flex';
  } else {
    if (img) img.removeAttribute('src');
    wrap?.classList.remove('has-img');
    if (clr) clr.style.display = 'none';
  }
}

export function pickLicensePhoto(
  input: HTMLInputElement,
  target: 'reg' | 'edit',
) {
  const f = input.files?.[0];
  if (!f) return;
  if (!f.type.startsWith('image/')) {
    input.value = '';
    return showToast('⚠️ Зөвхөн зураг файл (JPG/PNG) сонгоно уу.');
  }
  if (f.size > 15 * 1024 * 1024) {
    input.value = '';
    return showToast('⚠️ Зургийн хэмжээ 15MB-аас бага байх ёстой.');
  }
  const r = new FileReader();
  r.onload = (ev) => {
    const im = new Image();
    im.onload = () => {
      const encode = (maxSide: number, quality: number) => {
        const scale = Math.min(1, maxSide / Math.max(im.width, im.height));
        const w = Math.max(1, Math.round(im.width * scale));
        const h = Math.max(1, Math.round(im.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return '';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(im, 0, 0, w, h);
        return c.toDataURL('image/jpeg', quality);
      };
      let out = encode(680, 0.58);
      if (out.length > 140000) out = encode(520, 0.48);
      if (out.length > 180000) out = encode(420, 0.42);
      if (!out) return showToast('⚠️ Зураг боловсруулж чадсангүй.');
      if (target === 'reg') regLicenseData = out;
      else editLicenseData = out;
      updateLicensePreview(target, out);
      showToast('🛡️ Тусгай зөвшөөрлийн зураг бэлэн!');
      void uploadImageToStorage(out, 'licenses').then((storedUrl) => {
        if (storedUrl && storedUrl !== out) {
          if (target === 'reg' && regLicenseData === out) {
            regLicenseData = storedUrl;
          } else if (target === 'edit' && editLicenseData === out) {
            editLicenseData = storedUrl;
          }
        }
      });
    };
    im.onerror = () => showToast('⚠️ Энэ зураг уншигдсангүй.');
    im.src = String(ev.target?.result || '');
  };
  r.readAsDataURL(f);
}

export function clearLicensePhoto(target: 'reg' | 'edit') {
  if (target === 'reg') regLicenseData = '';
  else editLicenseData = '';
  const inp = el<HTMLInputElement>(
    target === 'reg' ? 'regLicenseInput' : 'editLicenseInput',
  );
  if (inp) inp.value = '';
  updateLicensePreview(target, '');
  showToast('Тусгай зөвшөөрлийн зургийг хаслаа.');
}

export function openLicenseModal(uid: string) {
  const u =
    appState.relatedUsers[uid] || appState.electricians.find((x) => x.id === uid);
  const meta = parseCompanyMeta(u);
  if (!u || !meta.licenseUrl) return;
  const title = el('licenseModalTitle');
  const body = el('licenseModalBody');
  if (title) title.textContent = `🛡️ ${u.full_name} — Зөвшөөрөл`;
  const safeLic = safeLicenseImg(meta.licenseUrl);
  if (body && safeLic) {
    body.innerHTML = `<img class="license-zoom-img" src="${esc(safeLic)}" alt="Тусгай зөвшөөрлийн зураг" referrerPolicy="no-referrer"/><div style="font-size:12px;color:var(--s6);margin-top:8px;text-align:center;">🏢 ${esc(u.full_name)} — Барилгын компанийн тусгай зөвшөөрөл</div>`;
  }
  openModal('licenseModal');
}

function parseJobDesc(raw?: string): {text: string; photoUrl: string} {
  const s = String(raw || '');
  const idx = s.indexOf(JOB_PHOTO_MARKER);
  if (idx === -1) return {text: s, photoUrl: ''};
  const text = s.slice(0, idx).trim();
  const candidate = s.slice(idx + JOB_PHOTO_MARKER.length).trim();
  return {text, photoUrl: safeLicenseImg(candidate)};
}

function encodeJobDesc(text: string, photoUrl: string): string {
  const clean = String(text || '').trim();
  const safe = safeLicenseImg(photoUrl);
  return safe ? `${clean}${JOB_PHOTO_MARKER}${safe}` : clean;
}

function updateReqPhotoPreview(dataUrl: string) {
  const wrap = el('reqPhotoPrevWrap');
  const img = el<HTMLImageElement>('reqPhotoPrevImg');
  const clr = el('reqPhotoClearBtn');
  const safe = safeLicenseImg(dataUrl);
  if (safe) {
    if (img) img.src = safe;
    wrap?.classList.add('has-img');
    if (clr) clr.style.display = 'inline-flex';
  } else {
    if (img) img.removeAttribute('src');
    wrap?.classList.remove('has-img');
    if (clr) clr.style.display = 'none';
  }
}

export function pickJobPhoto(input: HTMLInputElement) {
  const f = input.files?.[0];
  if (!f) return;
  if (!f.type.startsWith('image/')) {
    input.value = '';
    return showToast('⚠️ Зөвхөн зураг файл (JPG/PNG) сонгоно уу.');
  }
  if (f.size > 15 * 1024 * 1024) {
    input.value = '';
    return showToast('⚠️ Зургийн хэмжээ 15MB-аас бага байх ёстой.');
  }
  const r = new FileReader();
  r.onload = (ev) => {
    const im = new Image();
    im.onload = () => {
      const encode = (maxSide: number, quality: number) => {
        const scale = Math.min(1, maxSide / Math.max(im.width, im.height));
        const w = Math.max(1, Math.round(im.width * scale));
        const h = Math.max(1, Math.round(im.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return '';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(im, 0, 0, w, h);
        return c.toDataURL('image/jpeg', quality);
      };
      let out = encode(640, 0.56);
      if (out.length > 130000) out = encode(480, 0.46);
      if (!out) return showToast('⚠️ Зураг боловсруулж чадсангүй.');
      reqPhotoData = out;
      updateReqPhotoPreview(out);
      showToast('📷 Гэмтлийн зураг хавсаргалаа!');
      void uploadImageToStorage(out, 'jobs').then((storedUrl) => {
        if (storedUrl && storedUrl !== out && reqPhotoData === out) {
          reqPhotoData = storedUrl;
        }
      });
    };
    im.onerror = () => showToast('⚠️ Энэ зураг уншигдсангүй.');
    im.src = String(ev.target?.result || '');
  };
  r.readAsDataURL(f);
}

export function clearJobPhoto() {
  reqPhotoData = '';
  const inp = el<HTMLInputElement>('reqPhotoInput');
  if (inp) inp.value = '';
  updateReqPhotoPreview('');
}

export function openJobPhotoModal(jobId: string) {
  const j = appState.jobs.find((x) => String(x.id) === String(jobId));
  if (!j) return;
  const parsed = parseJobDesc(j.description);
  if (!parsed.photoUrl) return;
  const title = el('licenseModalTitle');
  const body = el('licenseModalBody');
  if (title) title.textContent = `📷 Гэмтлийн зураг`;
  const safeJobImg = safeLicenseImg(parsed.photoUrl);
  if (body && safeJobImg) {
    body.innerHTML = `<img class="license-zoom-img" src="${esc(safeJobImg)}" alt="Гэмтлийн зураг" referrerPolicy="no-referrer"/><div style="font-size:12px;color:var(--s6);margin-top:8px;text-align:center;">${esc(j.category)}${parsed.text ? ` — ${esc(parsed.text)}` : ''}</div>`;
  }
  openModal('licenseModal');
}

export function setHomeSearch(q: string) {
  homeSearchQuery = String(q || '');
  const clr = el('homeSearchClearBtn');
  clr?.classList.toggle('show', homeSearchQuery.trim().length > 0);
  renderElecLists();
}

export function clearHomeSearch() {
  homeSearchQuery = '';
  const inp = el<HTMLInputElement>('homeSearchInput');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  el('homeSearchClearBtn')?.classList.remove('show');
  renderElecLists();
}

export function setHomeSort(mode: string) {
  if (
    mode === 'distance' ||
    mode === 'rating' ||
    mode === 'price' ||
    mode === 'available'
  ) {
    homeSortBy = mode;
  } else {
    homeSortBy = 'distance';
  }
  renderElecLists();
}

let cachedVapidPublicKey = '';
let pushSyncState: 'idle' | 'active' | 'not_configured' = 'idle';
let pushSyncedForUserId = '';

const PUSH_ENDPOINT = `${SUPABASE_URL}/functions/v1/send-push`;

function syncNotifButton() {
  const btn = el<HTMLButtonElement>('notifToggleBtn');
  const testBtn = el<HTMLButtonElement>('pushTestBtn');
  if (!btn) return;
  if (!('Notification' in window)) {
    btn.textContent = '🔕 Энэ хөтөч мэдэгдэл дэмжихгүй';
    btn.disabled = true;
    if (testBtn) testBtn.style.display = 'none';
    return;
  }
  if (Notification.permission === 'granted') {
    btn.textContent =
      pushSyncState === 'active'
        ? '🔔 Түгжээтэй үед ч ирэх мэдэгдэл асаалттай'
        : '✅ Дуудлагын мэдэгдэл асаалттай';
    btn.className = 'btn btn-green btn-sm';
    btn.disabled = false;
    if (testBtn) testBtn.style.display = 'inline-flex';
  } else if (Notification.permission === 'denied') {
    btn.textContent = '🔕 Мэдэгдэл хаалттай (Утасны тохиргооноос нээнэ үү)';
    btn.className = 'btn btn-outline btn-sm';
    btn.disabled = false;
    if (testBtn) testBtn.style.display = 'none';
  } else {
    btn.textContent = '🔔 Дуудлагын мэдэгдэл асаах';
    btn.className = 'btn btn-outline btn-sm';
    btn.disabled = false;
    if (testBtn) testBtn.style.display = 'none';
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function resolveVapidPublicKey(): Promise<string> {
  if (cachedVapidPublicKey) return cachedVapidPublicKey;
  const envKey = String(
    (import.meta as any)?.env?.VITE_VAPID_PUBLIC_KEY || '',
  ).trim();
  if (envKey) {
    cachedVapidPublicKey = envKey;
    return envKey;
  }
  try {
    const res = await fetch(PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
      },
      body: JSON.stringify({action: 'get_public_key'}),
    });
    if (!res.ok) return '';
    const data = (await res.json()) as {publicKey?: string};
    const key = typeof data?.publicKey === 'string' ? data.publicKey.trim() : '';
    if (key) cachedVapidPublicKey = key;
    return key;
  } catch {
    return '';
  }
}

export async function registerWebPushSubscription(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  const vapidPublicKey = await resolveVapidPublicKey();
  if (!vapidPublicKey) {
    pushSyncState = 'not_configured';
    syncNotifButton();
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg?.pushManager) return false;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          vapidPublicKey,
        ) as unknown as BufferSource,
      });
    }
    const subJson = sub.toJSON();
    try {
      localStorage.setItem('tz_push_sub', JSON.stringify(subJson));
    } catch {
      // ignore storage errors
    }
    if (sb && appState.session?.id && appState.session?.token) {
      const {error} = await sb.rpc('save_push_subscription_rpc', {
        p_user_id: appState.session.id,
        p_token: appState.session.token,
        p_subscription: subJson,
      });
      if (!error) {
        pushSyncState = 'active';
        pushSyncedForUserId = String(appState.session.id);
        syncNotifButton();
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

async function sendWebPushToUsers(
  targetUserIds: string[],
  title: string,
  body: string,
  url = '/?tab=jobs',
  tag = 'tz-push',
) {
  if (!appState.session?.id || !appState.session?.token) return;
  const targets = targetUserIds.filter((id) => Boolean(id && String(id).trim()));
  if (!targets.length) return;
  try {
    await fetch(PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
      },
      body: JSON.stringify({
        action: 'send',
        userId: appState.session.id,
        token: appState.session.token,
        targetUserIds: targets,
        title,
        body,
        url,
        tag,
      }),
    });
  } catch {
    // non-fatal when offline or Edge Function not deployed yet
  }
}

export async function sendTestPushNotification() {
  if (!appState.session?.id || !appState.session?.token) {
    return showToast('🔐 Эхлээд нэвтэрнэ үү.');
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    await enableNotifications();
    return;
  }
  const ok = await registerWebPushSubscription();
  if (!ok) {
    return showToast(
      'ℹ️ Түгжээтэй үеийн Push хараахан серверт тохируулагдаагүй байна (send-push Edge Function & VAPID).',
    );
  }
  try {
    const res = await fetch(PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
      },
      body: JSON.stringify({
        action: 'test',
        userId: appState.session.id,
        token: appState.session.token,
      }),
    });
    if (!res.ok) {
      return showToast('⚠️ Тест push илгээж чадсангүй.');
    }
    const data = (await res.json()) as {sent?: number};
    if ((data?.sent || 0) > 0) {
      showToast('✅ Тест push илгээгдлээ! Утсаа түгжээд шалгаж үзээрэй.');
    } else {
      showToast('⚠️ Бүртгэлтэй төхөөрөмж олдсонгүй. Дахин зөвшөөрч үзнэ үү.');
    }
  } catch {
    showToast('⚠️ Push сервертэй холбогдож чадсангүй.');
  }
}

export async function enableNotifications() {
  if (!('Notification' in window)) {
    return showToast('⚠️ Энэ хөтөч мэдэгдэл дэмжихгүй байна.');
  }
  if (Notification.permission === 'granted') {
    syncNotifButton();
    void registerWebPushSubscription();
    return showToast('✅ Дуудлагын мэдэгдэл аль хэдийн асаалттай байна.');
  }
  if (Notification.permission === 'denied') {
    syncNotifButton();
    return showToast(
      '⚠️ Хөтчийн тохиргооноос энэ сайтын мэдэгдлийг Allow болгоно уу.',
    );
  }
  try {
    const res = await Notification.requestPermission();
    syncNotifButton();
    if (res === 'granted') {
      void registerWebPushSubscription();
      await sendSystemNotification(
        '⚡ Цахилгаан Залуус',
        'Шинэ дуудлага, чатны мэдэгдэл амжилттай аслаа!',
        true,
      );
      showToast('🔔 Мэдэгдэл амжилттай аслаа!');
    } else {
      showToast('Мэдэгдэл идэвхжээгүй.');
    }
  } catch {
    showToast('⚠️ Мэдэгдэл асаахад алдаа гарлаа.');
  }
}

async function sendSystemNotification(
  title: string,
  body: string,
  forceShow = false,
) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }
  if (!forceShow && document.visibilityState === 'visible') return;
  try {
    navigator.vibrate?.([150, 80, 150]);
  } catch {
    // ignore vibrate errors
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.showNotification) {
      await reg.showNotification(title, {
        body,
        icon: '/notif-bolt-icon.png',
        badge: '/notif-badge-bolt.png',
        tag: 'tz-alert',
      });
      return;
    }
    new Notification(title, {body, icon: '/notif-bolt-icon.png'});
  } catch {
    // ignore notification errors
  }
}

function setupLiveSync() {
  if (!sb) return;
  if (liveChannel) sb.removeChannel(liveChannel);
  liveChannel = sb
    .channel('tz-broadcast-live', {config: {broadcast: {self: false}}})
    .on('broadcast', {event: 'sync'}, async ({payload}: any) => {
      if (
        payload?.type === 'new_job' &&
        appState.profile?.id === payload.electricianId
      ) {
        playSound();
        showToast('⚡ Шинэ дуудлага ирлээ!');
        void sendSystemNotification(
          '⚡ Шинэ дуудлага ирлээ!',
          '«Захиалга» хэсэгт орж дуудлагаа шалгаарай.',
        );
      } else if (
        payload?.type === 'job_update' &&
        appState.profile?.id === payload.toUserId
      ) {
        playSound();
        showToast('📋 Захиалгын төлөв шинэчлэгдлээ!');
        void sendSystemNotification(
          '📋 Захиалгын төлөв өөрчлөгдлөө',
          '«Захиалга» хэсэгт орж дэлгэрэнгүйг харна уу.',
        );
      } else if (
        payload?.type === 'new_msg' &&
        appState.profile?.id === payload.toUserId
      ) {
        playSound();
        if (activeChatJobId !== payload.jobId) showToast('💬 Шинэ мессеж!');
        void sendSystemNotification(
          '💬 Шинэ мессеж ирлээ',
          'Чат руу орж хариулна уу.',
        );
      } else if (payload?.type === 'complaint') {
        if (appState.profile?.is_admin) {
          playSound();
          showToast('🚨 Шинэ гомдол ирлээ!');
          void sendSystemNotification(
            '🚨 Шинэ гомдол ирлээ',
            'Админ хэсгээс шалгана уу.',
          );
        }
        if (
          appState.profile?.id &&
          payload.targetId &&
          String(payload.targetId) === String(appState.profile.id)
        ) {
          playSound();
          showToast(
            `⚠️ Анхааруулга: Танд гомдол ирлээ (${payload.reason || 'Шинэ гомдол'}).`,
          );
          void sendSystemNotification(
            '⚠️ Анхааруулга: Танд гомдол бүртгэгдлээ',
            `Шалтгаан: ${payload.reason || 'Хэрэглэгчийн гомдол'}. Олон гомдол ирвэл ажил хийх эрх түр хаагдаж болзошгүй.`,
          );
        }
      } else if (
        payload?.type === 'account_deleted' &&
        appState.profile?.id &&
        String(payload.targetId) === String(appState.profile.id)
      ) {
        appState.session = null;
        appState.profile = null;
        localStorage.removeItem(SESSION_KEY);
        showToast('⛔ Таны аккаунтыг админ устгасан байна.');
      } else if (
        payload?.type === 'moderation_update' &&
        appState.profile?.id &&
        String(payload.targetId) === String(appState.profile.id)
      ) {
        playSound();
        showToast(
          payload.action === 'suspend'
            ? `⛔ Таны ажил хийх эрхийг ${payload.days || ''} хоногоор түр хаалаа.`
            : '🔓 Таны ажил хийх эрх дахин нээгдлээ!',
        );
      } else if (payload?.type === 'premium_update') {
        if (
          payload.action === 'activate' &&
          appState.profile?.id &&
          String(payload.targetId) === String(appState.profile.id)
        ) {
          playSound();
          showToast(
            `👑 Баяр хүргэе! Таны Premium ${payload.days || ''} хоногоор идэвхжлээ!`,
          );
          void sendSystemNotification(
            '👑 Premium идэвхжлээ!',
            'Таны зар болон идэвхтэй харагдац одоо онцгой ялгаран харагдана.',
          );
        } else if (payload.action === 'request' && appState.profile?.is_admin) {
          playSound();
          showToast('👑 Шинэ Premium хүсэлт ирлээ!');
        }
      }
      await loadServer();
    })
    .subscribe();
}

const notifyLive = (t: string, ex: Record<string, any> = {}) => {
  liveChannel?.send({type: 'broadcast', event: 'sync', payload: {type: t, ...ex}});
  if (t === 'new_job' && ex.electricianId) {
    void sendWebPushToUsers(
      [String(ex.electricianId)],
      '⚡ Шинэ дуудлага ирлээ!',
      '«Захиалга» хэсэгт орж дуудлагаа шалгаарай.',
      '/?tab=jobs',
      'tz-new-job',
    );
  } else if (t === 'job_update' && ex.toUserId) {
    void sendWebPushToUsers(
      [String(ex.toUserId)],
      '📋 Захиалгын төлөв өөрчлөгдлөө',
      '«Захиалга» хэсэгт орж дэлгэрэнгүйг харна уу.',
      '/?tab=jobs',
      'tz-job-update',
    );
  } else if (t === 'new_msg' && ex.toUserId) {
    void sendWebPushToUsers(
      [String(ex.toUserId)],
      '💬 Шинэ мессеж ирлээ',
      'Чат руу орж хариулна уу.',
      '/?tab=jobs',
      'tz-new-msg',
    );
  } else if (t === 'complaint' && ex.targetId) {
    void sendWebPushToUsers(
      [String(ex.targetId)],
      '⚠️ Анхааруулга: Танд гомдол бүртгэгдлээ',
      `Шалтгаан: ${String(ex.reason || 'Хэрэглэгчийн гомдол')}`,
      '/?tab=profile',
      'tz-complaint',
    );
  } else if (
    t === 'premium_update' &&
    ex.action === 'activate' &&
    ex.targetId
  ) {
    void sendWebPushToUsers(
      [String(ex.targetId)],
      '👑 Premium идэвхжлээ!',
      'Таны зар болон идэвхтэй харагдац одоо онцгой ялгаран харагдана.',
      '/?tab=profile',
      'tz-premium',
    );
  }
};

export function startLiveGPS(force = false) {
  const dot = el('gpsStatusDot');
  const txt = el('gpsAddressText');
  if (!navigator.geolocation) {
    if (dot) dot.textContent = '⚠️';
    if (txt) txt.textContent = 'GPS дэмжихгүй';
    return;
  }
  if (gpsWatchId !== null && !force) return;
  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
  }
  if (dot) dot.textContent = '📡';
  gpsWatchId = navigator.geolocation.watchPosition(
    async (pos) => {
      if (gpsRetryTimer) clearTimeout(gpsRetryTimer);
      const was = liveGpsLocked;
      liveGpsLocked = true;
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const acc = Math.round(pos.coords.accuracy || 0);
      if (dot) dot.textContent = '🟢';
      await handleLiveCoords(
        lat,
        lng,
        `Шууд GPS (±${acc}м: ${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        !was,
      );
      if (!was) {
        if (gMap) gMap.setCenter({lat, lng});
        if (leafletMap) leafletMap.setView([lat, lng], 14);
      }
    },
    (err) => {
      if (dot) dot.textContent = '🔴';
      if (gpsWatchId !== null) {
        navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
      }
      if (
        location.protocol !== 'https:' &&
        location.hostname !== 'localhost'
      ) {
        if (txt) txt.textContent = '⚠️ https:// линкээр нээнэ үү';
        return;
      }
      if (txt) {
        txt.textContent =
          err.code === 1
            ? 'Location зөвшөөрлөө нээнэ үү'
            : 'Утасны Location асаана уу...';
      }
      if (gpsRetryTimer) clearTimeout(gpsRetryTimer);
      gpsRetryTimer = setTimeout(() => startLiveGPS(true), 5000);
    },
    {enableHighAccuracy: true, maximumAge: 3000, timeout: 10000},
  );
}

async function handleLiveCoords(
  lat: number,
  lng: number,
  label: string,
  forceSync = false,
) {
  appState.userLocation = {lat, lng, label};
  const txt = el('gpsAddressText');
  if (txt) txt.textContent = label;
  renderElecLists();
  refreshActiveMap();
  const now = Date.now();
  const mv =
    lastServerLoc.lat !== null && lastServerLoc.lng !== null
      ? distKm(lastServerLoc.lat, lastServerLoc.lng, lat, lng)
      : 999;
  const elapsed = now - lastServerLoc.time;
  if (
    sb &&
    appState.session &&
    appState.profile &&
    navigator.onLine &&
    (forceSync ||
      lastServerLoc.lat === null ||
      (mv >= 0.03 && elapsed >= 5000) ||
      (mv >= 0.005 && elapsed >= 15000))
  ) {
    lastServerLoc = {lat, lng, time: now};
    appState.profile.lat = lat;
    appState.profile.lng = lng;
    await sb.rpc('update_my_profile', {
      p_user_id: appState.session.id,
      p_token: appState.session.token,
      p_lat: lat,
      p_lng: lng,
      p_is_available: null,
      p_bank_name: null,
      p_bank_acc: null,
      p_bank_holder: null,
      p_bio: null,
      p_avatar_url: null,
      p_team_size: null,
      p_leader_name: null,
      p_equipment: null,
    });
  }
}

export function centerOnMyGPS() {
  startLiveGPS(true);
  const l = appState.userLocation;
  if (gMap) gMap.setCenter({lat: l.lat, lng: l.lng});
  if (leafletMap) leafletMap.setView([l.lat, l.lng], 14);
  if (liveGpsLocked) {
    handleLiveCoords(l.lat, l.lng, l.label, true);
    showToast('📍 Байршил шинэчлэгдлээ');
  } else {
    showToast('📡 Location шалгаж байна...');
  }
}

async function loadServer() {
  if (!sb) return;
  try {
    const {data: boot} = await sb.rpc('get_public_bootstrap');
    if (boot) {
      if (boot.settings) appState.platformSettings = boot.settings;
      appState.electricians = boot.electricians || [];
      appState.reviews = boot.reviews || [];
      appState.electricians.forEach((e: any) => {
        appState.relatedUsers[e.id] = e;
      });
    }
    if (appState.session?.id && appState.session?.token) {
      const {data: dash} = await sb.rpc('get_my_dashboard', {
        p_user_id: appState.session.id,
        p_token: appState.session.token,
      });
      if (dash && !dash.error && dash.profile) {
        appState.profile = dash.profile;
        appState.jobs = dash.jobs || [];
        appState.complaints = dash.complaints || [];
        (dash.users || []).forEach((u: any) => {
          appState.relatedUsers[u.id] = u;
        });
        appState.messagesByJob = {};
        (dash.messages || []).forEach((m: any) => {
          (appState.messagesByJob[m.job_id] ||= []).push(m);
        });
        if (!liveGpsLocked) {
          appState.userLocation = {
            lat: dash.profile.lat,
            lng: dash.profile.lng,
            label: `${dash.profile.district} (${Number(dash.profile.lat).toFixed(4)}, ${Number(dash.profile.lng).toFixed(4)})`,
          };
        }
      } else if (dash?.error === 'unauthorized') {
        appState.session = null;
        appState.profile = null;
        localStorage.removeItem(SESSION_KEY);
      }
    } else {
      appState.profile = null;
      appState.jobs = [];
      appState.complaints = [];
      appState.messagesByJob = {};
    }
  } catch {
    // stay functional with cached state when offline
  }
  await loadCompanyApprovals();
  await loadModerationState();
  await loadPremiumState();
  renderAll();
  if (activeChatJobId) renderChatModal();
  if (
    appState.profile?.id &&
    pushSyncedForUserId !== String(appState.profile.id) &&
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted'
  ) {
    void registerWebPushSubscription();
  }
}

const SAMPLE_PERSON_NAMES = [
  'Б.Тэмүүлэн',
  'Д.Бат-Эрдэнэ',
  'О.Мөнхбат',
  'С.Төгөлдөр',
  'Н.Ганбаатар',
  'Ц.Энхжин',
  'Т.Баяржаргал',
  'Э.Амарсанаа',
];
const SAMPLE_BRIGADE_NAMES = [
  'Алтан Гэрэл Бригад',
  'Цахилгаан Хүч Бригад',
  'Тэнгэр Монтаж Бригад',
  'Итгэл Баг',
  'Хурд Энержи Бригад',
];
const SAMPLE_COMPANY_NAMES = [
  'Монгол Билд ХХК',
  'Эрчим Констракшн ХХК',
  'Солонго Барилга ХХК',
  'Алтан Орд Билдинг ХХК',
  'Төв Монтаж ХХК',
];
const SAMPLE_LEADER_NAMES = [
  'Б.Ганзориг',
  'С.Оюунбаатар',
  'П.Даваадорж',
  'Н.Цогтбаяр',
  'Э.Мөнх-Эрдэнэ',
];
const SAMPLE_DIRECTOR_NAMES = [
  'Б.Энхбаяр',
  'Г.Батболд',
  'Т.Баярсайхан',
  'Д.Мөнх-Очир',
  'Ч.Баатарсүрэн',
];
const SAMPLE_MASKED_PHONES = [
  '99******',
  '88******',
  '95******',
  '94******',
  '80******',
  '91******',
];
const SAMPLE_DISTRICTS = [
  'Баянзүрх',
  'Сүхбаатар',
  'Хан-Уул',
  'Баянгол',
  'Сонгинохайрхан',
  'Чингэлтэй',
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function randomizeFormPlaceholders(
  r: 'customer' | 'electrician' | 'brigade' | 'company' = regRole,
) {
  const loginPhone = el<HTMLInputElement>('loginPhone');
  const regPhone = el<HTMLInputElement>('regPhone');
  const regName = el<HTMLInputElement>('regName');
  const regDistrict = el<HTMLInputElement>('regDistrict');
  const regLeader = el<HTMLInputElement>('regLeader');
  const regDirector = el<HTMLInputElement>('regCompanyDirector');

  if (loginPhone) loginPhone.placeholder = pickRandom(SAMPLE_MASKED_PHONES);
  if (regPhone) regPhone.placeholder = pickRandom(SAMPLE_MASKED_PHONES);
  if (regDistrict) regDistrict.placeholder = `Жнь: ${pickRandom(SAMPLE_DISTRICTS)}`;
  if (regLeader) regLeader.placeholder = `Жнь: ${pickRandom(SAMPLE_LEADER_NAMES)}`;
  if (regDirector)
    regDirector.placeholder = `Жнь: ${pickRandom(SAMPLE_DIRECTOR_NAMES)}`;
  if (regName) {
    regName.placeholder =
      r === 'company'
        ? `Жнь: ${pickRandom(SAMPLE_COMPANY_NAMES)}`
        : r === 'brigade'
          ? `Жнь: ${pickRandom(SAMPLE_BRIGADE_NAMES)}`
          : `Жнь: ${pickRandom(SAMPLE_PERSON_NAMES)}`;
  }
}

export function setAuthMode(m: 'login' | 'register') {
  el('authLoginTab')?.classList.toggle('active', m === 'login');
  el('authRegTab')?.classList.toggle('active', m === 'register');
  const lf = el('loginForm');
  const rf = el('registerForm');
  if (lf) lf.style.display = m === 'login' ? 'block' : 'none';
  if (rf) rf.style.display = m === 'register' ? 'block' : 'none';
  randomizeFormPlaceholders(regRole);
}

export function setRegRole(
  r: 'customer' | 'electrician' | 'brigade' | 'company',
) {
  regRole = r;
  el('regCustTab')?.classList.toggle('active', r === 'customer');
  el('regElecTab')?.classList.toggle('active', r === 'electrician');
  el('regBrigTab')?.classList.toggle('active', r === 'brigade');
  el('regCompTab')?.classList.toggle('active', r === 'company');
  const pf = el('providerRegFields');
  const bf = el('brigadeRegFields');
  const cf = el('companyRegFields');
  if (pf) pf.style.display = isProv(r) ? 'block' : 'none';
  if (bf) bf.style.display = r === 'brigade' ? 'block' : 'none';
  if (cf) cf.style.display = r === 'company' ? 'block' : 'none';
  const lbl = el('regNameLabel');
  const bioLbl = el('regBioLabel');
  const bioInp = el<HTMLTextAreaElement>('regBio');
  const avHelp = el('regAvatarHelp');
  const specsInp = el<HTMLInputElement>('regSpecs');
  if (lbl) {
    lbl.textContent =
      r === 'company'
        ? 'Компанийн нэр *'
        : r === 'brigade'
          ? 'Бригадын нэр *'
          : 'Овог, Нэр *';
  }
  randomizeFormPlaceholders(r);
  if (bioLbl) {
    bioLbl.textContent =
      r === 'company' ? 'Компанийн танилцуулга *' : 'Танилцуулга (Bio)';
  }
  if (bioInp) {
    bioInp.required = r === 'company';
    bioInp.rows = r === 'company' ? 3 : 2;
    bioInp.placeholder =
      r === 'company'
        ? 'Үйл ажиллагааны чиглэл, хэрэгжүүлсэн төсөл, туршлага, давуу тал...'
        : 'Туршлага, онцлог, давуу тал...';
  }
  if (avHelp) {
    avHelp.textContent =
      r === 'company' ? 'Компанийн лого / зураг' : 'Профайл / Лого зураг';
  }
  if (specsInp && r === 'company') {
    specsInp.value = 'Барилга угсралт, Цахилгаан монтаж, Зураг төсөл';
  } else if (
    specsInp &&
    r === 'electrician' &&
    specsInp.value === 'Барилга угсралт, Цахилгаан монтаж, Зураг төсөл'
  ) {
    specsInp.value = 'Орон сууцны монтаж, Щит угсралт, Разетка солилт';
  }
}

export async function handleRegister(e: React.FormEvent) {
  e.preventDefault();
  if (!sb) return showToast('⚠️ Интернэт холболтоо шалгана уу.');
  const p = normP(el<HTMLInputElement>('regPhone')?.value);
  const pin = el<HTMLInputElement>('regPassword')?.value || '';
  if (p.length < 8) return showToast('⚠️ 8 оронтой дугаар оруулна уу.');
  const b = el<HTMLButtonElement>('regSubmitBtn');
  if (b) {
    b.disabled = true;
    b.textContent = 'Бүртгэж байна...';
  }
  const l = appState.userLocation;
  const fullName = el<HTMLInputElement>('regName')?.value.trim() || '';
  const isComp = regRole === 'company';
  const bioVal = el<HTMLTextAreaElement>('regBio')?.value.trim() || '';
  if (isComp && !bioVal) {
    if (b) {
      b.disabled = false;
      b.textContent = '✅ Бүртгүүлэх';
    }
    return showToast('⚠️ Компанийн танилцуулгаа оруулна уу.');
  }
  const serverRole = isComp ? 'brigade' : regRole;
  const teamSize = isComp
    ? Number(el<HTMLInputElement>('regCompanySize')?.value) || 10
    : regRole === 'brigade'
      ? Number(el<HTMLInputElement>('regTeamSize')?.value) || 4
      : 1;
  const leaderName = isComp
    ? el<HTMLInputElement>('regCompanyDirector')?.value.trim() || ''
    : regRole === 'brigade'
      ? el<HTMLInputElement>('regLeader')?.value.trim() || ''
      : '';
  const equipmentVal = isComp
    ? encodeCompanyMeta(
        el<HTMLInputElement>('regCompanyScope')?.value.trim() || '',
        regLicenseData,
      )
    : regRole === 'brigade'
      ? el<HTMLInputElement>('regEquipment')?.value.trim() || ''
      : '';
  const {data, error} = await sb.rpc('register_phone_user', {
    p_role: serverRole,
    p_full_name: fullName,
    p_phone: p,
    p_pin: pin,
    p_district: el<HTMLInputElement>('regDistrict')?.value.trim() || '',
    p_lat: l.lat,
    p_lng: l.lng,
    p_exp: isProv(regRole)
      ? Number(el<HTMLInputElement>('regExp')?.value) || 2
      : 1,
    p_fee: isProv(regRole)
      ? Number(el<HTMLInputElement>('regFee')?.value) || 40000
      : 40000,
    p_specs: isProv(regRole)
      ? (el<HTMLInputElement>('regSpecs')?.value || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    p_bio: bioVal,
    p_bank_name: isProv(regRole)
      ? el<HTMLSelectElement>('regBankName')?.value || ''
      : '',
    p_bank_acc: isProv(regRole)
      ? el<HTMLInputElement>('regBankAcc')?.value.trim() || ''
      : '',
    p_bank_holder: isProv(regRole)
      ? el<HTMLInputElement>('regBankHolder')?.value.trim() || fullName
      : '',
    p_avatar_url: regAvatarData,
    p_team_size: teamSize,
    p_leader_name: leaderName,
    p_equipment: equipmentVal,
  });
  if (b) {
    b.disabled = false;
    b.textContent = '✅ Бүртгүүлэх';
  }
  if (error) {
    if (isComp && /too long|character varying/i.test(error.message || '')) {
      return showToast(
        '⚠️ Зөвшөөрлийн зураг хэт том байна. Илүү жижиг зураг сонгоно уу.',
      );
    }
    return showToast('❌ ' + error.message);
  }
  if (data?.error) return showToast('❌ ' + data.error);
  appState.session = {id: data.user.id, token: data.user.session_token};
  localStorage.setItem(SESSION_KEY, JSON.stringify(appState.session));
  regAvatarData = '';
  regLicenseData = '';
  updateLicensePreview('reg', '');
  await loadServer();
  notifyLive('user_update');
  switchTab('home');
  showToast(
    isComp
      ? '🏢 Компани бүртгэгдлээ! Админ шалгаж баталгаажуулсны дараа нийтэд харагдана.'
      : '🎉 Амжилттай бүртгэгдлээ!',
  );
}

export async function handleLogin(e: React.FormEvent) {
  e.preventDefault();
  if (!sb) return showToast('⚠️ Интернэт холболтоо шалгана уу.');
  const p = normP(el<HTMLInputElement>('loginPhone')?.value);
  const pin = el<HTMLInputElement>('loginPassword')?.value || '';
  const b = el<HTMLButtonElement>('loginSubmitBtn');
  if (b) b.disabled = true;
  const {data, error} = await sb.rpc('login_phone_user', {
    p_phone: p,
    p_pin: pin,
  });
  if (b) b.disabled = false;
  if (error) return showToast('❌ ' + error.message);
  if (data?.error) return showToast('❌ ' + data.error);
  appState.session = {id: data.user.id, token: data.user.session_token};
  localStorage.setItem(SESSION_KEY, JSON.stringify(appState.session));
  await loadServer();
  switchTab('home');
  showToast('✅ Нэвтэрлээ!');
}

export function handleLogout() {
  appState.session = null;
  appState.profile = null;
  appState.jobs = [];
  appState.complaints = [];
  editAvatarData = null;
  editLicenseData = null;
  localStorage.removeItem(SESSION_KEY);
  renderAll();
  showToast('Гарлаа.');
}

export async function saveProfileDetails(e: React.FormEvent) {
  e.preventDefault();
  if (!sb || !appState.session || !appState.profile) return;
  const er = effectiveRole(appState.profile);
  const isB = er === 'brigade';
  const isComp = er === 'company';
  const currentMeta = parseCompanyMeta(appState.profile);
  const nextLicense =
    editLicenseData === null ? currentMeta.licenseUrl : editLicenseData;
  const {data, error} = await sb.rpc('update_my_profile', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_lat: null,
    p_lng: null,
    p_is_available: null,
    p_bank_name: null,
    p_bank_acc: null,
    p_bank_holder: null,
    p_bio: el<HTMLTextAreaElement>('editBio')?.value.trim() || '',
    p_avatar_url: editAvatarData,
    p_team_size: isComp
      ? Number(el<HTMLInputElement>('editCompanySize')?.value) || 10
      : isB
        ? Number(el<HTMLInputElement>('editTeamSize')?.value)
        : null,
    p_leader_name: isComp
      ? el<HTMLInputElement>('editCompanyDirector')?.value.trim() || ''
      : isB
        ? el<HTMLInputElement>('editLeader')?.value.trim() || ''
        : null,
    p_equipment: isComp
      ? encodeCompanyMeta(
          el<HTMLInputElement>('editCompanyScope')?.value.trim() || '',
          nextLicense,
        )
      : isB
        ? el<HTMLInputElement>('editEquipment')?.value.trim() || ''
        : null,
  });
  if (error || data?.error) {
    const msg = error?.message || data?.error || 'Алдаа гарлаа';
    if (isComp && /too long|character varying/i.test(msg)) {
      return showToast(
        '⚠️ Зөвшөөрлийн зураг хэт том байна. Илүү жижиг зураг сонгоно уу.',
      );
    }
    return showToast('❌ ' + msg);
  }
  editAvatarData = null;
  editLicenseData = null;
  await loadServer();
  notifyLive('user_update');
  showToast('✅ Мэдээлэл хадгалагдлаа!');
}

export async function saveMyBankAccount(e: React.FormEvent) {
  e.preventDefault();
  if (!sb || !appState.session) return;
  await sb.rpc('update_my_profile', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_lat: null,
    p_lng: null,
    p_is_available: null,
    p_bank_name: el<HTMLSelectElement>('myBankName')?.value || '',
    p_bank_acc: el<HTMLInputElement>('myBankAcc')?.value.trim() || '',
    p_bank_holder: el<HTMLInputElement>('myBankHolder')?.value.trim() || '',
    p_bio: null,
    p_avatar_url: null,
    p_team_size: null,
    p_leader_name: null,
    p_equipment: null,
  });
  await loadServer();
  showToast('✅ Данс хадгалагдлаа!');
}

function initMapIfNeeded() {
  const g = localStorage.getItem('tz_gmap_key') || '';
  const hasG = g.length > 10;
  const title = el('mapEngineTitle');
  if (title)
    title.textContent = hasG ? '🗺️ Google Maps' : '🗺️ Газрын зураг (OSM)';
  if (hasG) {
    if (window.google?.maps) {
      renderGoogleMap();
      return;
    }
    if (!gMapLoading) {
      gMapLoading = true;
      window.__gmapReady = () => renderGoogleMap();
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(g)}&callback=__gmapReady`;
      s.async = true;
      s.onerror = () => renderLeafletMap();
      document.head.appendChild(s);
    }
  } else {
    renderLeafletMap();
  }
}

function refreshActiveMap() {
  if (gMap) renderGoogleMap();
  else if (leafletMap) renderLeafletMarkers();
}

function getMapPeers() {
  const p = appState.profile;
  const l = appState.userLocation;
  const viewerIsProv = Boolean(p && isProv(p.role));
  const activeFilter =
    currentMapFilter === 'jobs' && !viewerIsProv ? 'all' : currentMapFilter;

  const jobPeers: any[] = [];
  if (viewerIsProv && (activeFilter === 'all' || activeFilter === 'jobs')) {
    const seen = new Set();
    appState.jobs
      .filter(
        (j) =>
          j.electrician_id === p.id &&
          ['pending', 'negotiating', 'accepted'].includes(j.status),
      )
      .forEach((j) => {
        const c = appState.relatedUsers[j.customer_id];
        if (!c || seen.has(c.id)) return;
        seen.add(c.id);
        jobPeers.push({
          ...c,
          peerType: 'job',
          lat: j.lat || c.lat,
          lng: j.lng || c.lng,
          jobCategory: j.category,
          distance: distKm(l.lat, l.lng, j.lat || c.lat, j.lng || c.lng),
        });
      });
  }

  if (activeFilter === 'jobs') {
    return jobPeers;
  }

  const providerPeers = getSortedElecs()
    .filter((e) => !p || e.id !== p.id)
    .filter((e) => {
      const r = effectiveRole(e);
      if (activeFilter === 'brigade') return r === 'brigade';
      if (activeFilter === 'electrician') return r === 'electrician';
      if (activeFilter === 'company') return r === 'company';
      return true;
    })
    .map((e) => ({...e, peerType: 'provider'}));

  return [...jobPeers, ...providerPeers];
}

function renderGoogleMap() {
  const canvas = el('mapCanvas');
  if (!canvas || !window.google?.maps) return;
  const l = appState.userLocation;
  if (!gMap) {
    gMap = new window.google.maps.Map(canvas, {
      center: {lat: l.lat, lng: l.lng},
      zoom: 13,
      mapTypeControl: false,
      streetViewControl: false,
    });
    gInfoWin = new window.google.maps.InfoWindow();
    gMap.addListener('click', (ev: any) => {
      handleLiveCoords(
        ev.latLng.lat(),
        ev.latLng.lng(),
        `Сонгосон цэг (${ev.latLng.lat().toFixed(4)}, ${ev.latLng.lng().toFixed(4)})`,
        true,
      );
      showToast('📍 Байршил шинэчлэгдлээ');
    });
  }
  gMarkers.forEach((m) => m.setMap(null));
  gMarkers = [];
  gMarkers.push(
    new window.google.maps.Marker({
      position: {lat: l.lat, lng: l.lng},
      map: gMap,
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: 9,
        fillColor: '#2563eb',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 3,
      },
    }),
  );
  let near = 0;
  const viewerIsProv = Boolean(
    appState.profile && isProv(appState.profile.role),
  );
  const peers = getMapPeers();
  peers.forEach((u: any) => {
    if (u.distance <= 5) near++;
    const isPeerJob = u.peerType === 'job';
    const role = effectiveRole(u);
    const isB = !isPeerJob && role === 'brigade';
    const isComp = !isPeerJob && role === 'company';
    const prov = !isPeerJob;
    const meta = parseCompanyMeta(u);
    const st = getStats(u.id);
    const mk = new window.google.maps.Marker({
      position: {lat: u.lat, lng: u.lng},
      map: gMap,
      label: {
        text: isComp ? '🏢' : isB ? '🏗️' : prov ? '⚡' : '👤',
        fontSize: '14px',
      },
      icon: {
        path:
          isB || isComp
            ? window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW
            : window.google.maps.SymbolPath.CIRCLE,
        scale: isB || isComp ? 7 : 16,
        fillColor: isComp
          ? u.is_available
            ? '#1d4ed8'
            : '#64748b'
          : isB
            ? u.is_available
              ? '#ea580c'
              : '#64748b'
            : prov
              ? u.is_available
                ? '#0a192f'
                : '#64748b'
              : '#10b981',
        fillOpacity: 1,
        strokeColor: isComp ? '#fff' : '#ffd600',
        strokeWeight: 2.5,
      },
    });
    mk.addListener('click', () => {
      const isPrem = !isPeerJob && isUserPremium(u.id);
      gInfoWin.setContent(
        `<div style="min-width:190px;font-family:sans-serif;">${isPrem ? '<div style="display:inline-block;background:#fbbf24;color:#0a192f;font-size:10px;font-weight:900;padding:1px 6px;border-radius:6px;margin-bottom:3px;">👑 PREMIUM</div><br>' : ''}<b>${isComp ? '🏢 ' : isB ? '🏗️ ' : prov ? '⚡ ' : '👤 '}${esc(u.full_name)}</b><br>${
          isComp
            ? `<span style="color:#1d4ed8;font-weight:700;">Барилгын компани • ${u.team_size || 10} ажилтан</span>${meta.licenseUrl ? '<br><span style="color:#15803d;font-weight:700;">🛡️ Тусгай зөвшөөрөлтэй</span>' : ''}<br>`
            : isB
              ? `<span style="color:#ea580c;font-weight:700;">Бригад • ${u.team_size || 4} хүнтэй</span><br>`
              : ''
        }📍 ${u.distance.toFixed(1)} км<br>${
          prov ? `⭐ ${esc(st.avg)} (${Number(st.count || 0)})` : `🛠️ ${esc(u.jobCategory || '')}`
        }<div style="display:flex;gap:5px;margin-top:8px;"><button onclick="openUserProfile('${safeJsArg(u.id)}')" style="flex:1;padding:6px;border:1px solid #cbd5e1;background:#fff;border-radius:6px;font-weight:700;cursor:pointer;">Профайл</button>${
          prov && !viewerIsProv
            ? `<button onclick="openRequestModal('${safeJsArg(u.id)}')" style="flex:1;padding:6px;border:none;background:#ffd600;border-radius:6px;font-weight:800;cursor:pointer;">Дуудах</button>`
            : `<a href="${esc(safeHref(navUrl(u.lat, u.lng)))}" target="_blank" rel="noopener noreferrer" style="flex:1;padding:6px;background:#0a192f;color:#ffd600;border-radius:6px;font-weight:800;text-align:center;text-decoration:none;">Зам</a>`
        }</div></div>`,
      );
      gInfoWin.open(gMap, mk);
    });
    gMarkers.push(mk);
  });
  const countEl = el('mapNearbyCount');
  if (countEl) countEl.textContent = `Нийт: ${peers.length} • 5 км: ${near}`;
}

function renderLeafletMap() {
  if (!window.L) return;
  if (leafletMap) {
    setTimeout(() => {
      leafletMap.invalidateSize();
      renderLeafletMarkers();
    }, 120);
    return;
  }
  const l = appState.userLocation;
  leafletMap = window.L.map('mapCanvas').setView([l.lat, l.lng], 13);
  window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OSM',
  }).addTo(leafletMap);
  leafletLayer = window.L.layerGroup().addTo(leafletMap);
  leafletMap.on('click', (e: any) => {
    handleLiveCoords(
      e.latlng.lat,
      e.latlng.lng,
      `Сонгосон цэг (${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)})`,
      true,
    );
    showToast('📍 Байршил шинэчлэгдлээ');
  });
  renderLeafletMarkers();
}

function renderLeafletMarkers() {
  if (!leafletMap || !leafletLayer || !window.L) return;
  leafletLayer.clearLayers();
  const l = appState.userLocation;
  window.L.marker([l.lat, l.lng], {
    icon: window.L.divIcon({
      className: '',
      html: `<div class="user-pin"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    }),
  })
    .addTo(leafletLayer)
    .bindPopup('<b>Таны байршил</b>');
  let near = 0;
  const viewerIsProv = Boolean(
    appState.profile && isProv(appState.profile.role),
  );
  const peers = getMapPeers();
  peers.forEach((u: any) => {
    if (u.distance <= 5) near++;
    const isPeerJob = u.peerType === 'job';
    const role = effectiveRole(u);
    const isB = !isPeerJob && role === 'brigade';
    const isComp = !isPeerJob && role === 'company';
    const prov = !isPeerJob;
    const meta = parseCompanyMeta(u);
    const isPrem = prov && isUserPremium(u.id);
    const cls = `${isComp ? 'comp-pin' : isB ? 'brig-pin' : 'elec-pin'}${isPrem ? ' is-premium-pin' : ''}`;
    const ico = isComp ? '🏢' : isB ? '🏗️' : prov ? '⚡' : '👤';
    window.L.marker([u.lat, u.lng], {
      icon: window.L.divIcon({
        className: '',
        html: `<div class="${cls}" style="opacity:${prov && !u.is_available ? 0.55 : 1}">${ico}</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    })
      .addTo(leafletLayer)
      .bindPopup(
        `${isPrem ? '<div style="display:inline-block;background:#fbbf24;color:#0a192f;font-size:10px;font-weight:900;padding:1px 6px;border-radius:6px;margin-bottom:3px;">👑 PREMIUM</div><br>' : ''}<b>${isComp ? '🏢 ' : isB ? '🏗️ ' : prov ? '⚡ ' : '👤 '}${esc(u.full_name)}</b><br>${
          isComp
            ? `<span style="color:#1d4ed8;font-weight:700;">Барилгын компани • ${u.team_size || 10} ажилтан</span>${meta.licenseUrl ? '<br><span style="color:#15803d;font-weight:700;">🛡️ Тусгай зөвшөөрөлтэй</span>' : ''}<br>`
            : isB
              ? `<span style="color:#ea580c;font-weight:700;">Бригад • ${u.team_size || 4} хүнтэй</span><br>`
              : !prov && u.jobCategory
                ? `<span style="color:#047857;font-weight:700;">🛠️ ${esc(u.jobCategory)}</span><br>`
                : ''
        }📍 ${u.distance.toFixed(1)} км<br><div style="display:flex;gap:4px;margin-top:6px;"><button onclick="openUserProfile('${safeJsArg(u.id)}')" style="padding:4px 7px;border:1px solid #ccc;background:#fff;border-radius:6px;font-weight:700;cursor:pointer;">Профайл</button>${
          prov && !viewerIsProv
            ? `<button onclick="openRequestModal('${safeJsArg(u.id)}')" style="padding:4px 7px;background:#ffd600;border:none;border-radius:6px;font-weight:800;cursor:pointer;">Дуудах</button>`
            : `<a href="${esc(safeHref(navUrl(u.lat, u.lng)))}" target="_blank" rel="noopener noreferrer" style="padding:4px 7px;background:#0a192f;color:#ffd600;border-radius:6px;font-weight:800;text-decoration:none;">Зам</a>`
        }</div>`,
      );
  });
  const countEl = el('mapNearbyCount');
  if (countEl) countEl.textContent = `Нийт: ${peers.length} • 5 км: ${near}`;
}

function getStats(id: string) {
  const r = appState.reviews.filter(
    (x) => (x.target_id || x.electrician_id) === id,
  );
  return r.length
    ? {
        avg: (r.reduce((a, b) => a + b.rating, 0) / r.length).toFixed(1),
        count: r.length,
      }
    : {avg: 'Шинэ', count: 0};
}

function getSortedElecs() {
  const l = appState.userLocation;
  return appState.electricians
    .filter((e) => isCompanyApproved(e) && !isUserSuspended(e.id))
    .map((e) => ({...e, distance: distKm(l.lat, l.lng, e.lat, e.lng)}))
    .sort((a, b) => a.distance - b.distance);
}

function renderAll() {
  const p = appState.profile;
  const er = effectiveRole(p);
  const prov = p && isProv(er);
  const hubProfile = p
    ? {
        id: p.id,
        full_name: p.full_name,
        phone: p.phone,
        role: er,
        district: p.district,
        is_admin: Boolean(p.is_admin),
      }
    : null;
  (window as unknown as {__tzActiveProfile?: typeof hubProfile}).__tzActiveProfile =
    hubProfile;
  window.dispatchEvent(new CustomEvent('tz-profile-updated', {detail: hubProfile}));
  const gpsTxt = el('gpsAddressText');
  if (gpsTxt) gpsTxt.textContent = appState.userLocation.label;
  const setDisp = (id: string, val: string) => {
    const n = el(id);
    if (n) n.style.display = val;
  };
  setDisp('homeHeroGuest', !p ? 'block' : 'none');
  setDisp('nearbyPromptGuest', !p ? 'flex' : 'none');
  setDisp('homeHeroCustomer', p?.role === 'customer' ? 'block' : 'none');
  setDisp('nearbyPromptCustomer', p?.role === 'customer' ? 'flex' : 'none');
  setDisp('homeHeroProvider', prov ? 'block' : 'none');
  setDisp('mapJobsChip', prov ? 'inline-flex' : 'none');
  if (!prov && currentMapFilter === 'jobs') {
    currentMapFilter = 'all';
  }
  setDisp('loggedInProfileBox', p ? 'block' : 'none');
  setDisp('authFormsBox', !p ? 'block' : 'none');
  setDisp('adminHeaderBtn', p?.is_admin ? 'inline-block' : 'none');

  if (!p) {
    const us = el('activeUserShort');
    const hl = el('headerRoleLabel');
    if (us) us.textContent = 'Нэвтрэх';
    if (hl) hl.textContent = 'Нэвтрээгүй байна';
  } else {
    const us = el('activeUserShort');
    const hl = el('headerRoleLabel');
    if (us) us.textContent = p.full_name.split(' ')[0];
    if (hl) {
      hl.textContent =
        er === 'company'
          ? `🏢 Барилгын компани (${p.team_size || 10} ажилтан)`
          : er === 'brigade'
            ? `🏗️ Бригад (${p.team_size || 4} хүн)`
            : er === 'electrician'
              ? '⚡ Цахилгаанчин'
              : '👤 Хэрэглэгч';
    }
    const pn = el('profileCardName');
    const pm = el('profileCardMeta');
    if (pn) pn.textContent = p.full_name;
    if (pm) {
      pm.textContent = `${
        er === 'company'
          ? '🏢 Барилгын компани'
          : er === 'brigade'
            ? '🏗️ Бригад'
            : er === 'electrician'
              ? '⚡ Цахилгаанчин'
              : '👤 Хэрэглэгч'
      } • ${p.district}`;
    }
    const av = el('myAvatarTop');
    if (av) av.innerHTML = avHtml(p);
    const eb = el<HTMLTextAreaElement>('editBio');
    if (eb) eb.value = p.bio || '';
    const ebl = el('editBioLabel');
    if (ebl) {
      ebl.textContent =
        er === 'company' ? 'Компанийн танилцуулга' : 'Танилцуулга (Bio)';
    }
    setDisp('shareMyProfBtn', prov ? 'inline-flex' : 'none');
    setDisp('editBrigadeFields', er === 'brigade' ? 'block' : 'none');
    setDisp('editCompanyFields', er === 'company' ? 'block' : 'none');
    if (er === 'brigade') {
      const ld = el<HTMLInputElement>('editLeader');
      const ts = el<HTMLInputElement>('editTeamSize');
      const eq = el<HTMLInputElement>('editEquipment');
      if (ld) ld.value = p.leader_name || '';
      if (ts) ts.value = String(p.team_size || 4);
      if (eq) eq.value = p.equipment || '';
    }
    if (er === 'company') {
      const meta = parseCompanyMeta(p);
      const cd = el<HTMLInputElement>('editCompanyDirector');
      const cs = el<HTMLInputElement>('editCompanySize');
      const csc = el<HTMLInputElement>('editCompanyScope');
      if (cd) cd.value = p.leader_name || '';
      if (cs) cs.value = String(p.team_size || 10);
      if (csc) csc.value = meta.scope || '';
      if (editLicenseData === null) {
        updateLicensePreview('edit', meta.licenseUrl);
      }
    }
    if (!editAvatarData) {
      const im = safeImg(p.avatar_url);
      const pv = el('editAvatarPreview');
      if (pv)
        pv.innerHTML = im
          ? `<img src="${im}" alt="" referrerPolicy="no-referrer"/>`
          : '📷';
    }
    renderMyPerformance(p.id);
    renderMyComplaints();
    if (prov) {
      const st = getStats(p.id);
      const blocking = getBlockingProviderJob(p.id);
      const inc = appState.jobs.filter(
        (j) =>
          j.electrician_id === p.id &&
          ['pending', 'negotiating'].includes(j.status),
      ).length;
      const pb = el('providerHeroBadge');
      const dw = el('elecDashWelcome');
      const ds = el('elecDashStats');
      if (pb) {
        pb.textContent =
          er === 'company'
            ? `🏢 БАРИЛГЫН КОМПАНИ (${p.team_size || 10} АЖИЛТАН)`
            : er === 'brigade'
              ? `🏗️ БРИГАД (${p.team_size || 4} ХҮН)`
              : '🛠️ ЦАХИЛГААНЧНЫ САМБАР';
      }
      if (dw) dw.textContent = `Сайн байна уу, ${p.full_name}!`;
      if (ds) {
        ds.textContent = blocking
          ? blocking.payment_status === 'unpaid'
            ? `🔒 Идэвхтэй ажилтай — төлбөр төлөгдөж дууссаны дараа шинэ ажил авна`
            : `🔒 Идэвхтэй ажилтай — «Дууссан» болгосны дараа шинэ ажил авна`
          : `⭐ ${st.avg} үнэлгээ • ${inc} шинэ дуудлага`;
      }
      const compBanner = el('companyApprovalBanner');
      if (compBanner) {
        if (er === 'company') {
          const appr = getCompanyApproval(p);
          compBanner.style.display = 'block';
          if (appr.status === 'approved') {
            compBanner.className = 'comp-approval-banner is-approved';
            compBanner.innerHTML =
              '✅ Админ баталгаажуулсан компани — хэрэглэгчдийн жагсаалт болон газрын зурагт харагдаж байна.';
          } else if (appr.status === 'rejected') {
            compBanner.className = 'comp-approval-banner is-rejected';
            compBanner.innerHTML = `❌ Баталгаажуулалтаас татгалзсан байна.${appr.note ? `<div style="margin-top:4px;font-weight:700;">Шалтгаан: ${esc(appr.note)}</div>` : ''}<div style="margin-top:4px;">Тусгай зөвшөөрлийн зураг, мэдээллээ Профайл хэсэгт шинэчилж дахин шалгуулна уу.</div>`;
          } else {
            compBanner.className = 'comp-approval-banner is-pending';
            compBanner.innerHTML =
              '⏳ Админы баталгаажуулалт хүлээж байна. Тусгай зөвшөөрлийг шалгаж зөвшөөрмөгц таны компани хэрэглэгчдэд харагдана.';
          }
        } else {
          compBanner.style.display = 'none';
          compBanner.innerHTML = '';
        }
      }
      const mySusp = getActiveSuspension(p.id);
      const suspBanner = el('workerSuspensionBanner');
      if (suspBanner) {
        if (mySusp) {
          suspBanner.style.display = 'block';
          suspBanner.className = 'worker-suspend-banner';
          suspBanner.innerHTML = `<strong>⛔ Таны ажил хийх эрх түр хаагдсан байна</strong>${formatSuspendDate(mySusp.suspended_until)} хүртэл (${formatSuspendRemaining(mySusp.suspended_until)} үлдсэн).${mySusp.reason ? `<div style="margin-top:4px;">Шалтгаан: ${esc(mySusp.reason)}</div>` : ''}<div style="margin-top:4px;font-weight:600;">Энэ хугацаанд шинэ дуудлага хүлээж авах боломжгүй бөгөөд жагсаалтад харагдахгүй.</div>`;
        } else {
          suspBanner.style.display = 'none';
          suspBanner.innerHTML = '';
        }
      }
      const openWarns = myComplaintWarnings.filter((w) => w.status === 'open');
      const warnBanner = el('workerWarningBanner');
      if (warnBanner) {
        if (openWarns.length) {
          const itemsHtml = openWarns
            .slice(0, 3)
            .map((w) => `<li>${esc(w.reason)}</li>`)
            .join('');
          warnBanner.style.display = 'block';
          warnBanner.className = 'worker-warn-banner';
          warnBanner.innerHTML = `<strong>⚠️ Анхааруулга: Танд ${openWarns.length} гомдол бүртгэгдлээ!</strong><ul class="worker-warn-list">${itemsHtml}</ul><div>Давтан гомдол ирвэл админ 3–10 хоногоор ажил хийх эрх хаах эсвэл аккаунтыг устгах боломжтой.</div>`;
        } else {
          warnBanner.style.display = 'none';
          warnBanner.innerHTML = '';
        }
      }
      const b = el('toggleAvailBtn');
      if (b) {
        if (mySusp) {
          b.textContent = `⛔ Эрх хаасан (${formatSuspendRemaining(mySusp.suspended_until)})`;
          b.className = 'btn btn-red';
        } else if (blocking) {
          b.textContent = '🔒 Ажилтай (төлбөр/дуусалт хүлээж буй)';
          b.className = 'btn btn-outline';
        } else {
          b.textContent = p.is_available ? '🟢 Одоо бэлэн' : '⚪ Завгүй';
          b.className = p.is_available ? 'btn btn-yellow' : 'btn btn-outline';
        }
      }
      renderElecFinance();
    } else {
      setDisp('elecFinanceBox', 'none');
    }
  }
  renderPremiumBanners();
  renderElecLists();
  renderJobs();
  updateBadge();
  refreshActiveMap();
}

function renderMyComplaints() {
  const p = appState.profile;
  const box = el('myComplaintsBox');
  if (!box) return;
  if (!p) {
    box.style.display = 'none';
    return;
  }
  const mine = appState.complaints.filter((c) => c.reporter_id === p.id);
  const mySusp = getActiveSuspension(p.id);
  const openWarns = myComplaintWarnings.filter((w) => w.status === 'open');
  if (!mine.length && !mySusp && !openWarns.length) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  const suspHtml = mySusp
    ? `<div class="worker-suspend-banner" style="margin-top:0;"><strong>⛔ Ажил хийх эрх түр хаагдсан</strong>${formatSuspendDate(mySusp.suspended_until)} хүртэл (${formatSuspendRemaining(mySusp.suspended_until)}).${mySusp.reason ? `<div style="margin-top:3px;">Шалтгаан: ${esc(mySusp.reason)}</div>` : ''}</div>`
    : '';
  const warnHtml = openWarns.length
    ? `<div class="worker-warn-banner" style="margin-top:0;"><strong>⚠️ Танд ирсэн анхааруулга (${openWarns.length})</strong><ul class="worker-warn-list">${openWarns.map((w) => `<li>${esc(w.reason)}</li>`).join('')}</ul><div>Давтан гомдол гарвал ажил хийх эрх 3–10 хоногоор хаагдаж болзошгүй.</div></div>`
    : '';
  const filedHtml = mine.length
    ? `<div class="section-title" style="margin-bottom:8px;">🚨 Миний гаргасан гомдлууд</div>` +
      mine
        .map((c) => {
          const tg = appState.relatedUsers[c.target_id];
          return `<div style="border-top:1px solid var(--s2);padding:7px 0;font-size:12px;"><div style="display:flex;justify-content:space-between;"><b>${esc(tg?.full_name || 'Хэрэглэгч')}</b><span class="status-badge ${c.status === 'resolved' ? 'st-accepted' : 'st-pending'}">${c.status === 'resolved' ? '✅ Шийдвэрлэсэн' : '⏳ Шалгаж буй'}</span></div><div style="color:var(--s6);margin-top:2px;">${esc(c.reason)}: ${esc(c.details)}</div>${c.admin_note ? `<div style="color:#15803d;font-weight:700;margin-top:2px;">Админ хариу: ${esc(c.admin_note)}</div>` : ''}</div>`;
        })
        .join('')
    : '';
  box.innerHTML = suspHtml + warnHtml + filedHtml;
}

async function renderMyPerformance(uid: string) {
  if (!sb) return;
  try {
    const {data: perf} = await sb.rpc('get_user_performance', {target_id: uid});
    if (!perf || perf.error) return;
    const box = el('myPerformanceBox');
    if (!box) return;
    box.innerHTML = `<div class="perf-grid"><div class="perf-item"><div class="perf-num">${perf.completed_count}</div><div class="perf-lbl">Дууссан ажил</div></div><div class="perf-item"><div class="perf-num">${perf.completion_rate}%</div><div class="perf-lbl">Гүйцэтгэл</div></div><div class="perf-item"><div class="perf-num">★ ${perf.avg_rating || 'Шинэ'}</div><div class="perf-lbl">${perf.review_count} үнэлгээ</div></div></div>`;
  } catch {
    // ignore offline error
  }
}

function renderElecFinance() {
  const p = appState.profile;
  if (!p) return;
  const comp = appState.jobs.filter(
    (j) => j.electrician_id === p.id && j.status === 'completed',
  );
  const box = el('elecFinanceBox');
  if (box) box.style.display = 'block';
  const bn = el<HTMLSelectElement>('myBankName');
  const ba = el<HTMLInputElement>('myBankAcc');
  const bh = el<HTMLInputElement>('myBankHolder');
  if (p.bank_name && bn) bn.value = p.bank_name;
  if (ba) ba.value = p.bank_account || '';
  if (bh) bh.value = p.bank_holder || p.full_name || '';
  const g = comp.reduce((s, j) => s + (j.agreed_price_mnt || 0), 0);
  const f = comp.reduce((s, j) => s + (j.platform_fee_mnt || 0), 0);
  const n = comp.reduce((s, j) => s + (j.electrician_net_mnt || 0), 0);
  const paid = comp
    .filter((j) => j.payout_status === 'paid')
    .reduce((s, j) => s + (j.electrician_net_mnt || 0), 0);
  const pend = comp
    .filter((j) => j.payout_status !== 'paid')
    .reduce((s, j) => s + (j.electrician_net_mnt || 0), 0);
  const fc = el('elecFinanceContent');
  if (fc) {
    fc.innerHTML = `<div class="split-box"><div class="split-row"><span>Нийт ажил (${comp.length}):</span><b>${fmt(g)}</b></div><div class="split-row"><span>Шимтгэл (5%):</span><span style="color:#b45309;">-${fmt(f)}</span></div><div class="split-row"><span>Нийт 95% цалин:</span><span style="color:#15803d;">${fmt(n)}</span></div><div class="split-row"><span>Дансанд орсон:</span><b style="color:#15803d;">${fmt(paid)}</b></div><div class="split-row"><span>Хүлээгдэж буй:</span><b style="color:#1d4ed8;">${fmt(pend)}</b></div></div>${!p.bank_account ? `<div style="background:#fee2e2;color:#b91c1c;padding:9px;border-radius:10px;font-size:12px;font-weight:700;margin-bottom:6px;">⚠️ 95% цалингаа авахын тулд доор дансаа оруулна уу!</div>` : ''}`;
  }
}

function renderElecLists() {
  let l = getSortedElecs();
  if (currentFilter === 'electrician')
    l = l.filter((e) => effectiveRole(e) === 'electrician');
  if (currentFilter === 'brigade')
    l = l.filter((e) => effectiveRole(e) === 'brigade');
  if (currentFilter === 'company')
    l = l.filter((e) => effectiveRole(e) === 'company');
  if (currentFilter === 'available') l = l.filter((e) => e.is_available);
  if (currentFilter === '2km') l = l.filter((e) => e.distance <= 2);
  if (currentFilter === '5km') l = l.filter((e) => e.distance <= 5);
  const q = homeSearchQuery.trim().toLowerCase();
  if (q) {
    l = l.filter((e) => {
      const meta = parseCompanyMeta(e);
      const hay = [
        e.full_name,
        e.district,
        e.bio,
        e.leader_name,
        meta.scope,
        Array.isArray(e.specialties) ? e.specialties.join(' ') : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }
  if (homeSortBy === 'rating') {
    l = [...l].sort((a, b) => {
      const ra = getStats(a.id);
      const rb = getStats(b.id);
      const sa = ra.count ? Number(ra.avg) : -1;
      const sbVal = rb.count ? Number(rb.avg) : -1;
      if (sbVal !== sa) return sbVal - sa;
      return a.distance - b.distance;
    });
  } else if (homeSortBy === 'price') {
    l = [...l].sort(
      (a, b) =>
        (Number(a.base_fee_mnt) || 9999999) -
        (Number(b.base_fee_mnt) || 9999999),
    );
  } else if (homeSortBy === 'available') {
    l = [...l].sort((a, b) => {
      if (Boolean(b.is_available) !== Boolean(a.is_available)) {
        return b.is_available ? 1 : -1;
      }
      const pa = isUserPremium(a.id) ? 1 : 0;
      const pb = isUserPremium(b.id) ? 1 : 0;
      if (pb !== pa) return pb - pa;
      return a.distance - b.distance;
    });
  } else {
    l = [...l].sort((a, b) => {
      const pa = isUserPremium(a.id) && a.is_available ? 1 : 0;
      const pb = isUserPremium(b.id) && b.is_available ? 1 : 0;
      if (pb !== pa) return pb - pa;
      return a.distance - b.distance;
    });
  }
  const cl = el('elecCountLabel');
  if (cl) cl.textContent = `${l.length} илэрц`;
  const list = el('electricianList');
  if (list) {
    list.innerHTML = l.length
      ? l.map(buildElecCard).join('')
      : `<div class="card empty-state">${q ? `🔎 «${esc(homeSearchQuery)}» хайлтаар илэрц олдсонгүй.` : '⚡ Энэ төрлөөр бүртгэгдсэн хүн / байгууллага алга байна.'}</div>`;
  }
  const peers = getMapPeers().slice(0, 20);
  const viewerIsProv = Boolean(appState.profile && isProv(appState.profile.role));
  const mt = el('mapListTitle');
  if (mt) {
    mt.textContent =
      currentMapFilter === 'jobs' && viewerIsProv
        ? 'Идэвхтэй захиалагчид'
        : currentMapFilter === 'brigade'
          ? 'Бүх бригадууд'
          : currentMapFilter === 'electrician'
            ? 'Цахилгаанчид'
            : currentMapFilter === 'company'
              ? 'Барилгын компаниуд'
              : viewerIsProv
                ? 'Захиалагчид, Бригад & Компани'
                : 'Ойролцоох Цахилгаанчин, Бригад & Компани';
  }
  const ml = el('mapElectricianMiniList');
  if (ml) {
    ml.innerHTML = peers.length
      ? peers
          .map((u: any) =>
            u.peerType !== 'job'
              ? buildElecCard(u)
              : `<div class="card"><div class="elec-name-row"><b>👤 ${esc(u.full_name)}</b><span class="dist-badge">📍 ${u.distance.toFixed(1)} км</span></div><div style="font-size:12px;color:#475569;margin:4px 0;">🛠️ ${esc(u.jobCategory || '')}</div><div class="elec-actions"><button class="btn btn-outline btn-sm" onclick="openUserProfile('${u.id}')">👤 Профайл</button><a class="btn btn-navy btn-sm" href="${navUrl(u.lat, u.lng)}" target="_blank" rel="noopener noreferrer">🧭 Зам харах</a></div></div>`,
          )
          .join('')
      : `<div class="card empty-state">${currentMapFilter === 'brigade' ? '🏗️ Бүртгэлтэй өөр бригад алга байна.' : currentMapFilter === 'jobs' ? '🛠️ Идэвхтэй захиалга алга байна.' : 'Байршил алга байна.'}</div>`;
  }
}

function buildElecCard(elItem: any) {
  const st = getStats(elItem.id);
  const role = effectiveRole(elItem);
  const isB = role === 'brigade';
  const isComp = role === 'company';
  const isSelf = Boolean(appState.profile && appState.profile.id === elItem.id);
  const viewerIsProv = Boolean(appState.profile && isProv(appState.profile.role));
  const isPrem = isUserPremium(elItem.id);
  const meta = parseCompanyMeta(elItem);
  const premBadgeHtml = isPrem
    ? `<span class="premium-badge">👑 PREMIUM</span>`
    : '';
  const badgeHtml = isComp
    ? `${premBadgeHtml}<span class="comp-badge">🏢 БАРИЛГЫН КОМПАНИ • ${elItem.team_size || 10} ажилтан</span>${companyStatusBadgeHtml(elItem)}${meta.licenseUrl ? `<span class="license-badge">📄 Зөвшөөрөл хавсаргасан</span>` : ''}`
    : isB
      ? `${premBadgeHtml}<span class="brig-badge">🏗️ БРИГАД • ${elItem.team_size || 4} хүнтэй${elItem.leader_name ? ` • Ахлагч: ${esc(elItem.leader_name)}` : ''}</span>`
      : premBadgeHtml;
  const extraLine = isComp
    ? meta.scope
      ? `<div style="font-size:11.5px;color:#1e40af;margin-top:6px;">🔧 ${esc(meta.scope)}</div>`
      : ''
    : isB && elItem.equipment
      ? `<div style="font-size:11.5px;color:#9a3412;margin-top:6px;">🔧 ${esc(elItem.equipment)}</div>`
      : '';
  const licenseChip =
    isComp && meta.licenseUrl
      ? `<button type="button" class="license-inline-chip" onclick="openLicenseModal('${safeJsArg(elItem.id)}')"><img src="${esc(safeLicenseImg(meta.licenseUrl))}" alt="" referrerPolicy="no-referrer"/><span>📄 Тусгай зөвшөөрөл үзэх</span></button>`
      : '';
  const secondaryAction = isSelf
    ? `<button class="btn btn-navy btn-sm" onclick="switchTab('profile')">✏️ Миний профайл</button>`
    : viewerIsProv
      ? `<a class="btn btn-navy btn-sm" href="${esc(safeHref(navUrl(elItem.lat, elItem.lng)))}" target="_blank" rel="noopener noreferrer">🧭 Зам харах</a>`
      : `<button class="btn btn-yellow btn-sm" onclick="openRequestModal('${safeJsArg(elItem.id)}')">⚡ Дуудах</button>`;
  const statusTxt = elItem.is_available
    ? isPrem
      ? '<span style="color:#b45309;font-weight:900;">✨ Идэвхтэй • Бэлэн</span>'
      : '🟢 Бэлэн'
    : '⚪ Завгүй';
  return `<div class="card ${isComp ? 'comp' : isB ? 'brig' : ''} ${isPrem ? 'is-premium' : ''}"><div class="elec-top">${avHtml(elItem, `<span class="status-dot ${elItem.is_available ? (isPrem ? 'is-premium-dot' : '') : 'busy'}"></span>`)}<div class="elec-meta"><div class="elec-name-row"><div class="elec-name">${esc(elItem.full_name)}${isSelf ? ' <span style="font-size:11px;color:#15803d;font-weight:800;">(Та)</span>' : ''}</div><span class="dist-badge">📍 ${elItem.distance.toFixed(1)} км</span></div>${badgeHtml}<div class="rating-row"><span class="star">★ ${esc(st.avg)}</span><span>(${Number(st.count || 0)})</span><span>• ${Number(elItem.experience_years || 0)} жил</span></div><div style="font-size:12px;color:#475569;">Суурь хөлс: <b style="color:var(--navy);">${fmt(elItem.base_fee_mnt)}</b> • ${statusTxt}</div></div></div>${extraLine}${elItem.bio ? `<p style="font-size:12px;color:var(--s6);margin-top:5px;">${esc(elItem.bio)}</p>` : ''}${licenseChip}<div class="tags">${(elItem.specialties || []).map((s: string) => `<span class="tag">${esc(s)}</span>`).join('')}</div><div class="elec-actions"><button class="btn btn-outline btn-sm" onclick="openUserProfile('${safeJsArg(elItem.id)}')">👤 Профайл & Ажил</button>${secondaryAction}</div></div>`;
}

function isBlockingProviderJob(j: any, providerId: string): boolean {
  if (!j || j.electrician_id !== providerId) return false;
  if (j.status === 'accepted') return true;
  if (j.status === 'completed' && j.payment_status === 'unpaid') return true;
  return false;
}

function getBlockingProviderJob(
  providerId: string,
  excludeJobId?: string,
): any | null {
  return (
    appState.jobs.find(
      (j) =>
        j.id !== excludeJobId && isBlockingProviderJob(j, providerId),
    ) || null
  );
}

function blockingJobToastMessage(blocking: any): string {
  const unpaid = blocking.payment_status === 'unpaid';
  if (blocking.status === 'completed' && unpaid) {
    return `🔒 «${blocking.category}» ажлын төлбөр төлөгдөөгүй тул дараагийн ажил авах боломжгүй!`;
  }
  if (unpaid) {
    return `🔒 «${blocking.category}» ажлын төлбөр төлөгдөж, дуусаагүй тул дараагийн ажил авах боломжгүй!`;
  }
  return `🔒 «${blocking.category}» ажлыг «Дууссан» болгосны дараа дараагийн ажил авна уу!`;
}

function renderJobs() {
  const p = appState.profile;
  const box = el('jobsList');
  if (!box) return;
  if (!p) {
    box.innerHTML = `<div class="card empty-state">Нэвтэрнэ үү.</div>`;
    return;
  }
  const prov = isProv(p.role);
  const blocking = prov ? getBlockingProviderJob(p.id) : null;
  const hiddenIds = getHiddenJobIds(p.id);
  const flt = appState.jobs.filter(
    (j) =>
      !hiddenIds.has(String(j.id)) &&
      (prov ? j.electrician_id === p.id : j.customer_id === p.id) &&
      (currentJobTab === 'active'
        ? ['pending', 'negotiating', 'accepted'].includes(j.status)
        : ['completed', 'rejected', 'cancelled'].includes(j.status)),
  );
  const lockBanner =
    prov && blocking && currentJobTab === 'active'
      ? `<div class="pay-req" style="margin-bottom:10px;">${esc(blockingJobToastMessage(blocking))}</div>`
      : '';
  if (!flt.length) {
    box.innerHTML =
      lockBanner + `<div class="card empty-state">Захиалга алга байна.</div>`;
    return;
  }
  box.innerHTML =
    lockBanner +
    flt
      .map((j) => {
        const st = stInfo(j.status);
        const otherId = prov ? j.customer_id : j.electrician_id;
        const other = appState.relatedUsers[otherId];
        const tot = j.agreed_price_mnt || j.proposed_price_mnt;
        const unpaid = j.payment_status === 'unpaid';
        const isLockedByOther = !!(blocking && blocking.id !== j.id);
        let pay = '';
        let btns = '';
        let warn = '';
        if (j.status === 'accepted' || j.status === 'completed') {
          const pt =
            j.payout_status === 'paid'
              ? '💸 95% Цалин орсон'
              : j.payment_status === 'settled'
                ? '✅ Баталгаажсан'
                : j.payment_status === 'customer_paid_to_platform'
                  ? '✅ Апп-аар төлөгдсөн'
                  : '⏳ Апп төлбөр хүлээгдэж буй';
          pay = `<div class="split-box"><div class="split-row"><span>Нийт:</span><b>${fmt(tot)}</b></div><div class="split-row"><span>Шимтгэл (5%):</span><span>-${fmt(j.platform_fee_mnt)}</span></div><div class="split-row"><span>Цалин (95%):</span><b style="color:#15803d;">${fmt(j.electrician_net_mnt)}</b></div><div class="split-row"><span>Төлөв:</span><span>${pt}</span></div></div>`;
        }
        if (j.status === 'accepted' && unpaid)
          warn = `<div class="pay-req">🔒 Төлбөрийг ЗӨВХӨН апп-аар (QR/Данс) төлсний дараа ажил дуусна. <b>Гүйлгээний утга дээр ЗӨВХӨН утасны дугаараа</b> бичээрэй!</div>`;
        if (prov) {
          if (j.status === 'pending' || j.status === 'negotiating')
            btns = isLockedByOther
              ? `<button class="btn btn-outline btn-sm" disabled title="Өмнөх ажлын төлбөр төлөгдөж дуусаагүй байна">🔒 Өмнөх ажил дуусаагүй</button><button class="btn btn-navy btn-sm" onclick="openChatModal('${safeJsArg(j.id)}')">💬 Чат</button><button class="btn btn-red btn-sm" onclick="jobAction('${safeJsArg(j.id)}','reject')">❌ Татгалзах</button>`
              : `<button class="btn btn-green btn-sm" onclick="jobAction('${safeJsArg(j.id)}','accept')">✅ Зөвшөөрөх</button><button class="btn btn-navy btn-sm" onclick="openChatModal('${safeJsArg(j.id)}')">💬 Үнэ/Чат</button><button class="btn btn-red btn-sm" onclick="jobAction('${safeJsArg(j.id)}','reject')">❌ Татгалзах</button>`;
          else if (j.status === 'accepted')
            btns = `<button class="btn btn-navy btn-sm" onclick="openChatModal('${safeJsArg(j.id)}')">💬 Чат</button>${!unpaid ? `<button class="btn btn-yellow btn-sm" onclick="jobAction('${safeJsArg(j.id)}','complete')">🏁 Дууссан</button>` : `<button class="btn btn-red btn-sm" onclick="openCancelModal('${safeJsArg(j.id)}')">❌ Цуцлах</button>`}`;
          else if (j.status === 'completed')
            btns = `<button class="btn btn-navy btn-sm" type="button" onclick="openWorkActModal('${safeJsArg(j.id)}')">📄 Акт & И-Баримт</button>${
              !j.provider_reviewed
                ? `<button class="btn btn-yellow btn-sm" onclick="openReviewModal('${safeJsArg(j.id)}')">⭐ Үйлчлүүлэгчид коммент</button>`
                : `<span style="font-size:12px;color:#15803d;font-weight:700;">✅ Коммент бичсэн</span>`
            }`;
        } else {
          if (j.status === 'pending' || j.status === 'negotiating')
            btns = `<button class="btn btn-navy btn-sm" onclick="openChatModal('${safeJsArg(j.id)}')">💬 Чат & Үнэ</button><button class="btn btn-red btn-sm" onclick="openCancelModal('${safeJsArg(j.id)}')">❌ Цуцлах</button>`;
          else if (j.status === 'accepted')
            btns = `<button class="btn btn-navy btn-sm" onclick="openChatModal('${safeJsArg(j.id)}')">💬 Чат</button>${unpaid ? `<button class="btn btn-green btn-sm" onclick="openPaymentModal('${safeJsArg(j.id)}')">💳 Апп-аар төлөх</button><button class="btn btn-red btn-sm" onclick="openCancelModal('${safeJsArg(j.id)}')">❌ Цуцлах</button>` : `<button class="btn btn-yellow btn-sm" onclick="jobAction('${safeJsArg(j.id)}','complete')">🏁 Дууссан</button>`}`;
          else if (j.status === 'completed')
            btns = `${unpaid ? `<button class="btn btn-green btn-sm" onclick="openPaymentModal('${safeJsArg(j.id)}')">💳 Апп-аар төлөх</button>` : ''}<button class="btn btn-navy btn-sm" type="button" onclick="openWorkActModal('${safeJsArg(j.id)}')">📄 Акт & И-Баримт</button>${!j.reviewed ? `<button class="btn btn-yellow btn-sm" onclick="openReviewModal('${safeJsArg(j.id)}')">⭐ Үнэлэх</button>` : `<span style="font-size:12px;color:#15803d;font-weight:700;">✅ Үнэлсэн</span>`}`;
        }
        btns += ` <button class="btn btn-red btn-sm" onclick="openComplaintModal('${safeJsArg(j.id)}','${safeJsArg(otherId)}')">🚨 Гомдол</button>`;
        const canDeleteJob = ['cancelled', 'rejected'].includes(j.status);
        if (canDeleteJob && pendingDeleteJobId !== j.id) {
          btns += ` <button class="btn btn-outline btn-sm" onclick="askDeleteJob('${safeJsArg(j.id)}')">🗑️ Устгах</button>`;
        }
        const deleteConfirmHtml =
          canDeleteJob && pendingDeleteJobId === j.id
            ? `<div class="job-del-confirm"><span>Энэ захиалгыг устгах уу?</span><div style="display:flex;gap:5px;"><button class="btn btn-red btn-sm" onclick="confirmDeleteJob('${safeJsArg(j.id)}')">Устгах</button><button class="btn btn-outline btn-sm" onclick="cancelDeleteJob()">Болих</button></div></div>`
            : '';
        const showContacts = !canDeleteJob;
        const callHref = other?.phone ? normP(other.phone) || other.phone : '';
        const isRevealed = revealedPhoneJobs.has(String(j.id));
        const hasJobCoords =
          Number.isFinite(Number(j.lat)) && Number.isFinite(Number(j.lng));
        const hasOtherCoords =
          Number.isFinite(Number(other?.lat)) &&
          Number.isFinite(Number(other?.lng));
        const otherRole = effectiveRole(other);
        const callTargetLabel = prov
          ? 'Захиалагч руу залгах'
          : otherRole === 'company'
            ? 'Компани руу залгах'
            : otherRole === 'brigade'
              ? 'Бригад руу залгах'
              : 'Цахилгаанчин руу залгах';
        const callControl = callHref
          ? isRevealed
            ? `<div class="job-phone-revealed"><a href="tel:${esc(callHref)}" style="color:#065f46;text-decoration:none;">📞 ${esc(callHref)}</a><button class="link-btn" style="font-size:11px;color:#047857;" type="button" aria-label="Дугаар хуулах" onclick="copyText('${safeJsArg(callHref)}')">📋</button></div>`
            : `<button class="btn btn-sm btn-call" type="button" onclick="revealAndCall('${safeJsArg(j.id)}')">📞 ${callTargetLabel}</button>`
          : '';
        const contactRow = showContacts
          ? `<div class="job-contact-actions">${callControl}${prov && hasJobCoords ? `<a class="btn btn-sm btn-map" href="${esc(safeHref(navUrl(Number(j.lat), Number(j.lng))))}" target="_blank" rel="noopener noreferrer">🗺️ Захиалагчийн байршил</a>` : ''}${!prov && hasOtherCoords ? `<a class="btn btn-sm btn-map" href="${esc(safeHref(navUrl(Number(other.lat), Number(other.lng))))}" target="_blank" rel="noopener noreferrer">🗺️ Чиглэл харах</a>` : ''}</div>`
          : '';
        const descMeta = parseJobDesc(j.description);
        const safeJobPhoto = safeLicenseImg(descMeta.photoUrl);
        const jobPhotoHtml = safeJobPhoto
          ? `<div class="job-photo-box"><button type="button" class="job-photo-btn" onclick="openJobPhotoModal('${safeJsArg(j.id)}')"><img src="${esc(safeJobPhoto)}" alt="Гэмтлийн зураг" referrerPolicy="no-referrer"/><span>📷 Гэмтлийн зураг томоор харах</span></button></div>`
          : '';
        return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><b style="color:var(--navy);font-size:14px;">${esc(j.category)}</b><span class="status-badge ${st.cls}">${st.label}</span></div><div style="font-size:12px;color:var(--s6);margin-bottom:6px;">${prov ? '👤' : effectiveRole(other) === 'company' ? '🏢' : effectiveRole(other) === 'brigade' ? '🏗️' : '⚡'} <button class="link-btn" onclick="openUserProfile('${safeJsArg(otherId)}')">${esc(other?.full_name || 'Хэрэглэгч')}</button></div><p style="font-size:12.5px;background:var(--s1);padding:8px 10px;border-radius:9px;">${esc(descMeta.text)}</p>${jobPhotoHtml}${pay}${warn}<div style="display:flex;justify-content:space-between;font-size:12px;margin:8px 0;"><b>💰 ${fmt(tot)}</b><span style="color:#64748b;">🕒 ${fmtTime(j.created_at)}</span></div><div style="display:flex;flex-wrap:wrap;gap:6px;">${btns}</div>${deleteConfirmHtml}${contactRow}</div>`;
      })
      .join('');
}

export async function openUserProfile(uid: string) {
  const u =
    appState.relatedUsers[uid] || appState.electricians.find((x) => x.id === uid);
  if (!u) return;
  const role = effectiveRole(u);
  const isB = role === 'brigade';
  const isComp = role === 'company';
  const meta = parseCompanyMeta(u);
  const prov = isProv(role);
  const dist = distKm(
    appState.userLocation.lat,
    appState.userLocation.lng,
    u.lat,
    u.lng,
  );
  const title = el('profileModalTitle');
  const body = el('profileModalBody');
  if (title)
    title.textContent = isComp
      ? '🏢 Барилгын компанийн профайл'
      : isB
        ? '🏗️ Бригадын профайл'
        : prov
          ? '⚡ Цахилгаанчны профайл'
          : '👤 Захиалагчийн профайл';
  if (body) body.innerHTML = `<div class="empty-state">⏳ Ачаалж байна...</div>`;
  activeProfileUserId = String(uid);
  openModal('profileModal');
  const {data: perf} = await sb.rpc('get_user_performance', {target_id: uid});
  const pf =
    perf && !perf.error
      ? perf
      : {
          completed_count: 0,
          completion_rate: 100,
          avg_rating: 0,
          review_count: 0,
          recent_jobs: [],
        };
  const revs = appState.reviews.filter(
    (r) => (r.target_id || r.electrician_id) === u.id,
  );
  const rHtml = (pf.recent_jobs || []).length
    ? pf.recent_jobs
        .map(
          (rj: any) =>
            `<div style="border-top:1px solid var(--s2);padding:7px 0;font-size:12.5px;display:flex;justify-content:space-between;"><span>✅ <b>${esc(rj.category)}</b> (${rj.job_date})</span><b>${fmt(rj.price_mnt)}</b></div>`,
        )
        .join('')
    : `<div style="font-size:12px;color:#64748b;">Дууссан ажил байхгүй.</div>`;
  const canReport = appState.profile && appState.profile.id !== u.id;
  const viewerIsAdmin = Boolean(appState.profile?.is_admin);
  const viewerIsSelf = Boolean(appState.profile && appState.profile.id === u.id);
  const revealedForUser = Boolean(
    appState.profile &&
      appState.jobs.some(
        (j) =>
          revealedPhoneJobs.has(String(j.id)) &&
          ((j.customer_id === appState.profile.id && j.electrician_id === u.id) ||
            (j.electrician_id === appState.profile.id && j.customer_id === u.id)) &&
          !['cancelled', 'rejected'].includes(j.status),
      ),
  );
  const canSeePhone = viewerIsAdmin || viewerIsSelf || revealedForUser;
  const hasBank = Boolean(u.bank_account && String(u.bank_account).trim().length > 4);
  const compAppr = isComp ? getCompanyApproval(u) : null;
  const roleBadgeHtml = isComp
    ? `<span class="comp-badge">🏢 БАРИЛГЫН КОМПАНИ • ${u.team_size || 10} ажилтан</span>${companyStatusBadgeHtml(u)}${meta.licenseUrl ? `<span class="license-badge">📄 Зөвшөөрөл хавсаргасан</span>` : ''}`
    : isB
      ? `<span class="brig-badge">🏗️ БРИГАД • ${u.team_size || 4} хүний бүрэлдэхүүн</span>`
      : '';
  const compBannerHtml =
    isComp && (viewerIsAdmin || viewerIsSelf) && compAppr
      ? compAppr.status === 'pending'
        ? `<div class="comp-approval-banner is-pending">⏳ Энэ компани админы баталгаажуулалт хүлээж байна (одоогоор нийтэд харагдахгүй).</div>`
        : compAppr.status === 'rejected'
          ? `<div class="comp-approval-banner is-rejected">❌ Баталгаажуулалтаас татгалзсан.${compAppr.note ? ` Шалтгаан: ${esc(compAppr.note)}` : ''}</div>`
          : ''
      : '';
  const adminApprovalControls =
    isComp && viewerIsAdmin
      ? `<div class="admin-approval-row" style="margin-bottom:8px;">${
          compAppr?.status !== 'approved'
            ? `<button class="btn btn-green btn-sm" style="flex:1;" type="button" onclick="approveCompany('${safeJsArg(u.id)}')">✅ Зөвшөөрөх</button>`
            : `<button class="btn btn-outline btn-sm" style="flex:1;" type="button" onclick="resetCompanyApproval('${safeJsArg(u.id)}')">↩️ Хүлээгдэж буй</button>`
        }<button class="btn btn-red btn-sm" style="flex:1;" type="button" onclick="closeModal('profileModal');setAdminUserRole('company');openAdminModal();askRejectCompany('${safeJsArg(u.id)}')">❌ Татгалзах</button></div>`
      : '';
  const safeProfLic = safeLicenseImg(meta.licenseUrl);
  const licenseBlock = isComp
    ? safeProfLic
      ? `<div class="license-card"><div class="license-card-title"><span>📄 Тусгай зөвшөөрлийн зураг (хавсаргасан)</span><button type="button" class="link-btn" style="font-size:11px;color:#1d4ed8;" onclick="openLicenseModal('${safeJsArg(u.id)}')">Томоор харах</button></div><button type="button" class="license-thumb-btn" onclick="openLicenseModal('${safeJsArg(u.id)}')"><img src="${esc(safeProfLic)}" alt="Тусгай зөвшөөрөл" referrerPolicy="no-referrer"/></button></div>`
      : `<div class="split-box" style="color:var(--s6);">📄 Тусгай зөвшөөрлийн зураг хараахан оруулаагүй байна.</div>`
    : '';
  const bioBlock = u.bio
    ? isComp
      ? `<div class="split-box" style="background:var(--comp-soft);border-color:var(--comp-bdr);"><div style="font-size:11.5px;font-weight:800;color:#1e3a8a;margin-bottom:4px;">📋 Компанийн танилцуулга</div><p style="font-size:12.5px;line-height:1.45;color:var(--s8);">${esc(u.bio)}</p></div>`
      : `<p style="font-size:12.5px;background:var(--s1);padding:10px;border-radius:10px;margin-bottom:10px;">${esc(u.bio)}</p>`
    : '';
  const targetSusp = getActiveSuspension(u.id);
  const viewerIsProv = Boolean(
    appState.profile && isProv(appState.profile.role),
  );
  const canCallOrder =
    prov &&
    !viewerIsSelf &&
    !viewerIsProv &&
    (!isComp || isCompanyApproved(u)) &&
    !targetSusp;
  const suspBadgeProfile =
    targetSusp && (viewerIsAdmin || viewerIsSelf)
      ? `<div class="worker-suspend-banner" style="margin:6px 0 8px;"><strong>⛔ Эрх түр хаасан (${formatSuspendRemaining(targetSusp.suspended_until)})</strong>${formatSuspendDate(targetSusp.suspended_until)} хүртэл.${targetSusp.reason ? ` Шалтгаан: ${esc(targetSusp.reason)}` : ''}</div>`
      : '';
  const profileModHtml = `<div id="profileModerationBox" style="margin-bottom:8px;">${buildAdminModerationHtml(u, 'profileSuspendReasonInput')}</div>`;
  const targetPrem = getActivePremium(u.id);
  const premBadgeProf = targetPrem
    ? ` <span class="premium-badge">👑 PREMIUM</span>`
    : '';
  const adminPremHtml = buildAdminPremiumHtml(u);
  if (body) {
    body.innerHTML = `<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">${avHtml(u, targetPrem && prov ? `<span class="status-dot ${u.is_available ? 'is-premium-dot' : 'busy'}"></span>` : '')}<div><b style="font-size:17px;">${esc(u.full_name)}</b>${u.is_admin ? ` <span class="admin-role-badge role-admin">👑 Админ</span>` : ''}${premBadgeProf}<div style="font-size:12.5px;color:#475569;">📍 ${esc(u.district)} (${dist.toFixed(1)} км)</div>${roleBadgeHtml}${prov ? `<div style="font-size:12px;color:${targetPrem && u.is_available ? '#b45309' : '#15803d'};font-weight:700;margin-top:2px;">${u.is_available ? (targetPrem ? '✨ Идэвхтэй • Бэлэн' : '🟢 Бэлэн') : '⚪ Завгүй'} • ${Number(u.experience_years || 0)} жил</div>` : ''}</div></div>${suspBadgeProfile}${compBannerHtml}${adminApprovalControls}${adminPremHtml}${profileModHtml}<div class="split-box">${canSeePhone ? `<div class="split-row"><span>${viewerIsAdmin && !viewerIsSelf && !revealedForUser ? '📞 Утас (Зөвхөн Админ):' : '📞 Утас:'}</span><span><b>${esc(u.phone)}</b> <button class="link-btn" style="font-size:11px;margin-left:4px;" aria-label="Дугаар хуулах" onclick="copyText('${safeJsArg(normP(u.phone) || u.phone)}')">📋</button></span></div>` : `<div class="split-row"><span>🔒 Утас:</span><span style="color:var(--s6);font-weight:600;">Дуудлага өгч «Залгах» дарснаар харагдана</span></div>`}${viewerIsAdmin && hasBank ? `<div class="split-row"><span>🏦 Данс (Админ):</span><b>${esc(u.bank_name || '')} • ${esc(u.bank_account)}</b></div>` : ''}${(isB || isComp) && u.leader_name ? `<div class="split-row"><span>${isComp ? '👔 Хариуцах хүн:' : '👷 Ахлагч:'}</span><b>${esc(u.leader_name)}</b></div>` : ''}${isComp && meta.scope ? `<div class="split-row"><span>🔧 Чиглэл:</span><span>${esc(meta.scope)}</span></div>` : ''}${isB && u.equipment ? `<div class="split-row"><span>🔧 Тоноглол:</span><span>${esc(u.equipment)}</span></div>` : ''}${prov ? `<div class="split-row"><span>💵 Суурь хөлс:</span><b>${fmt(u.base_fee_mnt)}</b></div>` : ''}</div><div class="perf-grid"><div class="perf-item"><div class="perf-num">${Number(pf.completed_count || 0)}</div><div class="perf-lbl">Хийсэн ажил</div></div><div class="perf-item"><div class="perf-num">${Number(pf.completion_rate || 0)}%</div><div class="perf-lbl">Гүйцэтгэл</div></div><div class="perf-item"><div class="perf-num">★ ${esc(pf.avg_rating || 'Шинэ')}</div><div class="perf-lbl">${Number(pf.review_count || 0)} үнэлгээ</div></div></div>${bioBlock}${licenseBlock}<div style="display:grid;grid-template-columns:${canSeePhone ? '1fr 1fr' : '1fr'};gap:8px;margin-bottom:8px;">${canSeePhone ? `<a class="btn btn-green btn-sm" href="tel:${esc(normP(u.phone) || u.phone)}">📞 Залгах</a>` : ''}<a class="btn btn-navy btn-sm" href="${esc(safeHref(navUrl(u.lat, u.lng)))}" target="_blank" rel="noopener noreferrer">🧭 Зам харах</a></div><div style="display:flex;gap:8px;margin-bottom:8px;">${canCallOrder ? `<button class="btn btn-yellow btn-sm" style="flex:1;" onclick="closeModal('profileModal');openRequestModal('${safeJsArg(u.id)}')">⚡ Дуудах</button>` : ''}<button class="btn btn-outline btn-sm" style="flex:1;" onclick="shareLink('${safeJsArg(u.id)}')">🔗 Линк хуваалцах</button></div>${canReport ? `<button class="btn btn-red btn-sm btn-full" onclick="closeModal('profileModal');openComplaintModal(null,'${safeJsArg(u.id)}')">🚨 Энэ хүний талаар гомдол гаргах</button>` : ''}<div class="section-header"><div class="section-title">🛠️ Хийсэн ажлын түүх</div></div>${rHtml}<div class="section-header"><div class="section-title">⭐ Үнэлгээ & Комментууд</div></div>${revs.length ? revs.map((r) => `<div style="border-top:1px solid var(--s2);padding:7px 0;font-size:12.5px;"><div style="display:flex;justify-content:space-between;"><b>${esc(r.reviewer_name || 'Хэрэглэгч')}</b><span class="star">${'★'.repeat(Math.min(5, Math.max(0, Number(r.rating) || 0)))}</span></div><div style="color:var(--s6);margin-top:2px;">${esc(r.comment)}</div></div>`).join('') : `<div style="font-size:12px;color:#64748b;">Одоогоор коммент байхгүй.</div>`}`;
  }
}

export function revealAndCall(jobId: string) {
  const j = appState.jobs.find((x) => String(x.id) === String(jobId));
  const p = appState.profile;
  if (!j || !p) return;
  const isParticipant = j.customer_id === p.id || j.electrician_id === p.id;
  if (!isParticipant || ['cancelled', 'rejected'].includes(j.status)) return;
  revealedPhoneJobs.add(String(jobId));
  renderJobs();
  const otherId = isProv(p.role) ? j.customer_id : j.electrician_id;
  const other = appState.relatedUsers[otherId];
  const phone = other?.phone ? normP(other.phone) || other.phone : '';
  if (phone) {
    showToast(`📞 Дугаар нээгдлээ: ${phone}`);
  }
}

export function askDeleteJob(jobId: string) {
  pendingDeleteJobId = jobId;
  renderJobs();
}

export function cancelDeleteJob() {
  pendingDeleteJobId = null;
  renderJobs();
}

export function confirmDeleteJob(jobId: string) {
  const p = appState.profile;
  if (!p) return;
  const j = appState.jobs.find((x) => String(x.id) === String(jobId));
  if (!j || !['cancelled', 'rejected'].includes(j.status)) return;
  addHiddenJobId(p.id, String(jobId));
  pendingDeleteJobId = null;
  revealedPhoneJobs.delete(String(jobId));
  renderJobs();
  updateBadge();
  showToast('🗑️ Цуцлагдсан захиалгыг устгалаа');
}

function updateBadge() {
  const p = appState.profile;
  const b = el('jobsNavBadge');
  if (!b) return;
  if (!p) {
    b.style.display = 'none';
    return;
  }
  const prov = isProv(p.role);
  const c = appState.jobs.filter(
    (j) =>
      (prov ? j.electrician_id === p.id : j.customer_id === p.id) &&
      ['pending', 'negotiating', 'accepted'].includes(j.status),
  ).length;
  b.style.display = c > 0 ? 'grid' : 'none';
  b.textContent = String(c);
}

export function startNearbySearch() {
  startLiveGPS(true);
  switchTab('map');
  showToast('📍 Таны байршилд ойр цахилгаанчдыг хайж байна...');
  window.setTimeout(() => {
    const count = getSortedElecs().length;
    showToast(
      count
        ? `⚡ ${count} цахилгаанчин / бригад / компани олдлоо. Газрын зураг дээрээс сонгоорой.`
        : 'Одоогоор ойр мэргэжилтэн, компани бүртгэгдээгүй байна.',
    );
  }, 900);
}

export function switchTab(
  t: 'home' | 'map' | 'jobs' | 'profile' | 'tools',
) {
  document.querySelectorAll('.page').forEach((x) => x.classList.remove('active'));
  el('page-' + t)?.classList.add('active');
  document
    .querySelectorAll('.nav-item')
    .forEach((b) =>
      b.classList.toggle('active', (b as HTMLElement).dataset.tab === t),
    );
  if (t === 'map') initMapIfNeeded();
}

export function setFilter(f: string, target: HTMLElement) {
  currentFilter = f;
  document
    .querySelectorAll('#filterChips .chip')
    .forEach((c) => c.classList.remove('active'));
  target.classList.add('active');
  renderElecLists();
}

export function setMapFilter(
  f: 'all' | 'brigade' | 'electrician' | 'company' | 'jobs',
  target: HTMLElement,
) {
  currentMapFilter = f;
  document
    .querySelectorAll('#mapFilterChips .chip')
    .forEach((c) => c.classList.remove('active'));
  target.classList.add('active');
  renderElecLists();
  refreshActiveMap();
}

export function setJobTab(t: 'active' | 'history') {
  currentJobTab = t;
  el('segActiveBtn')?.classList.toggle('active', t === 'active');
  el('segHistoryBtn')?.classList.toggle('active', t === 'history');
  renderJobs();
}

export function openModal(id: string) {
  el(id)?.classList.add('open');
}

export function closeModal(id: string) {
  el(id)?.classList.remove('open');
}

export function closeBackdrop(e: React.MouseEvent, id: string) {
  if ((e.target as HTMLElement).id === id) closeModal(id);
}

export function openRequestModal(preId: string | null) {
  if (!appState.profile) {
    showToast('⚠️ Нэвтэрнэ үү.');
    return switchTab('profile');
  }
  if (isProv(appState.profile.role))
    return showToast('⚠️ Зөвхөн хэрэглэгч дуудлага өгнө.');
  if (preId) {
    const target = appState.relatedUsers[preId];
    if (target && effectiveRole(target) === 'company' && !isCompanyApproved(target)) {
      return showToast('⏳ Энэ компани админы баталгаажуулалт хүлээж байна.');
    }
    if (isUserSuspended(preId)) {
      return showToast('⛔ Энэ гүйцэтгэгчийн ажил хийх эрх түр хаагдсан байна.');
    }
  }
  const elecs = getSortedElecs();
  if (!elecs.length)
    return showToast('⚠️ Бүртгэлтэй цахилгаанчин/бригад/компани алга.');
  const sel = el<HTMLSelectElement>('reqElectricianId');
  if (sel) {
    sel.innerHTML = elecs
      .map(
        (e) =>
          `<option value="${e.id}" ${e.id === preId ? 'selected' : ''}>${effectiveRole(e) === 'company' ? '🏢 ' : effectiveRole(e) === 'brigade' ? '🏗️ ' : '⚡ '}${esc(e.full_name)} (${e.distance.toFixed(1)} км • ${fmt(e.base_fee_mnt)})</option>`,
      )
      .join('');
    const price = el<HTMLInputElement>('reqPrice');
    if (price)
      price.value = String(
        (elecs.find((e) => e.id === sel.value) || elecs[0]).base_fee_mnt ||
          40000,
      );
  }
  openModal('requestModal');
}

export async function submitServiceRequest(e: React.FormEvent) {
  e.preventDefault();
  if (!sb || !appState.session) return;
  const b = el<HTMLButtonElement>('reqSubmitBtn');
  if (b) b.disabled = true;
  const elecId = el<HTMLSelectElement>('reqElectricianId')?.value || '';
  const cat = el<HTMLSelectElement>('reqCategory')?.value || '';
  const urg = el<HTMLSelectElement>('reqUrgency')?.value || '';
  const descEl = el<HTMLTextAreaElement>('reqDesc');
  const desc = descEl?.value.trim() || '';
  const encodedDesc = encodeJobDesc(desc, reqPhotoData);
  const price = Number(el<HTMLInputElement>('reqPrice')?.value);
  const {data, error} = await sb.rpc('create_job_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_elec_id: elecId,
    p_category: cat,
    p_urgency: urg,
    p_desc: encodedDesc,
    p_price: price,
    p_lat: appState.userLocation.lat,
    p_lng: appState.userLocation.lng,
    p_loc_label: appState.userLocation.label,
  });
  if (b) b.disabled = false;
  if (error || data?.error) {
    const msg = error?.message || data?.error || '';
    if (reqPhotoData && /too long|character varying/i.test(msg)) {
      return showToast(
        '⚠️ Гэмтлийн зураг хэт том байна. Зургийг хасах эсвэл өөр жижиг зураг сонгоно уу.',
      );
    }
    return showToast('❌ ' + msg);
  }
  if (descEl) descEl.value = '';
  clearJobPhoto();
  closeModal('requestModal');
  await loadServer();
  notifyLive('new_job', {electricianId: elecId});
  setJobTab('active');
  switchTab('jobs');
  showToast('🚀 Дуудлага илгээгдлээ!');
}

async function setServerAvailability(isAvailable: boolean) {
  if (!sb || !appState.session) return;
  await sb.rpc('update_my_profile', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_lat: null,
    p_lng: null,
    p_is_available: isAvailable,
    p_bank_name: null,
    p_bank_acc: null,
    p_bank_holder: null,
    p_bio: null,
    p_avatar_url: null,
    p_team_size: null,
    p_leader_name: null,
    p_equipment: null,
  });
}

export async function toggleMyAvailability() {
  const p = appState.profile;
  if (!sb || !p || !appState.session) return;
  if (isProv(p.role) && !p.is_available) {
    if (isUserSuspended(p.id)) {
      return showToast('⛔ Таны ажил хийх эрх түр хаагдсан байна.');
    }
    const blocking = getBlockingProviderJob(p.id);
    if (blocking) {
      return showToast(blockingJobToastMessage(blocking));
    }
  }
  await setServerAvailability(!p.is_available);
  await loadServer();
  notifyLive('user_update');
}

export async function jobAction(
  jobId: string,
  action: string,
  price: number | null = null,
) {
  if (!sb || !appState.session) return;
  const p = appState.profile;
  const j = appState.jobs.find((x) => x.id === jobId);
  const prov = p && isProv(p.role);

  // Enforce: provider cannot accept a new job while suspended or with unpaid/active job
  if (prov && (action === 'accept' || action === 'accept_price')) {
    if (isUserSuspended(p.id)) {
      return showToast('⛔ Таны ажил хийх эрх түр хаагдсан тул дуудлага авах боломжгүй.');
    }
    const blocking = getBlockingProviderJob(p.id, jobId);
    if (blocking) {
      return showToast(blockingJobToastMessage(blocking));
    }
  }

  // Enforce: cannot mark job complete before payment is paid
  if (action === 'complete' && j && j.payment_status === 'unpaid') {
    return showToast(
      '🔒 Эхлээд төлбөрийг апп-аар төлсний дараа ажлыг «Дууссан» болгоно уу!',
    );
  }

  const toId = j
    ? j.customer_id === appState.session.id
      ? j.electrician_id
      : j.customer_id
    : null;
  const {data, error} = await sb.rpc('job_action_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_job_id: jobId,
    p_action: action,
    p_price: price,
  });
  if (error || data?.error) return showToast(data?.error || error?.message);

  // Automatically sync provider availability on accept / complete / cancel
  if (prov && (action === 'accept' || action === 'accept_price')) {
    try {
      await setServerAvailability(false);
    } catch {
      // ignore availability sync failure
    }
  }

  await loadServer();

  if (prov && (action === 'complete' || action === 'cancel')) {
    if (!getBlockingProviderJob(p.id)) {
      try {
        await setServerAvailability(true);
        await loadServer();
      } catch {
        // ignore availability sync failure
      }
    }
  }

  notifyLive('job_update', {jobId, toUserId: toId});
  if (action === 'accept')
    showToast('✅ Ажил авлаа! Төлбөр төлөгдөж дууссаны дараа шинэ ажил авна.');
  if (action === 'complete')
    showToast('🏁 Ажил дууслаа! Одоо дараагийн ажил авах боломжтой.');
  if (action === 'accept_price') showToast('✅ Баталгаажлаа!');
  if (action === 'admin_payout') {
    openAdminModal();
    showToast('💸 Цалин олголт баталгаажлаа!');
  }
}

export function openCancelModal(jobId: string) {
  cancelTargetJobId = jobId;
  const note = el<HTMLInputElement>('cancelReasonNote');
  if (note) note.value = '';
  openModal('cancelModal');
}

export async function submitCancelJob(e: React.FormEvent) {
  e.preventDefault();
  if (!sb || !appState.session || !cancelTargetJobId) return;
  const btn = el<HTMLButtonElement>('cancelSubmitBtn');
  if (btn) btn.disabled = true;
  const reason = el<HTMLSelectElement>('cancelReasonSelect')?.value || '';
  const note = el<HTMLInputElement>('cancelReasonNote')?.value.trim() || '';
  const msg = `🚫 Дуудлага цуцлагдлаа. Шалтгаан: ${reason}${note ? ' (' + note + ')' : ''}`;
  const j = appState.jobs.find((x) => x.id === cancelTargetJobId);
  const toId = j
    ? j.customer_id === appState.session.id
      ? j.electrician_id
      : j.customer_id
    : null;
  const {data, error} = await sb.rpc('job_action_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_job_id: cancelTargetJobId,
    p_action: 'cancel',
    p_price: null,
  });
  if (btn) btn.disabled = false;
  if (error || data?.error)
    return showToast(
      '❌ ' + (data?.error || error?.message || 'Цуцлах боломжгүй байна'),
    );
  try {
    await sb.rpc('send_message_rpc', {
      p_user_id: appState.session.id,
      p_token: appState.session.token,
      p_job_id: cancelTargetJobId,
      p_message: msg,
    });
  } catch {
    // ignore message error
  }
  closeModal('cancelModal');
  await loadServer();
  const p = appState.profile;
  const wasBlocking = Boolean(p && j && isBlockingProviderJob(j, p.id));
  if (p && isProv(p.role) && wasBlocking && !getBlockingProviderJob(p.id)) {
    try {
      await setServerAvailability(true);
      await loadServer();
    } catch {
      // ignore availability sync failure
    }
  }
  notifyLive('job_update', {jobId: cancelTargetJobId, toUserId: toId});
  showToast('🚫 Дуудлага цуцлагдлаа.');
}

export function openChatModal(id: string) {
  activeChatJobId = id;
  renderChatModal();
  openModal('chatModal');
}

function renderChatModal() {
  const j = appState.jobs.find((x) => x.id === activeChatJobId);
  const p = appState.profile;
  if (!j || !p) return;
  const other = isProv(p.role)
    ? appState.relatedUsers[j.customer_id]
    : appState.relatedUsers[j.electrician_id];
  const t = el('chatModalTitle');
  const sum = el('chatJobSummary');
  const offer = el('currentOfferText');
  const bar = el('negotiateBar');
  if (t) t.textContent = '💬 ' + (other?.full_name || 'Чат');
  if (sum) sum.textContent = `${j.category} • ${stInfo(j.status).label}`;
  if (offer) offer.textContent = fmt(j.agreed_price_mnt || j.proposed_price_mnt);
  const prov = isProv(p.role);
  const blockingOther = prov ? getBlockingProviderJob(p.id, j.id) : null;
  if (bar) {
    bar.style.display =
      j.status === 'pending' || j.status === 'negotiating' ? 'block' : 'none';
    const acceptBtn = bar.querySelector('button.btn-green') as HTMLButtonElement | null;
    if (acceptBtn) {
      acceptBtn.disabled = !!blockingOther;
      acceptBtn.textContent = blockingOther
        ? '🔒 Өмнөх ажил дуусаагүй'
        : '✅ Зөвшөөрөх';
    }
  }
  const msgs = appState.messagesByJob[j.id] || [];
  const box = el('chatMessagesBox');
  if (box) {
    box.innerHTML = msgs
      .map(
        (m) =>
          `<div class="msg ${!m.sender_id ? 'system' : m.sender_id === p.id ? 'mine' : 'theirs'}">${esc(m.message)}<span class="msg-time">${fmtTime(m.created_at)}</span></div>`,
      )
      .join('');
    box.scrollTop = box.scrollHeight;
  }
}

export async function sendChatMessage(e: React.FormEvent) {
  e.preventDefault();
  const inp = el<HTMLInputElement>('chatInput');
  const t = inp?.value.trim() || '';
  if (!sb || !t || !appState.session || !activeChatJobId) return;
  if (inp) inp.value = '';
  const j = appState.jobs.find((x) => x.id === activeChatJobId);
  const toId = j
    ? j.customer_id === appState.session.id
      ? j.electrician_id
      : j.customer_id
    : null;
  await sb.rpc('send_message_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_job_id: activeChatJobId,
    p_message: t,
  });
  await loadServer();
  notifyLive('new_msg', {jobId: activeChatJobId, toUserId: toId});
}

export async function sendCounterOffer() {
  const inp = el<HTMLInputElement>('counterPriceInput');
  const v = Number(inp?.value);
  if (!v || v < 5000) return showToast('5,000₮+ оруулна уу');
  if (inp) inp.value = '';
  if (activeChatJobId) await jobAction(activeChatJobId, 'counter', v);
}

export async function acceptCurrentPrice() {
  if (activeChatJobId) await jobAction(activeChatJobId, 'accept_price');
}

const BANKS = [
  {name: 'Хаан Банк', short: 'ХААН', color: '#006b3f'},
  {name: 'ХасБанк', short: 'ХАС', color: '#f97316'},
  {name: 'Голомт', short: 'ГБ', color: '#1d4ed8'},
  {name: 'ХХБ (TDB)', short: 'ХХБ', color: '#0284c7'},
  {name: 'QPay', short: 'QPay', color: '#0a192f'},
  {name: 'SocialPay', short: 'SP', color: '#7c3aed'},
];

export function togglePayConfirm(checked: boolean) {
  const btn = el<HTMLButtonElement>('payConfirmBtn');
  if (btn) btn.disabled = !checked;
}

export async function openPaymentModal(jobId: string) {
  const j = appState.jobs.find((x) => x.id === jobId);
  const s = appState.platformSettings;
  if (!j) return;
  const tot = j.agreed_price_mnt || j.proposed_price_mnt;
  const ref = j.id.slice(0, 8).toUpperCase();
  const customerPhone = normP(
    appState.relatedUsers[j.customer_id]?.phone || appState.profile?.phone || '',
  );
  const transferMemo = customerPhone || ref;
  const body = el('paymentModalBody');
  if (body) body.innerHTML = `<div class="empty-state">⏳ QR бэлдэж байна...</div>`;
  openModal('paymentModal');
  let qrSrc = '';
  let qpayUrls: any[] = [];
  if (s.qpay_edge_url && s.qpay_edge_url.startsWith('http')) {
    try {
      const r = await fetch(s.qpay_edge_url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          jobId: j.id,
          amount: tot,
          description: transferMemo,
        }),
      });
      const qd = await r.json();
      if (qd.qr_image) {
        const cleaned = String(qd.qr_image).replace(/\s+/g, '');
        if (/^[a-z0-9+/=]+$/i.test(cleaned)) {
          qrSrc = `data:image/png;base64,${cleaned}`;
        }
      } else if (qd.qr_text) qrSrc = makeQr(String(qd.qr_text));
      if (Array.isArray(qd.urls)) qpayUrls = qd.urls;
    } catch {
      // fallback to static QR
    }
  }
  if (!qrSrc) {
    const payload =
      s.static_qr_text && s.static_qr_text.trim()
        ? s.static_qr_text.trim()
        : `BANK:${s.bank_name};ACC:${s.account_number};NAME:${s.account_holder};AMT:${tot};REF:${transferMemo}`;
    qrSrc = makeQr(payload);
  }
  const safeQr = safeQrSrc(qrSrc);
  const bankGrid = qpayUrls.length
    ? qpayUrls
        .slice(0, 9)
        .map((u) => {
          const href = safeHref(u?.link);
          return href
            ? `<a class="bank-app-btn" href="${esc(href)}"><div class="bank-ico" style="background:#0a192f;">🏦</div><span>${esc(u?.name)}</span></a>`
            : '';
        })
        .join('')
    : BANKS.map(
        (b) =>
          `<button class="bank-app-btn" onclick="openFallbackBank('${safeJsArg(b.name)}','${safeJsArg(s.account_number)}',${Number(tot) || 0},'${safeJsArg(transferMemo)}')"><div class="bank-ico" style="background:${safeHexColor(b.color)};">${esc(b.short)}</div><span>${esc(b.name)}</span></button>`,
      ).join('');
  if (body) {
    body.innerHTML = `<div class="memo-warn"><div><b>⚠️ АНХААР: Гүйлгээний утга дээр ЗӨВХӨН дугаараа бичнэ үү!</b></div><div style="margin-top:3px;">Өөр үг (цахилгаан, төлбөр, нэр), зай, тэмдэгт битгий нэмээрэй — зөвхөн доорх <b>${customerPhone ? 'утасны дугаарыг' : 'кодыг'}</b> бичсэнээр админ таны төлбөрийг шууд баталгаажуулна.</div><div class="memo-box"><span class="memo-num">${esc(transferMemo)}</span><button class="btn btn-navy btn-sm" type="button" onclick="copyText('${safeJsArg(transferMemo)}')">📋 Утга хуулах</button></div></div><div class="pay-req">🔒 Төлбөр тооцоог зөвхөн апп доторх QR / Дансаар хийнэ (бэлнээр төлөхгүй).</div><div class="qr-box"><div style="font-size:12px;font-weight:800;color:var(--navy);">Төлөх дүн: <span style="font-size:17px;">${fmt(tot)}</span></div><div style="font-size:11px;color:var(--s6);margin-top:2px;">${qpayUrls.length ? '✅ QPay шууд нэхэмжлэх' : `${esc(s.bank_name)}: ${esc(s.account_number)}`}</div><div class="qr-frame">${safeQr ? `<img src="${esc(safeQr)}" alt="QR" />` : 'QR алга'}</div><div style="font-size:11px;color:var(--s6);">Доорх банкны апп дээр дарж шилжүүлнэ үү 👇</div><div class="bank-grid">${bankGrid}</div><div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" style="flex:1;" type="button" onclick="copyText('${safeJsArg(s.account_number)}')">📋 Данс хуулах</button>${safeQr ? `<a class="btn btn-navy btn-sm" style="flex:1;" href="${esc(safeQr)}" download="qr-${esc(transferMemo)}.png">⬇️ QR хадгалах</a>` : ''}</div></div><div class="split-box"><div class="split-row"><span>Гүйлгээний утга (зөвхөн дугаар):</span><b>${esc(transferMemo)}</b></div><div class="split-row"><span>Захиалгын код:</span><span>${esc(ref)}</span></div><div class="split-row"><span>Платформ (5%):</span><span>${fmt(j.platform_fee_mnt)}</span></div><div class="split-row"><span>Гүйцэтгэгч (95%):</span><span style="color:#15803d;">${fmt(j.electrician_net_mnt)}</span></div></div><label class="pay-confirm-row"><input type="checkbox" id="payMemoConfirm" onchange="togglePayConfirm(this.checked)" /><span>Гүйлгээний утга дээр ЗӨВХӨН «${esc(transferMemo)}» дугаараа (өөр үггүй) бичсэнээ баталгаажууллаа.</span></label><button class="btn btn-green btn-full" id="payConfirmBtn" disabled onclick="markPaid('${safeJsArg(j.id)}')">✅ Апп-аар шилжүүлж төллөө</button>`;
  }
}

export function openFallbackBank(
  n: string,
  a: string,
  amt: number,
  memo: string,
) {
  copyText(a);
  showToast(
    `🏦 ${n}: ${a} данс руу ${fmt(amt)} шилжүүлэхдээ УТГА дээр ЗӨВХӨН «${memo}» гэж бичээрэй!`,
  );
}

export async function markPaid(id: string) {
  const cb = el<HTMLInputElement>('payMemoConfirm');
  if (cb && !cb.checked) {
    return showToast(
      '⚠️ Эхлээд гүйлгээний утга дээр зөвхөн дугаараа бичсэнээ чагтална уу.',
    );
  }
  await jobAction(id, 'pay_bank');
  closeModal('paymentModal');
  showToast('✅ Төлбөр бүртгэгдлээ!');
}

export function openReviewModal(id: string) {
  activeReviewJobId = id;
  const rt = el('reviewModalTitle');
  if (rt) {
    rt.textContent = isProv(appState.profile?.role)
      ? '⭐ Үйлчлүүлэгчид коммент бичих'
      : '⭐ Ажлын үнэлгээ & Коммент';
  }
  pickStar(5);
  openModal('reviewModal');
}

export function pickStar(n: number) {
  selectedStar = n;
  document
    .querySelectorAll('#starPicker span')
    .forEach((s, i) => s.classList.toggle('on', i < n));
}

export async function submitReview(e: React.FormEvent) {
  e.preventDefault();
  if (!sb || !appState.session || !activeReviewJobId) return;
  const txt = el<HTMLTextAreaElement>('reviewText');
  const {data, error} = await sb.rpc('submit_review_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_job_id: activeReviewJobId,
    p_rating: selectedStar,
    p_comment: txt?.value.trim() || '',
  });
  if (error || data?.error) return showToast('❌ ' + (data?.error || error?.message));
  if (txt) txt.value = '';
  closeModal('reviewModal');
  await loadServer();
  showToast('⭐ Коммент хадгалагдлаа!');
}

export function openComplaintModal(jobId: string | null, targetId: string) {
  if (!appState.session) {
    showToast('⚠️ Эхлээд нэвтэрнэ үү.');
    return switchTab('profile');
  }
  compState = {jobId: jobId || null, targetId};
  const tg = appState.relatedUsers[targetId];
  const lbl = el('compTargetLabel');
  if (lbl) lbl.textContent = 'Хэний эсрэг: ' + (tg?.full_name || 'Хэрэглэгч');
  openModal('complaintModal');
}

export async function submitComplaint(e: React.FormEvent) {
  e.preventDefault();
  if (!sb || !appState.session) return;
  const det = el<HTMLTextAreaElement>('compDetails');
  const {data, error} = await sb.rpc('submit_complaint_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_job_id: compState.jobId,
    p_target_id: compState.targetId,
    p_reason: el<HTMLSelectElement>('compReason')?.value || '',
    p_details: det?.value.trim() || '',
  });
  if (error || data?.error) return showToast('❌ ' + (data?.error || error?.message));
  const targetId = compState.targetId;
  const reason = el<HTMLSelectElement>('compReason')?.value || '';
  if (det) det.value = '';
  closeModal('complaintModal');
  await loadServer();
  notifyLive('complaint', {targetId, reason});
  showToast('🚨 Гомдол бүртгэгдэж, тухайн хүнд автоматаар анхааруулга очлоо!');
}

export async function resolveComplaint(id: string) {
  if (!sb || !appState.session) return;
  // Avoid window.prompt inside iframe/standalone; resolve cleanly with default note.
  const note = 'Шалгаж шийдвэрлэлээ.';
  await sb.rpc('resolve_complaint_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_complaint_id: id,
    p_note: note,
  });
  await loadServer();
  openAdminModal();
  showToast('✅ Гомдол шийдвэрлэгдлээ!');
}

function getAllKnownUsers(): any[] {
  const byId: Record<string, any> = {};
  Object.values(appState.relatedUsers).forEach((u) => {
    if (u?.id) byId[u.id] = u;
  });
  appState.electricians.forEach((e) => {
    if (e?.id) byId[e.id] = {...(byId[e.id] || {}), ...e};
  });
  if (appState.profile?.id) {
    byId[appState.profile.id] = {
      ...(byId[appState.profile.id] || {}),
      ...appState.profile,
    };
  }
  return Object.values(byId).sort((a, b) =>
    String(a.full_name || '').localeCompare(String(b.full_name || ''), 'mn'),
  );
}

function adminRoleBadge(u: any): string {
  if (u?.is_admin) {
    return `<span class="admin-role-badge role-admin">👑 Админ</span>`;
  }
  const er = effectiveRole(u);
  if (er === 'company') {
    return `<span class="admin-role-badge role-comp">🏢 Компани</span>`;
  }
  if (er === 'brigade') {
    return `<span class="admin-role-badge role-brig">🏗️ Бригад</span>`;
  }
  if (er === 'electrician') {
    return `<span class="admin-role-badge role-elec">⚡ Цахилгаанчин</span>`;
  }
  return `<span class="admin-role-badge">👤 Үйлчлүүлэгч</span>`;
}

function renderAdminUsersList() {
  const listEl = el('adminUsersList');
  const countEl = el('adminUsersCount');
  const users = getAllKnownUsers();
  const qRaw = adminUserQuery.trim().toLowerCase();
  const qDigits = normP(adminUserQuery);
  const filtered = users.filter((u) => {
    if (adminUserRole !== 'all') {
      const er = effectiveRole(u);
      if (adminUserRole === 'customer' && isProv(er)) return false;
      if (adminUserRole === 'electrician' && er !== 'electrician') return false;
      if (adminUserRole === 'brigade' && er !== 'brigade') return false;
      if (adminUserRole === 'company' && er !== 'company') return false;
    }
    if (!qRaw && !qDigits) return true;
    const phoneDigits = normP(u.phone);
    const name = String(u.full_name || '').toLowerCase();
    const district = String(u.district || '').toLowerCase();
    const bankAcc = normP(u.bank_account);
    const matchDigits =
      Boolean(qDigits) &&
      (phoneDigits.includes(qDigits) || bankAcc.includes(qDigits));
    const matchText =
      Boolean(qRaw) && (name.includes(qRaw) || district.includes(qRaw));
    return matchDigits || matchText;
  });
  if (countEl) {
    countEl.textContent = `${filtered.length} / ${users.length} хэрэглэгч`;
  }
  if (!listEl) return;
  if (!filtered.length) {
    listEl.innerHTML = `<div class="card empty-state" style="padding:16px;">Хайлттай тохирох дугаар эсвэл хэрэглэгч олдсонгүй.</div>`;
    return;
  }
  listEl.innerHTML = filtered
    .map((u) => {
      const cleanPhone = normP(u.phone) || String(u.phone || '');
      const hasBank =
        u.bank_account && String(u.bank_account).trim().length > 4;
      const er = effectiveRole(u);
      const prov = isProv(er);
      const isComp = er === 'company';
      const meta = isComp ? parseCompanyMeta(u) : null;
      const appr = isComp ? getCompanyApproval(u) : null;
      const apprBadge = isComp ? companyStatusBadgeHtml(u) : '';
      const rejectNoteHtml =
        isComp && appr?.status === 'rejected' && appr.note
          ? `<div class="admin-reject-note">Шалтгаан: ${esc(appr.note)}</div>`
          : '';
      const rejectBoxHtml =
        isComp && rejectingCompanyId === String(u.id)
          ? `<div class="admin-reject-box"><input class="input" id="adminRejectNoteInput" type="text" placeholder="Татгалзах шалтгаан (жнь: Зөвшөөрлийн зураг бүдэг)..." /><div style="display:flex;gap:6px;"><button class="btn btn-red btn-sm" style="flex:1;" type="button" onclick="confirmRejectCompany('${esc(u.id)}')">❌ Татгалзах</button><button class="btn btn-outline btn-sm" type="button" onclick="cancelRejectCompany()">Болих</button></div></div>`
          : '';
      const approvalRowHtml = isComp
        ? `<div class="admin-approval-row">${
            appr?.status !== 'approved'
              ? `<button class="btn btn-green btn-sm" style="flex:1;" type="button" onclick="approveCompany('${esc(u.id)}')">✅ Зөвшөөрөх</button>`
              : `<button class="btn btn-outline btn-sm" style="flex:1;" type="button" onclick="resetCompanyApproval('${esc(u.id)}')">↩️ Хүлээгдэж буй</button>`
          }${
            rejectingCompanyId !== String(u.id)
              ? `<button class="btn btn-red btn-sm" style="flex:1;" type="button" onclick="askRejectCompany('${esc(u.id)}')">❌ Татгалзах</button>`
              : ''
          }</div>${rejectBoxHtml}`
        : '';
      const activeSusp = getActiveSuspension(u.id);
      const suspBadge = activeSusp ? suspensionBadgeHtml(u) : '';
      const suspNoteHtml =
        activeSusp && activeSusp.reason
          ? `<div class="admin-reject-note">⛔ Хаалт: ${esc(activeSusp.reason)} (${formatSuspendDate(activeSusp.suspended_until)} хүртэл)</div>`
          : activeSusp
            ? `<div class="admin-reject-note">⛔ ${formatSuspendDate(activeSusp.suspended_until)} хүртэл түр хаалттай.</div>`
            : '';
      const modRowHtml = buildAdminModerationHtml(u, 'adminSuspendReasonInput');
      const premAct = getActivePremium(u.id);
      const premBadgeAdmin = premAct
        ? ` <span class="premium-badge">👑 ${formatPremiumRemaining(premAct.expires_at)}</span>`
        : '';
      const premAdminRow = buildAdminPremiumHtml(u);
      return `<div class="admin-user-card ${premAct ? 'is-premium' : ''}"><div class="admin-user-top"><b style="color:var(--navy);font-size:13.5px;">${esc(u.full_name || 'Хэрэглэгч')}${premBadgeAdmin}</b>${adminRoleBadge(u)}</div>${apprBadge || suspBadge ? `<div style="margin-top:2px;">${apprBadge}${suspBadge}${isComp && !meta?.licenseUrl ? ` <span class="comp-status-pending" style="background:#f1f5f9;color:#475569;border-color:#cbd5e1;">⚠️ Зөвшөөрөлгүй</span>` : ''}</div>` : ''}<div class="admin-phone-line">📞 ${esc(u.phone || '-')}${prov ? ` <span style="font-size:11px;font-weight:700;color:${u.is_available ? '#15803d' : '#64748b'};">• ${u.is_available ? '🟢 Бэлэн' : '⚪ Завгүй'}</span>` : ''}</div><div class="admin-meta-line">📍 ${esc(u.district || 'Тодорхойгүй')}${hasBank ? ` • 🏦 ${esc(u.bank_name || '')} ${esc(u.bank_account)}` : ''}</div>${rejectNoteHtml}${suspNoteHtml}<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">${cleanPhone ? `<a class="btn btn-green btn-sm" style="flex:1;" href="tel:${esc(cleanPhone)}">📞 Залгах</a><button class="btn btn-outline btn-sm" style="flex:1;" type="button" onclick="copyText('${safeJsArg(cleanPhone)}')">📋 Дугаар</button>` : ''}${meta?.licenseUrl ? `<button class="btn btn-outline btn-sm" type="button" onclick="openLicenseModal('${safeJsArg(u.id)}')">📄 Зөвшөөрөл</button>` : ''}<button class="btn btn-navy btn-sm" style="flex:1;" type="button" onclick="closeModal('adminModal');openUserProfile('${safeJsArg(u.id)}')">👤 Профайл</button></div>${approvalRowHtml}${premAdminRow}${modRowHtml}</div>`;
    })
    .join('');
}

function renderAdminPayoutsList() {
  const listEl = el('adminPayoutsList');
  if (!listEl) return;
  const jobs = appState.jobs.filter(
    (j) => j.status === 'accepted' || j.status === 'completed',
  );
  const qRaw = adminPayoutQuery.trim().toLowerCase();
  const qDigits = normP(adminPayoutQuery);
  const filtered = jobs.filter((j) => {
    if (!qRaw && !qDigits) return true;
    const elUser = appState.relatedUsers[j.electrician_id] || {};
    const cust = appState.relatedUsers[j.customer_id] || {};
    const ref = String(j.id || '').slice(0, 8).toLowerCase();
    const digitsHay = [
      normP(cust.phone),
      normP(elUser.phone),
      normP(elUser.bank_account),
    ];
    const textHay = [
      String(cust.full_name || '').toLowerCase(),
      String(elUser.full_name || '').toLowerCase(),
      String(j.category || '').toLowerCase(),
      ref,
    ];
    return (
      (Boolean(qDigits) && digitsHay.some((d) => d.includes(qDigits))) ||
      (Boolean(qRaw) && textHay.some((t) => t.includes(qRaw)))
    );
  });
  if (!filtered.length) {
    listEl.innerHTML = `<div class="card empty-state" style="padding:14px;">Тохирох захиалга алга.</div>`;
    return;
  }
  listEl.innerHTML = filtered
    .map((j) => {
      const elUser = appState.relatedUsers[j.electrician_id] || {};
      const cust = appState.relatedUsers[j.customer_id] || {};
      const hasB = elUser.bank_account && elUser.bank_account.length > 4;
      const custMemo = normP(cust.phone) || j.id.slice(0, 8).toUpperCase();
      return `<div class="card" style="padding:11px;margin-bottom:8px;"><div style="display:flex;justify-content:space-between;gap:6px;"><b>${effectiveRole(elUser) === 'company' ? '🏢 ' : effectiveRole(elUser) === 'brigade' ? '🏗️ ' : '⚡ '}${esc(elUser.full_name || 'Гүйцэтгэгч')}</b><span class="status-badge ${j.payout_status === 'paid' ? 'st-accepted' : 'st-pending'}">${j.payout_status === 'paid' ? '✅ Цалин орсон' : '⏳ Хүлээгдэж буй'}</span></div><div style="font-size:12px;color:#475569;margin:4px 0;">${esc(j.category)} • Нийт: ${fmt(j.agreed_price_mnt || j.proposed_price_mnt)} (5%: <b>${fmt(j.platform_fee_mnt)}</b>)</div><div class="split-box"><div class="split-row"><span>👤 Төлөгч (утга):</span><b>${esc(cust.full_name || '-')} • ${esc(custMemo)}</b></div><div class="split-row"><span>🏦 Гүйцэтгэгч данс:</span><b>${hasB ? `${esc(elUser.bank_name)} • ${esc(elUser.bank_account)}` : '⚠️ Данс оруулаагүй'}</b></div>${hasB ? `<div class="split-row"><span>Эзэмшигч:</span><span>${esc(elUser.bank_holder || elUser.full_name)}</span></div>` : ''}<div class="split-row"><span>💸 Шилжүүлэх (95%):</span><b style="color:#15803d;">${fmt(j.electrician_net_mnt)}</b></div></div><div style="display:flex;gap:6px;">${hasB ? `<button class="btn btn-outline btn-sm" type="button" onclick="copyText('${safeJsArg(elUser.bank_account)}')">📋 Данс</button>` : ''}${j.payout_status !== 'paid' ? `<button class="btn btn-green btn-sm" style="flex:1;" type="button" onclick="jobAction('${safeJsArg(j.id)}','admin_payout')">💸 95% Цалин шилжүүлсэн</button>` : ''}</div></div>`;
    })
    .join('');
}

export function setAdminTab(
  t: 'users' | 'complaints' | 'payouts' | 'settings',
) {
  adminTab = t;
  openAdminModal();
}

export function filterAdminUsers(q?: string) {
  if (typeof q === 'string') adminUserQuery = q;
  else adminUserQuery = el<HTMLInputElement>('adminUserSearch')?.value || '';
  renderAdminUsersList();
}

export function clearAdminUserSearch() {
  adminUserQuery = '';
  const inp = el<HTMLInputElement>('adminUserSearch');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  renderAdminUsersList();
}

export function setAdminUserRole(r: string) {
  adminUserRole = r;
  document.querySelectorAll('#adminRoleChips .chip').forEach((c) => {
    c.classList.toggle('active', c.getAttribute('data-arole') === r);
  });
  renderAdminUsersList();
}

export function filterAdminPayouts(q?: string) {
  if (typeof q === 'string') adminPayoutQuery = q;
  else adminPayoutQuery = el<HTMLInputElement>('adminPayoutSearch')?.value || '';
  renderAdminPayoutsList();
}

export function openAdminModal() {
  if (!appState.profile?.is_admin) {
    return showToast('🔒 Энэ хэсэг зөвхөн админд нээлттэй.');
  }
  const s = appState.platformSettings;
  const users = getAllKnownUsers();
  const jobs = appState.jobs.filter(
    (j) => j.status === 'accepted' || j.status === 'completed',
  );
  const fee5 = jobs.reduce((a, j) => a + (j.platform_fee_mnt || 0), 0);
  const pend = jobs
    .filter((j) => j.payout_status !== 'paid')
    .reduce((a, j) => a + (j.electrician_net_mnt || 0), 0);
  const pendCount = jobs.filter((j) => j.payout_status !== 'paid').length;
  const openComps = appState.complaints.filter((c) => c.status === 'open').length;
  const body = el('adminModalBody');
  if (!body) return;

  const pendCompanies = getPendingCompaniesCount();
  let tabContent = '';
  if (adminTab === 'users') {
    tabContent = `
      <div class="admin-search-row">
        <input class="input" id="adminUserSearch" type="search" inputmode="search" placeholder="Утасны дугаар, нэр, дүүргээр шүүх..." value="${esc(adminUserQuery)}" oninput="filterAdminUsers(this.value)" />
        <button class="btn btn-outline btn-sm" type="button" onclick="clearAdminUserSearch()" title="Цэвэрлэх">✕</button>
      </div>
      <div class="chip-row" id="adminRoleChips" style="margin-bottom:8px;">
        <button class="chip ${adminUserRole === 'all' ? 'active' : ''}" type="button" data-arole="all" onclick="setAdminUserRole('all')">Бүгд</button>
        <button class="chip ${adminUserRole === 'company' ? 'active' : ''}" type="button" data-arole="company" onclick="setAdminUserRole('company')">🏢 Компани${pendCompanies ? ` (${pendCompanies})` : ''}</button>
        <button class="chip ${adminUserRole === 'electrician' ? 'active' : ''}" type="button" data-arole="electrician" onclick="setAdminUserRole('electrician')">⚡ Цахилгаанчин</button>
        <button class="chip ${adminUserRole === 'brigade' ? 'active' : ''}" type="button" data-arole="brigade" onclick="setAdminUserRole('brigade')">🏗️ Бригад</button>
        <button class="chip ${adminUserRole === 'customer' ? 'active' : ''}" type="button" data-arole="customer" onclick="setAdminUserRole('customer')">👤 Үйлчлүүлэгч</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;color:var(--s6);font-weight:700;">
        <span>👑 Бүртгэлтэй хүмүүсийн дугаар</span>
        <span id="adminUsersCount">${users.length} / ${users.length} хэрэглэгч</span>
      </div>
      <div id="adminUsersList"></div>
    `;
  } else if (adminTab === 'complaints') {
    tabContent = `
      <div class="section-title" style="margin-bottom:8px;">🚨 Ирсэн гомдлууд (${openComps} шийдээгүй)</div>
      ${
        appState.complaints.length
          ? appState.complaints
              .map((c) => {
                const rep = appState.relatedUsers[c.reporter_id] || {};
                const tg = appState.relatedUsers[c.target_id] || {};
                const repPhone = normP(rep.phone);
                const tgPhone = normP(tg.phone);
                return `<div class="card" style="padding:11px;border-left:4px solid ${c.status === 'open' ? '#ef4444' : '#10b981'};"><div style="display:flex;justify-content:space-between;gap:6px;"><b>${esc(c.reason)}</b><span class="status-badge ${c.status === 'resolved' ? 'st-accepted' : 'st-rejected'}">${c.status === 'resolved' ? '✅ Шийдсэн' : '🔴 Шинэ'}</span></div><div style="font-size:11.5px;color:#475569;margin:4px 0;">Гомдол гаргасан: <b>${esc(rep.full_name || '-')}</b> (${esc(rep.phone || '-')}) ${repPhone ? `<button class="link-btn" type="button" aria-label="Дугаар хуулах" onclick="copyText('${safeJsArg(repPhone)}')">📋</button>` : ''}<br>Эсрэг тал: <b>${esc(tg.full_name || '-')}</b> (${esc(tg.phone || '-')}) ${tgPhone ? `<button class="link-btn" type="button" aria-label="Дугаар хуулах" onclick="copyText('${safeJsArg(tgPhone)}')">📋</button>` : ''}</div><p style="font-size:12px;background:var(--s1);padding:7px;border-radius:8px;margin-bottom:6px;">${esc(c.details)}</p>${c.status === 'open' ? `<div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-green btn-sm" style="flex:1;" type="button" onclick="resolveComplaint('${safeJsArg(c.id)}')">✅ Шийдвэрлэх</button>${tg.id && !tg.is_admin ? `<button class="btn btn-outline btn-sm" style="color:#9a3412;border-color:#fdba74;" type="button" onclick="openSuspendFromComplaint('${safeJsArg(tg.id)}')">⏳ Эрх хаах</button>` : ''}</div>` : `<div style="font-size:11.5px;color:#15803d;">Тэмдэглэл: ${esc(c.admin_note)}</div>`}</div>`;
              })
              .join('')
          : `<div class="card empty-state" style="padding:12px;">Одоогоор гомдол ирээгүй байна.</div>`
      }
    `;
  } else if (adminTab === 'payouts') {
    tabContent = `
      <div class="admin-search-row">
        <input class="input" id="adminPayoutSearch" type="search" inputmode="search" placeholder="Гүйлгээний утга / утас / нэрээр шүүх..." value="${esc(adminPayoutQuery)}" oninput="filterAdminPayouts(this.value)" />
      </div>
      <div class="section-title" style="margin-bottom:8px;">💸 95% цалин олгох (${pendCount})</div>
      <div id="adminPayoutsList"></div>
    `;
  } else {
    tabContent = `
      <form onsubmit="saveBankSettings(event)" class="card"><div class="form-group"><label class="form-label">Таны банк</label><input class="input" id="admBank" value="${esc(s.bank_name)}" required /></div><div class="form-group"><label class="form-label">Таны данс</label><input class="input" id="admAcc" value="${esc(s.account_number)}" required /></div><div class="form-group"><label class="form-label">Эзэмшигч</label><input class="input" id="admHolder" value="${esc(s.account_holder)}" required /></div><div class="form-group"><label class="form-label">Жинхэнэ Хаан/QPay QR текст (Заавал биш)</label><input class="input" id="admStaticQr" value="${esc(s.static_qr_text || '')}" /></div><div class="form-group"><label class="form-label">QPay Edge URL (Гэрээний дараа)</label><input class="input" id="admQpayUrl" value="${esc(s.qpay_edge_url || '')}" /></div><button type="submit" class="btn btn-navy btn-sm btn-full">💾 Хадгалах</button></form>
    `;
  }

  const setupWarnHtml =
    !companyApprovalsReady || !moderationReady || !premiumReady
      ? `<div class="admin-setup-warn">ℹ️ Компани баталгаажуулалт, эрх хаах/устгах болон Premium хүсэлтийг хадгалахын тулд Supabase дээр нэг удаагийн SQL тохиргоо ажиллуулах шаардлагатай.</div>`
      : '';
  const pendingBannerHtml = pendCompanies
    ? `<div class="admin-pending-banner"><span>⏳ Шалгах компани: ${pendCompanies}</span><button class="btn btn-navy btn-sm" type="button" onclick="reviewPendingCompanies()">🏢 Шалгах</button></div>`
    : '';
  const pendingPremReqs = premiumRequests.filter((r) => r.status === 'pending');
  const pendingPremHtml = pendingPremReqs.length
    ? `<div style="margin-bottom:8px;">${pendingPremReqs
        .map((req) => {
          const reqUser = appState.relatedUsers[req.user_id] || {};
          return `<div class="admin-prem-req-card"><div style="display:flex;justify-content:space-between;gap:6px;"><b>👑 ${esc(reqUser.full_name || 'Хэрэглэгч')}</b><span class="premium-badge-soft">${Number(req.plan_days || 30)}х • ${fmt(req.amount_mnt)}</span></div><div style="font-size:11px;color:#78350f;margin:3px 0 6px;">Утас: ${esc(reqUser.phone || '-')} • Утга: ${esc(req.note || '-')}</div><div style="display:flex;gap:6px;"><button class="btn btn-green btn-sm" style="flex:1;" type="button" onclick="adminSetPremium('${safeJsArg(req.user_id)}',${Number(req.plan_days || 30)},'${safeJsArg(req.id)}')">✅ ${Number(req.plan_days || 30)}х идэвхжүүлэх</button><button class="btn btn-red btn-sm" type="button" aria-label="Татгалзах" onclick="adminRejectPremiumRequest('${safeJsArg(req.id)}')">❌</button></div></div>`;
        })
        .join('')}</div>`
    : '';

  body.innerHTML = `
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-label">Таны 5% цэвэр орлого</div><div class="stat-val" style="color:#15803d;">${fmt(fee5)}</div></div>
      <div class="stat-box"><div class="stat-label">Олгох цалин (95%)</div><div class="stat-val" style="color:#1d4ed8;">${fmt(pend)}</div></div>
      <div class="stat-box"><div class="stat-label">Бүртгэлтэй хэрэглэгч</div><div class="stat-val">${users.length}</div></div>
      <div class="stat-box"><div class="stat-label">Шийдээгүй гомдол</div><div class="stat-val" style="color:${openComps ? '#b91c1c' : '#15803d'};">${openComps}</div></div>
    </div>
    ${setupWarnHtml}
    ${pendingBannerHtml}
    ${pendingPremHtml}
    <div class="seg-tabs quad">
      <button class="seg-tab ${adminTab === 'users' ? 'active' : ''}" type="button" onclick="setAdminTab('users')">👥 Дугаар</button>
      <button class="seg-tab ${adminTab === 'complaints' ? 'active' : ''}" type="button" onclick="setAdminTab('complaints')">🚨 Гомдол${openComps ? ` (${openComps})` : ''}</button>
      <button class="seg-tab ${adminTab === 'payouts' ? 'active' : ''}" type="button" onclick="setAdminTab('payouts')">💸 Цалин</button>
      <button class="seg-tab ${adminTab === 'settings' ? 'active' : ''}" type="button" onclick="setAdminTab('settings')">🏦 Данс</button>
    </div>
    ${tabContent}
  `;
  if (adminTab === 'users') renderAdminUsersList();
  if (adminTab === 'payouts') renderAdminPayoutsList();
  openModal('adminModal');
}

async function setCompanyApprovalStatus(
  companyId: string,
  status: CompanyApprovalStatus,
  note = '',
) {
  if (!sb || !appState.session || !appState.profile?.is_admin) {
    return showToast('🔒 Зөвхөн админ зөвшөөрөл өөрчлөх эрхтэй.');
  }
  const {data, error} = await sb.rpc('admin_set_company_approval_rpc', {
    p_admin_id: appState.session.id,
    p_token: appState.session.token,
    p_company_id: companyId,
    p_status: status,
    p_note: note.trim(),
  });
  if (error) {
    return showToast(
      '⚠️ Supabase дээр баталгаажуулалтын SQL тохиргоо хараахан хийгдээгүй байна.',
    );
  }
  if (data?.error) {
    return showToast('❌ Эрх хүрэлцэхгүй эсвэл алдаа гарлаа.');
  }
  rejectingCompanyId = null;
  await loadServer();
  notifyLive('user_update');
  if (el('adminModal')?.classList.contains('open')) openAdminModal();
  if (el('profileModal')?.classList.contains('open')) {
    await openUserProfile(companyId);
  }
  showToast(
    status === 'approved'
      ? '✅ Компани баталгаажуулагдлаа — нийтэд харагдаж эхэллээ!'
      : status === 'rejected'
        ? '❌ Компанийн баталгаажуулалтаас татгалзлаа.'
        : '↩️ Компанийг «Хүлээгдэж буй» төлөвт орууллаа.',
  );
}

export async function approveCompany(uid: string) {
  await setCompanyApprovalStatus(uid, 'approved', '');
}

export async function resetCompanyApproval(uid: string) {
  await setCompanyApprovalStatus(uid, 'pending', '');
}

export function askRejectCompany(uid: string) {
  rejectingCompanyId = String(uid);
  renderAdminUsersList();
  window.setTimeout(() => {
    el<HTMLInputElement>('adminRejectNoteInput')?.focus();
  }, 50);
}

export function cancelRejectCompany() {
  rejectingCompanyId = null;
  renderAdminUsersList();
}

export async function confirmRejectCompany(uid: string) {
  const note = el<HTMLInputElement>('adminRejectNoteInput')?.value.trim() || '';
  await setCompanyApprovalStatus(uid, 'rejected', note);
}

export function reviewPendingCompanies() {
  adminTab = 'users';
  adminUserRole = 'company';
  adminUserQuery = '';
  openAdminModal();
}

export function askSuspendUser(uid: string) {
  deletingUserId = null;
  suspendingUserId = String(uid);
  selectedSuspendDays = 3;
  refreshModerationViews();
}

export function cancelSuspendUser() {
  suspendingUserId = null;
  refreshModerationViews();
}

export function setSuspendDays(days: number) {
  const clamped = Math.max(3, Math.min(10, Math.round(Number(days) || 3)));
  selectedSuspendDays = clamped;
  refreshModerationViews();
}

export async function confirmSuspendUser(uid: string) {
  if (!sb || !appState.session || !appState.profile?.is_admin) {
    return showToast('🔒 Зөвхөн админ эрх хаах боломжтой.');
  }
  const days = Math.max(3, Math.min(10, selectedSuspendDays));
  const profOpen =
    el('profileModal')?.classList.contains('open') &&
    activeProfileUserId === String(uid);
  const reason = (
    (profOpen
      ? el<HTMLInputElement>('profileSuspendReasonInput')?.value
      : undefined) ??
    el<HTMLInputElement>('adminSuspendReasonInput')?.value ??
    ''
  ).trim();
  const {data, error} = await sb.rpc('admin_suspend_user_rpc', {
    p_admin_id: appState.session.id,
    p_token: appState.session.token,
    p_target_id: uid,
    p_days: days,
    p_reason: reason,
  });
  if (error) {
    return showToast(
      '⚠️ Supabase дээр эрх хаах SQL тохиргоо хараахан хийгдээгүй байна.',
    );
  }
  if (data?.error) {
    return showToast(
      data.error === 'cannot_moderate_admin'
        ? '⚠️ Админ аккаунтыг хаах боломжгүй.'
        : '❌ Эрх хүрэлцэхгүй эсвэл алдаа гарлаа.',
    );
  }
  suspendingUserId = null;
  await loadServer();
  notifyLive('moderation_update', {
    targetId: uid,
    action: 'suspend',
    days,
  });
  if (el('adminModal')?.classList.contains('open')) openAdminModal();
  if (profOpen) await openUserProfile(uid);
  showToast(`⛔ Ажил хийх эрхийг ${days} хоногоор түр хаалаа.`);
}

export async function unsuspendUser(uid: string) {
  if (!sb || !appState.session || !appState.profile?.is_admin) {
    return showToast('🔒 Зөвхөн админ эрх нээх боломжтой.');
  }
  const profOpen =
    el('profileModal')?.classList.contains('open') &&
    activeProfileUserId === String(uid);
  const {data, error} = await sb.rpc('admin_unsuspend_user_rpc', {
    p_admin_id: appState.session.id,
    p_token: appState.session.token,
    p_target_id: uid,
  });
  if (error || data?.error) {
    return showToast('⚠️ Эрх нээх үед алдаа гарлаа.');
  }
  await loadServer();
  notifyLive('moderation_update', {
    targetId: uid,
    action: 'unsuspend',
  });
  if (el('adminModal')?.classList.contains('open')) openAdminModal();
  if (profOpen) await openUserProfile(uid);
  showToast('🔓 Ажил хийх эрхийг дахин нээлээ!');
}

export function askDeleteUser(uid: string) {
  suspendingUserId = null;
  deletingUserId = String(uid);
  refreshModerationViews();
}

export function cancelDeleteUser() {
  deletingUserId = null;
  refreshModerationViews();
}

export async function confirmDeleteUser(uid: string) {
  if (!sb || !appState.session || !appState.profile?.is_admin) {
    return showToast('🔒 Зөвхөн админ аккаунт устгах боломжтой.');
  }
  const {data, error} = await sb.rpc('admin_delete_user_rpc', {
    p_admin_id: appState.session.id,
    p_token: appState.session.token,
    p_target_id: uid,
  });
  if (error) {
    return showToast(
      '⚠️ Supabase дээр аккаунт устгах SQL тохиргоо хараахан хийгдээгүй байна.',
    );
  }
  if (data?.error) {
    return showToast(
      data.error === 'cannot_delete_admin'
        ? '⚠️ Админ аккаунтыг устгах боломжгүй.'
        : '❌ Устгах үед алдаа гарлаа.',
    );
  }
  deletingUserId = null;
  delete appState.relatedUsers[uid];
  appState.electricians = appState.electricians.filter((e) => e.id !== uid);
  await loadServer();
  notifyLive('account_deleted', {targetId: uid});
  if (activeProfileUserId === String(uid)) {
    activeProfileUserId = null;
    closeModal('profileModal');
  }
  if (el('adminModal')?.classList.contains('open')) openAdminModal();
  showToast('🗑️ Аккаунт бүрмөсөн устгагдлаа.');
}

export function openSuspendFromComplaint(uid: string) {
  adminTab = 'users';
  adminUserRole = 'all';
  adminUserQuery = '';
  deletingUserId = null;
  suspendingUserId = String(uid);
  selectedSuspendDays = 3;
  openAdminModal();
}

export async function saveBankSettings(e: Event) {
  e.preventDefault();
  if (!sb || !appState.session) return;
  await sb.rpc('admin_update_settings_rpc', {
    p_user_id: appState.session.id,
    p_token: appState.session.token,
    p_bank: el<HTMLInputElement>('admBank')?.value.trim() || '',
    p_acc: el<HTMLInputElement>('admAcc')?.value.trim() || '',
    p_holder: el<HTMLInputElement>('admHolder')?.value.trim() || '',
    p_qr: el<HTMLInputElement>('admStaticQr')?.value.trim() || '',
    p_qpay: el<HTMLInputElement>('admQpayUrl')?.value.trim() || '',
  });
  await loadServer();
  openAdminModal();
  showToast('✅ Хадгалагдлаа');
}

export function saveApiConfig(e: React.FormEvent) {
  e.preventDefault();
  const v = el<HTMLInputElement>('cfgGmap')?.value.trim() || '';
  localStorage.setItem('tz_gmap_key', v);
  closeModal('configModal');
  location.reload();
}

interface WorkActData {
  materialCost: number;
  materialNotes: string;
  laborCost: number;
  warrantyMonths: number;
  updatedAt: string;
}

function readWorkActsMap(): Record<string, WorkActData> {
  try {
    const raw = localStorage.getItem(WORK_ACTS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeWorkActsMap(map: Record<string, WorkActData>) {
  try {
    localStorage.setItem(WORK_ACTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function getWorkActForJob(j: any): WorkActData {
  const map = readWorkActsMap();
  const saved = map[String(j.id)];
  const basePrice = Math.max(
    0,
    Number(j.agreed_price_mnt || j.proposed_price_mnt || 0),
  );
  if (saved && typeof saved === 'object') {
    return {
      materialCost: Math.max(0, Number(saved.materialCost) || 0),
      materialNotes: String(saved.materialNotes || ''),
      laborCost: Math.max(0, Number(saved.laborCost ?? basePrice) || 0),
      warrantyMonths: Math.max(0, Number(saved.warrantyMonths) || 0),
      updatedAt: String(saved.updatedAt || ''),
    };
  }
  return {
    materialCost: 0,
    materialNotes: '',
    laborCost: basePrice,
    warrantyMonths: 6,
    updatedAt: '',
  };
}

function buildWorkActQrData(j: any, act: WorkActData): string {
  const ref = String(j.id || '').slice(0, 8).toUpperCase();
  const total = act.materialCost + act.laborCost;
  const warrantyLabel =
    act.warrantyMonths > 0 ? `${act.warrantyMonths}M` : 'NONE';
  return `TZ-ACT|REF:${ref}|MAT:${act.materialCost}|LAB:${act.laborCost}|TOT:${total}|WAR:${warrantyLabel}|DT:${new Date(j.created_at || Date.now()).toISOString().slice(0, 10)}`;
}

export function recalcWorkAct(jobId: string) {
  const j = appState.jobs.find((x) => String(x.id) === String(jobId));
  if (!j) return;
  const mat = Math.max(
    0,
    Number(el<HTMLInputElement>('waMaterialCost')?.value || 0),
  );
  const lab = Math.max(
    0,
    Number(el<HTMLInputElement>('waLaborCost')?.value || 0),
  );
  const war = Math.max(
    0,
    Number(el<HTMLSelectElement>('waWarrantyMonths')?.value || 0),
  );
  const matNotes = el<HTMLInputElement>('waMaterialNotes')?.value || '';
  const total = mat + lab;
  const fee5 = Math.round(total * 0.05);
  const net95 = total - fee5;
  const vat = Math.round(total / 11);

  const totEl = el('waTotalVal');
  const feeEl = el('waFeeVal');
  const netEl = el('waNetVal');
  const vatEl = el('waVatVal');
  const qrWrap = el('waQrWrap');
  if (totEl) totEl.textContent = fmt(total);
  if (feeEl) feeEl.textContent = fmt(fee5);
  if (netEl) netEl.textContent = fmt(net95);
  if (vatEl) vatEl.textContent = fmt(vat);
  if (qrWrap) {
    const qr = safeQrSrc(
      makeQr(
        buildWorkActQrData(j, {
          materialCost: mat,
          materialNotes: matNotes,
          laborCost: lab,
          warrantyMonths: war,
          updatedAt: new Date().toISOString(),
        }),
      ),
    );
    qrWrap.innerHTML = qr
      ? `<img src="${esc(qr)}" alt="Акт хураангуй QR" />`
      : '<div style="font-size:11px;color:var(--s6);">QR үүсгэж чадсангүй</div>';
  }
}

export function openWorkActModal(jobId: string) {
  const j = appState.jobs.find((x) => String(x.id) === String(jobId));
  if (!j) return;
  const body = el('workActModalBody');
  if (!body) return;
  const act = getWorkActForJob(j);
  const provUser = appState.relatedUsers[j.electrician_id] || {};
  const custUser = appState.relatedUsers[j.customer_id] || {};
  const ref = String(j.id || '').slice(0, 8).toUpperCase();
  const total = act.materialCost + act.laborCost;
  const fee5 = Math.round(total * 0.05);
  const net95 = total - fee5;
  const vat = Math.round(total / 11);
  const dateStr = new Date(j.created_at || Date.now()).toLocaleDateString('mn-MN');
  const qr = safeQrSrc(makeQr(buildWorkActQrData(j, act)));

  body.innerHTML = `
    <div class="work-act-print-sheet">
      <div class="work-act-head">
        <div>
          <div style="font-size:15px;font-weight:900;color:var(--navy);">⚡ Цахилгаан Залуус — Цахим ажлын акт</div>
          <div style="font-size:11.5px;color:var(--s6);">Захиалгын №: <b>${esc(ref)}</b> • Огноо: <b>${esc(dateStr)}</b></div>
        </div>
        <span class="status-badge st-accepted">🏁 Дууссан</span>
      </div>
      <div class="split-box" style="margin-top:8px;">
        <div class="split-row"><span>Ажлын төрөл:</span><b>${esc(j.category)}</b></div>
        <div class="split-row"><span>Захиалагч:</span><b>${esc(custUser.full_name || '-')}</b></div>
        <div class="split-row"><span>Гүйцэтгэгч:</span><b>${esc(provUser.full_name || '-')}</b></div>
      </div>
      <div class="form-group" style="margin-top:8px;">
        <label class="form-label" for="waMaterialNotes">Ашигласан материал (тайлбар)</label>
        <input class="input" id="waMaterialNotes" type="text" placeholder="Жишээ: 3x2.5 кабель 15м, автомат 16А..." value="${esc(act.materialNotes)}" oninput="recalcWorkAct('${safeJsArg(j.id)}')" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div class="form-group">
          <label class="form-label" for="waMaterialCost">Материалын үнэ (₮)</label>
          <input class="input" id="waMaterialCost" type="number" min="0" step="1000" value="${act.materialCost}" oninput="recalcWorkAct('${safeJsArg(j.id)}')" />
        </div>
        <div class="form-group">
          <label class="form-label" for="waLaborCost">Ажлын хөлс (₮)</label>
          <input class="input" id="waLaborCost" type="number" min="0" step="1000" value="${act.laborCost}" oninput="recalcWorkAct('${safeJsArg(j.id)}')" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="waWarrantyMonths">Баталгаат хугацаа</label>
        <select class="select" id="waWarrantyMonths" onchange="recalcWorkAct('${safeJsArg(j.id)}')">
          <option value="0" ${act.warrantyMonths === 0 ? 'selected' : ''}>Баталгаагүй</option>
          <option value="3" ${act.warrantyMonths === 3 ? 'selected' : ''}>3 сар</option>
          <option value="6" ${act.warrantyMonths === 6 ? 'selected' : ''}>6 сар</option>
          <option value="12" ${act.warrantyMonths === 12 ? 'selected' : ''}>12 сар</option>
          <option value="24" ${act.warrantyMonths === 24 ? 'selected' : ''}>24 сар</option>
        </select>
      </div>
      <div class="split-box">
        <div class="split-row"><span>Нийт дүн (материал + ажлын хөлс):</span><b id="waTotalVal">${fmt(total)}</b></div>
        <div class="split-row"><span>Платформын шимтгэл (5%):</span><span id="waFeeVal">${fmt(fee5)}</span></div>
        <div class="split-row"><span>Гүйцэтгэгчийн хөлс (95%):</span><b style="color:#15803d;" id="waNetVal">${fmt(net95)}</b></div>
        <div class="split-row"><span>НӨАТ-ын тооцоолсон дүн (10%):</span><span id="waVatVal">${fmt(vat)}</span></div>
      </div>
      <div class="work-act-qr-box">
        <div class="work-act-qr-frame" id="waQrWrap">
          ${qr ? `<img src="${esc(qr)}" alt="Акт хураангуй QR" />` : '<div style="font-size:11px;color:var(--s6);">QR үүсгэж чадсангүй</div>'}
        </div>
        <div class="work-act-qr-note">
          <b>И-Баримт QR хураангуй</b>
          <p>Энэ QR код нь цахим ажлын актын хураангуй мэдээлэл юм. Албан ёсны И-Баримт системтэй холбогдсоны дараа сугалааны дугаартай татварын баримт олгогдоно.</p>
        </div>
      </div>
    </div>
    <div class="work-act-actions" style="display:flex;gap:8px;margin-top:10px;">
      <button class="btn btn-green" style="flex:1;" type="button" onclick="saveWorkAct('${safeJsArg(j.id)}')">💾 Хадгалах</button>
      <button class="btn btn-navy" style="flex:1;" type="button" onclick="printWorkAct()">🖨️ Хэвлэх</button>
    </div>
  `;
  openModal('workActModal');
}

export function saveWorkAct(jobId: string) {
  const mat = Math.max(
    0,
    Number(el<HTMLInputElement>('waMaterialCost')?.value || 0),
  );
  const lab = Math.max(
    0,
    Number(el<HTMLInputElement>('waLaborCost')?.value || 0),
  );
  const war = Math.max(
    0,
    Number(el<HTMLSelectElement>('waWarrantyMonths')?.value || 0),
  );
  const matNotes = String(
    el<HTMLInputElement>('waMaterialNotes')?.value || '',
  ).trim();
  const map = readWorkActsMap();
  map[String(jobId)] = {
    materialCost: mat,
    materialNotes: matNotes,
    laborCost: lab,
    warrantyMonths: war,
    updatedAt: new Date().toISOString(),
  };
  writeWorkActsMap(map);
  recalcWorkAct(jobId);
  showToast('✅ Цахим ажлын акт хадгалагдлаа!');
}

export function printWorkAct() {
  window.print();
}

export async function initTsahilgaanApp() {
  if (initialized) return;
  initialized = true;

  // Bind functions referenced inside dynamically rendered HTML templates
  window.openUserProfile = openUserProfile;
  window.openRequestModal = openRequestModal;
  window.openCancelModal = openCancelModal;
  window.openChatModal = openChatModal;
  window.openPaymentModal = openPaymentModal;
  window.openReviewModal = openReviewModal;
  window.openComplaintModal = openComplaintModal;
  window.openAdminModal = openAdminModal;
  window.jobAction = jobAction;
  window.shareLink = shareLink;
  window.copyText = copyText;
  window.closeModal = closeModal;
  window.openFallbackBank = openFallbackBank;
  window.markPaid = markPaid;
  window.resolveComplaint = resolveComplaint;
  window.saveBankSettings = saveBankSettings;
  window.installPwaApp = installPwaApp;
  window.setAdminTab = setAdminTab;
  window.filterAdminUsers = filterAdminUsers;
  window.setAdminUserRole = setAdminUserRole;
  window.clearAdminUserSearch = clearAdminUserSearch;
  window.filterAdminPayouts = filterAdminPayouts;
  window.togglePayConfirm = togglePayConfirm;
  window.revealAndCall = revealAndCall;
  window.askDeleteJob = askDeleteJob;
  window.cancelDeleteJob = cancelDeleteJob;
  window.confirmDeleteJob = confirmDeleteJob;
  window.openLicenseModal = openLicenseModal;
  window.openJobPhotoModal = openJobPhotoModal;
  window.approveCompany = approveCompany;
  window.resetCompanyApproval = resetCompanyApproval;
  window.askRejectCompany = askRejectCompany;
  window.cancelRejectCompany = cancelRejectCompany;
  window.confirmRejectCompany = confirmRejectCompany;
  window.reviewPendingCompanies = reviewPendingCompanies;
  window.askSuspendUser = askSuspendUser;
  window.cancelSuspendUser = cancelSuspendUser;
  window.setSuspendDays = setSuspendDays;
  window.confirmSuspendUser = confirmSuspendUser;
  window.unsuspendUser = unsuspendUser;
  window.askDeleteUser = askDeleteUser;
  window.cancelDeleteUser = cancelDeleteUser;
  window.confirmDeleteUser = confirmDeleteUser;
  window.openSuspendFromComplaint = openSuspendFromComplaint;
  window.openPremiumModal = openPremiumModal;
  window.selectPremiumPlan = selectPremiumPlan;
  window.submitPremiumRequest = submitPremiumRequest;
  window.adminSetPremium = adminSetPremium;
  window.adminRejectPremiumRequest = adminRejectPremiumRequest;
  window.openWorkActModal = openWorkActModal;
  window.saveWorkAct = saveWorkAct;
  window.printWorkAct = printWorkAct;
  window.recalcWorkAct = recalcWorkAct;
  window.sendTestPushNotification = sendTestPushNotification;
  window.switchTab = switchTab;
  syncNotifButton();
  randomizeFormPlaceholders(regRole);

  // Signature lightning bolt tap effect
  document.addEventListener('pointerdown', (e) => {
    const x = e.clientX;
    const y = e.clientY;
    const r = document.createElement('div');
    const b = document.createElement('div');
    r.className = 'fx-ring';
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    b.className = 'fx-bolt';
    b.style.left = x + 'px';
    b.style.top = y + 'px';
    b.innerHTML = `<svg width="44" height="44" viewBox="0 0 48 48" style="transform:scaleX(${Math.random() > 0.5 ? 1 : -1})"><path d="M27 3 L12 25 H23 L19 45 L36 21 H25 Z" fill="#ffd600" stroke="#fffbe6" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12 L15 16 M39 14 L33 18 M10 34 L16 30 M38 35 L32 30" stroke="#ffd600" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    document.body.append(r, b);
    setTimeout(() => {
      r.remove();
      b.remove();
    }, 430);
  });

  if (window.supabase?.createClient) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }

  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) appState.session = JSON.parse(raw);
  } catch {
    // ignore storage errors
  }

  const gmapCfg = el<HTMLInputElement>('cfgGmap');
  if (gmapCfg) gmapCfg.value = localStorage.getItem('tz_gmap_key') || '';

  await loadServer();

  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (
      tabParam === 'map' ||
      tabParam === 'jobs' ||
      tabParam === 'profile' ||
      tabParam === 'tools'
    ) {
      switchTab(tabParam);
    }
    const eid = params.get('elec');
    if (
      eid &&
      (appState.electricians.find((x) => x.id === eid) ||
        appState.relatedUsers[eid])
    ) {
      openUserProfile(eid);
    }
  } catch {
    // ignore query param error
  }

  setupLiveSync();
  startLiveGPS(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      startLiveGPS(true);
      loadServer();
    }
  });
  window.addEventListener('online', () => {
    showToast('📶 Дата орлоо');
    if (liveGpsLocked) {
      handleLiveCoords(
        appState.userLocation.lat,
        appState.userLocation.lng,
        appState.userLocation.label,
        true,
      );
    }
    startLiveGPS(true);
    loadServer();
  });
  if (navigator.permissions?.query) {
    navigator.permissions
      .query({name: 'geolocation' as PermissionName})
      .then((p) => {
        p.onchange = () => startLiveGPS(true);
      })
      .catch(() => {});
  }
  setInterval(() => {
    if (document.visibilityState === 'visible') loadServer();
  }, 8000);
}
