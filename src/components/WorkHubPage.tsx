import React, {useEffect, useMemo, useState} from 'react';
import {
  openAdminModal,
  openPremiumModal,
  showToast,
  switchTab,
} from '../appController';

export interface HubUser {
  id: string;
  full_name: string;
  phone: string;
  role: string;
  district: string;
  is_admin?: boolean;
}

interface JobPostApplicant {
  userId: string;
  name: string;
  phone: string;
  role: string;
}

interface JobPostItem {
  id: string;
  userId: string;
  author: string;
  authorPhone: string;
  title: string;
  location: string;
  budget: number;
  details: string;
  applicants: JobPostApplicant[];
  createdAt: string;
}

interface TeamMember {
  userId: string;
  name: string;
  phone: string;
}

interface TeamItem {
  id: string;
  name: string;
  leaderId: string;
  leaderName: string;
  target: number;
  note: string;
  members: TeamMember[];
  createdAt: string;
}

interface FinanceEntry {
  id: string;
  userId: string;
  type: 'income' | 'expense';
  amount: number;
  note: string;
  date: string;
}

interface CartItem {
  userId: string;
  itemId: string;
  qty: number;
}

interface HubStorage {
  jobPosts: JobPostItem[];
  teams: TeamItem[];
  finance: FinanceEntry[];
  cart: CartItem[];
}

type ToolTab = 'posts' | 'teams' | 'calculator' | 'finance' | 'shop';

const HUB_STORAGE_KEY = 'tz_workhub_v1';

const EMPTY_HUB: HubStorage = {
  jobPosts: [],
  teams: [],
  finance: [],
  cart: [],
};

const SHOP_ITEMS = [
  {id: 'wire25', name: '3×2.5 мм² кабель', price: 3200, unit: 'метр'},
  {id: 'wire15', name: '3×1.5 мм² кабель', price: 2200, unit: 'метр'},
  {id: 'socket', name: 'Газардуулгатай розетка', price: 8500, unit: 'ширхэг'},
  {id: 'breaker', name: 'Автомат таслуур C16', price: 18000, unit: 'ширхэг'},
  {id: 'conduit', name: 'Хар хоолой Ø20', price: 900, unit: 'метр'},
];

const fmtMnt = (n: number) => `${Number(n || 0).toLocaleString('mn-MN')} ₮`;
const isProvRole = (r?: string) =>
  r === 'electrician' || r === 'brigade' || r === 'company';
const digitsOnly = (s?: string) => String(s || '').replace(/\D/g, '');

function loadHub(): HubStorage {
  try {
    const raw = localStorage.getItem(HUB_STORAGE_KEY);
    if (!raw) return {...EMPTY_HUB};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {...EMPTY_HUB};
    return {
      jobPosts: Array.isArray(parsed.jobPosts) ? parsed.jobPosts : [],
      teams: Array.isArray(parsed.teams) ? parsed.teams : [],
      finance: Array.isArray(parsed.finance) ? parsed.finance : [],
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
    };
  } catch {
    return {...EMPTY_HUB};
  }
}

function saveHub(data: HubStorage) {
  try {
    localStorage.setItem(HUB_STORAGE_KEY, JSON.stringify(data));
  } catch {
    showToast('⚠️ Хадгалах боломжгүй байна. Төхөөрөмжийн сул зайг шалгана уу.');
  }
}

export function WorkHubPage() {
  const [user, setUser] = useState<HubUser | null>(() => {
    return (window as unknown as {__tzActiveProfile?: HubUser | null})
      .__tzActiveProfile || null;
  });
  const [premiumIds, setPremiumIds] = useState<string[]>(() => {
    const arr = (window as unknown as {__tzPremiumIds?: string[]})
      .__tzPremiumIds;
    return Array.isArray(arr) ? arr : [];
  });
  const [hub, setHub] = useState<HubStorage>(() => loadHub());
  const [activeTool, setActiveTool] = useState<ToolTab>('posts');

  // Job post form state
  const [showPostForm, setShowPostForm] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postLocation, setPostLocation] = useState('');
  const [postBudget, setPostBudget] = useState('500000');
  const [postDetails, setPostDetails] = useState('');

  // Team form state
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamTarget, setTeamTarget] = useState('5');
  const [teamNote, setTeamNote] = useState('');

  // Calculator state
  const [calcCable, setCalcCable] = useState('100');
  const [calcCablePrice, setCalcCablePrice] = useState('2500');
  const [calcMaterials, setCalcMaterials] = useState('100000');
  const [calcLabor, setCalcLabor] = useState('200000');

  // Finance form state
  const [showFinForm, setShowFinForm] = useState(false);
  const [finType, setFinType] = useState<'income' | 'expense'>('income');
  const [finAmount, setFinAmount] = useState('50000');
  const [finNote, setFinNote] = useState('');

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<HubUser | null>).detail ?? null;
      setUser(detail);
    };
    const premHandler = (ev: Event) => {
      const detail = (ev as CustomEvent<string[]>).detail;
      setPremiumIds(Array.isArray(detail) ? detail : []);
    };
    window.addEventListener('tz-profile-updated', handler);
    window.addEventListener('tz-premium-updated', premHandler);
    return () => {
      window.removeEventListener('tz-profile-updated', handler);
      window.removeEventListener('tz-premium-updated', premHandler);
    };
  }, []);

  const premiumSet = useMemo(() => new Set(premiumIds), [premiumIds]);
  const sortedJobPosts = useMemo(() => {
    return [...hub.jobPosts].sort((a, b) => {
      const pa = premiumSet.has(a.userId) ? 1 : 0;
      const pb = premiumSet.has(b.userId) ? 1 : 0;
      if (pb !== pa) return pb - pa;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [hub.jobPosts, premiumSet]);
  const isMePremium = Boolean(user && premiumSet.has(user.id));

  const updateHub = (next: HubStorage) => {
    setHub(next);
    saveHub(next);
  };

  const requireLogin = (): HubUser | null => {
    if (!user) {
      showToast('⚠️ Эхлээд бүртгүүлж нэвтэрнэ үү.');
      switchTab('profile');
      return null;
    }
    return user;
  };

  // --- Job Posts ---
  const handleAddPost = (e: React.FormEvent) => {
    e.preventDefault();
    const u = requireLogin();
    if (!u) return;
    const title = postTitle.trim();
    const location = (postLocation.trim() || u.district || 'Тодорхойгүй').slice(
      0,
      160,
    );
    const budget = Math.max(0, Number(postBudget) || 0);
    if (title.length < 2) {
      showToast('⚠️ Ажлын нэр / төрлөө оруулна уу.');
      return;
    }
    const newPost: JobPostItem = {
      id: `post_${Date.now()}`,
      userId: u.id,
      author: u.full_name,
      authorPhone: u.phone,
      title: title.slice(0, 100),
      location,
      budget,
      details: postDetails.trim().slice(0, 1000),
      applicants: [],
      createdAt: new Date().toISOString(),
    };
    updateHub({...hub, jobPosts: [newPost, ...hub.jobPosts]});
    setPostTitle('');
    setPostLocation('');
    setPostBudget('500000');
    setPostDetails('');
    setShowPostForm(false);
    showToast('📢 Ажлын зар нийтлэгдлээ.');
  };

  const handleToggleApplyPost = (postId: string) => {
    const u = requireLogin();
    if (!u) return;
    if (!isProvRole(u.role)) {
      showToast('⚠️ Зөвхөн цахилгаанчин эсвэл бригад хүсэлт илгээнэ.');
      return;
    }
    const nextPosts = hub.jobPosts.map((p) => {
      if (p.id !== postId || p.userId === u.id) return p;
      const already = p.applicants.some((a) => a.userId === u.id);
      return {
        ...p,
        applicants: already
          ? p.applicants.filter((a) => a.userId !== u.id)
          : [
              ...p.applicants,
              {
                userId: u.id,
                name: u.full_name,
                phone: u.phone,
                role: u.role,
              },
            ],
      };
    });
    updateHub({...hub, jobPosts: nextPosts});
    showToast('✅ Хүсэлт шинэчлэгдлээ.');
  };

  const handleDeletePost = (postId: string) => {
    const u = requireLogin();
    if (!u) return;
    const post = hub.jobPosts.find((p) => p.id === postId);
    if (!post || (post.userId !== u.id && !u.is_admin)) return;
    updateHub({...hub, jobPosts: hub.jobPosts.filter((p) => p.id !== postId)});
    showToast('🗑️ Зар устгагдлаа.');
  };

  // --- Teams ---
  const handleAddTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const u = requireLogin();
    if (!u) return;
    if (!isProvRole(u.role)) {
      showToast('⚠️ Багийг цахилгаанчин эсвэл бригад үүсгэнэ.');
      return;
    }
    const name = teamName.trim();
    if (name.length < 2) {
      showToast('⚠️ Багийн нэр оруулна уу.');
      return;
    }
    const target = Math.max(2, Math.min(10, Number(teamTarget) || 5));
    const newTeam: TeamItem = {
      id: `team_${Date.now()}`,
      name: name.slice(0, 80),
      leaderId: u.id,
      leaderName: u.full_name,
      target,
      note: teamNote.trim().slice(0, 240),
      members: [{userId: u.id, name: u.full_name, phone: u.phone}],
      createdAt: new Date().toISOString(),
    };
    updateHub({...hub, teams: [newTeam, ...hub.teams]});
    setTeamName('');
    setTeamTarget('5');
    setTeamNote('');
    setShowTeamForm(false);
    showToast('👷 Баг амжилттай үүслээ.');
  };

  const handleToggleTeamMembership = (teamId: string) => {
    const u = requireLogin();
    if (!u) return;
    if (!isProvRole(u.role)) {
      showToast('⚠️ Зөвхөн цахилгаанчин/бригад багт элсэх боломжтой.');
      return;
    }
    const nextTeams = hub.teams.map((t) => {
      if (t.id !== teamId) return t;
      const isMember = t.members.some((m) => m.userId === u.id);
      if (isMember) {
        if (t.leaderId === u.id) {
          showToast('Багийн ахлагч багийг орхихгүй (устгаж болно).');
          return t;
        }
        return {...t, members: t.members.filter((m) => m.userId !== u.id)};
      }
      if (t.members.length >= t.target) {
        showToast('Багийн гишүүний тоо дүүрсэн байна.');
        return t;
      }
      return {
        ...t,
        members: [...t.members, {userId: u.id, name: u.full_name, phone: u.phone}],
      };
    });
    updateHub({...hub, teams: nextTeams});
  };

  const handleDeleteTeam = (teamId: string) => {
    const u = requireLogin();
    if (!u) return;
    const team = hub.teams.find((t) => t.id === teamId);
    if (!team || (team.leaderId !== u.id && !u.is_admin)) return;
    updateHub({...hub, teams: hub.teams.filter((t) => t.id !== teamId)});
    showToast('🗑️ Баг устгагдлаа.');
  };

  // --- Calculator ---
  const calc = useMemo(() => {
    const cableLen = Math.max(0, Number(calcCable) || 0);
    const cableUnit = Math.max(0, Number(calcCablePrice) || 0);
    const materials = Math.max(0, Number(calcMaterials) || 0);
    const labor = Math.max(0, Number(calcLabor) || 0);
    const cableTotal = cableLen * cableUnit;
    const grandTotal = cableTotal + materials + labor;
    const platformFee = Math.round(labor * 0.05);
    const netLabor = labor - platformFee;
    return {cableTotal, materials, labor, grandTotal, platformFee, netLabor};
  }, [calcCable, calcCablePrice, calcMaterials, calcLabor]);

  // --- Finance ---
  const myFinance = useMemo(
    () => (user ? hub.finance.filter((f) => f.userId === user.id) : []),
    [hub.finance, user],
  );
  const finSummary = useMemo(() => {
    const income = myFinance
      .filter((x) => x.type === 'income')
      .reduce((a, x) => a + x.amount, 0);
    const expense = myFinance
      .filter((x) => x.type === 'expense')
      .reduce((a, x) => a + x.amount, 0);
    return {income, expense, balance: income - expense};
  }, [myFinance]);

  const handleAddFinance = (e: React.FormEvent) => {
    e.preventDefault();
    const u = requireLogin();
    if (!u) return;
    const amount = Number(finAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('⚠️ Зөв мөнгөн дүн оруулна уу.');
      return;
    }
    const entry: FinanceEntry = {
      id: `fin_${Date.now()}`,
      userId: u.id,
      type: finType,
      amount,
      note: finNote.trim().slice(0, 160) || 'Тайлбаргүй',
      date: new Date().toISOString(),
    };
    updateHub({...hub, finance: [entry, ...hub.finance]});
    setFinAmount('50000');
    setFinNote('');
    setShowFinForm(false);
    showToast('💰 Бүртгэл хадгалагдлаа.');
  };

  const handleDeleteFinance = (id: string) => {
    updateHub({...hub, finance: hub.finance.filter((f) => f.id !== id)});
  };

  // --- Shop ---
  const myCart = useMemo(
    () => (user ? hub.cart.filter((c) => c.userId === user.id) : []),
    [hub.cart, user],
  );
  const cartQtyTotal = useMemo(
    () => myCart.reduce((a, c) => a + c.qty, 0),
    [myCart],
  );
  const cartPriceTotal = useMemo(
    () =>
      myCart.reduce((sum, c) => {
        const item = SHOP_ITEMS.find((i) => i.id === c.itemId);
        return sum + (item ? item.price * c.qty : 0);
      }, 0),
    [myCart],
  );

  const changeCartQty = (itemId: string, delta: number) => {
    const u = requireLogin();
    if (!u) return;
    const existing = hub.cart.find(
      (c) => c.userId === u.id && c.itemId === itemId,
    );
    let nextCart: CartItem[];
    if (!existing) {
      if (delta <= 0) return;
      nextCart = [...hub.cart, {userId: u.id, itemId, qty: delta}];
    } else {
      const nextQty = existing.qty + delta;
      nextCart =
        nextQty <= 0
          ? hub.cart.filter((c) => !(c.userId === u.id && c.itemId === itemId))
          : hub.cart.map((c) =>
              c.userId === u.id && c.itemId === itemId
                ? {...c, qty: nextQty}
                : c,
            );
    }
    updateHub({...hub, cart: nextCart});
  };

  const clearMyCart = () => {
    if (!user) return;
    updateHub({...hub, cart: hub.cart.filter((c) => c.userId !== user.id)});
    showToast('🧹 Сагс цэвэрлэгдлээ.');
  };

  return (
    <main id="page-tools" className="page">
      <div className="hero-card">
        <span className="hero-badge">🧰 АЖЛЫН ТУСЛАХ</span>
        <h2>Ажил, баг, тооцоо нэг дор</h2>
        <p>
          Ажлын зар, баг бүрдүүлэх, төсөв бодох, өдөр тутмын орлого зарлага болон
          материалын жишиг үнэ.
        </p>
      </div>

      <div className="tool-grid">
        <button
          type="button"
          className={`tool-tile ${activeTool === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTool('posts')}
        >
          <strong>📢 Ажлын зар</strong>
          <span>Зар нийтлэх, хүсэлт илгээх</span>
        </button>
        <button
          type="button"
          className={`tool-tile ${activeTool === 'teams' ? 'active' : ''}`}
          onClick={() => setActiveTool('teams')}
        >
          <strong>👷 Баг бүрдүүлэх</strong>
          <span>Баг үүсгэх, гишүүн элсэх</span>
        </button>
        <button
          type="button"
          className={`tool-tile ${activeTool === 'calculator' ? 'active' : ''}`}
          onClick={() => setActiveTool('calculator')}
        >
          <strong>🧮 Тооцоолуур</strong>
          <span>Кабель, материал, хөлс</span>
        </button>
        <button
          type="button"
          className={`tool-tile ${activeTool === 'finance' ? 'active' : ''}`}
          onClick={() => setActiveTool('finance')}
        >
          <strong>💰 Орлого, зарлага</strong>
          <span>Хувийн мөнгөн бүртгэл</span>
        </button>
        <button
          type="button"
          className={`tool-tile ${activeTool === 'shop' ? 'active' : ''}`}
          onClick={() => setActiveTool('shop')}
        >
          <strong>🛒 Дэлгүүр</strong>
          <span>Барааны жагсаалт, сагс</span>
        </button>
        {user?.is_admin && (
          <button
            type="button"
            className="tool-tile"
            onClick={() => openAdminModal()}
          >
            <strong>👑 Админ самбар</strong>
            <span>Дугаар шүүх, гомдол, цалин</span>
          </button>
        )}
      </div>

      {/* PANEL 1: JOB POSTS */}
      {activeTool === 'posts' && (
        <section>
          <div className="section-header">
            <div className="section-title">📢 Ажлын зарын булан</div>
            <button
              type="button"
              className="btn btn-yellow btn-sm"
              onClick={() => {
                if (!requireLogin()) return;
                setShowPostForm((v) => !v);
              }}
            >
              {showPostForm ? '✕ Хаах' : '+ Зар нэмэх'}
            </button>
          </div>
          {showPostForm && (
            <form className="card" onSubmit={handleAddPost}>
              <div className="form-group">
                <label className="form-label">Ажлын нэр / төрөл *</label>
                <input
                  className="input"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="Жнь: 3 өрөө байрны бүрэн монтаж"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Байршил</label>
                <input
                  className="input"
                  value={postLocation}
                  onChange={(e) => setPostLocation(e.target.value)}
                  placeholder={user?.district || 'Дүүрэг, хороо'}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Төсөв (₮)</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step={10000}
                  value={postBudget}
                  onChange={(e) => setPostBudget(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Дэлгэрэнгүй тайлбар</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={postDetails}
                  onChange={(e) => setPostDetails(e.target.value)}
                  placeholder="Хийгдэх ажил, хугацаа..."
                />
              </div>
              <button type="submit" className="btn btn-yellow btn-full btn-sm">
                📢 Зар нийтлэх
              </button>
            </form>
          )}
          {!isMePremium && (
            <div className="premium-offer-card">
              <div className="premium-offer-top">
                <div>
                  <div className="premium-offer-title">
                    👑 Premium зар — 9,900 ₮ (30 хоног)
                  </div>
                  <div className="premium-offer-sub">
                    9,900 ₮-өөр авснаар таны зар алтан хүрээтэй хамгийн дээр
                    байрлаж, идэвхтэй харагдац онцгой ялгарна.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-yellow btn-sm"
                  onClick={openPremiumModal}
                >
                  Авах
                </button>
              </div>
            </div>
          )}
          <div className="locked-note">
            Энэ хэсгийн зар одоогоор энэ төхөөрөмж дээр хадгалагдана. Шууд
            дуудлага өгөх бол «Нүүр» эсвэл «Зураг» хэсгийг ашиглана уу.
          </div>
          {sortedJobPosts.length === 0 ? (
            <div className="card empty-state">
              Одоогоор ажлын зар алга. «+ Зар нэмэх» товчоор эхний зараа
              оруулна уу.
            </div>
          ) : (
            sortedJobPosts.map((p) => {
              const isMine = user && p.userId === user.id;
              const isPostPrem = premiumSet.has(p.userId);
              const canDelete = Boolean(isMine || user?.is_admin);
              const applied =
                user && p.applicants.some((a) => a.userId === user.id);
              return (
                <div
                  key={p.id}
                  className={`card ${isPostPrem ? 'is-premium' : ''}`}
                >
                  {isPostPrem && (
                    <div style={{marginBottom: '4px'}}>
                      <span className="premium-badge" style={{marginTop: 0}}>
                        👑 PREMIUM ЗАР
                      </span>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '8px',
                      alignItems: 'flex-start',
                    }}
                  >
                    <strong style={{color: 'var(--navy)'}}>{p.title}</strong>
                    <span className="dist-badge">{fmtMnt(p.budget)}</span>
                  </div>
                  <div className="rating-row">
                    <span>📍 {p.location}</span>
                    <span>
                      • {isPostPrem ? '✨' : '👤'} {p.author}
                    </span>
                  </div>
                  {p.details && (
                    <p
                      style={{
                        fontSize: '12.5px',
                        background: 'var(--s1)',
                        padding: '8px 10px',
                        borderRadius: '9px',
                        margin: '6px 0',
                      }}
                    >
                      {p.details}
                    </p>
                  )}
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--s6)',
                      marginBottom: '8px',
                    }}
                  >
                    Хүсэлт: <b>{p.applicants.length}</b>
                  </div>
                  {(isMine || user?.is_admin) && p.applicants.length > 0 && (
                    <div className="split-box" style={{marginBottom: '8px'}}>
                      {p.applicants.map((a) => (
                        <div key={a.userId} className="split-row">
                          <span>
                            {a.role === 'company'
                              ? '🏢'
                              : a.role === 'brigade'
                                ? '🏗️'
                                : '⚡'}{' '}
                            {a.name}
                          </span>
                          <a
                            href={`tel:${digitsOnly(a.phone)}`}
                            style={{color: '#15803d', fontWeight: 800}}
                          >
                            📞 {a.phone}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                    {user && isProvRole(user.role) && !isMine && (
                      <button
                        type="button"
                        className={`btn btn-sm ${applied ? 'btn-outline' : 'btn-yellow'}`}
                        onClick={() => handleToggleApplyPost(p.id)}
                      >
                        {applied ? '↩️ Хүсэлт цуцлах' : '✅ Хүсэлт илгээх'}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        onClick={() => handleDeletePost(p.id)}
                      >
                        🗑️ Устгах
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* PANEL 2: TEAMS */}
      {activeTool === 'teams' && (
        <section>
          <div className="section-header">
            <div className="section-title">👷 Баг бүрдүүлэх</div>
            <button
              type="button"
              className="btn btn-yellow btn-sm"
              onClick={() => {
                const u = requireLogin();
                if (!u) return;
                if (!isProvRole(u.role)) {
                  showToast('⚠️ Багийг цахилгаанчин эсвэл бригад үүсгэнэ.');
                  return;
                }
                setShowTeamForm((v) => !v);
              }}
            >
              {showTeamForm ? '✕ Хаах' : '+ Баг үүсгэх'}
            </button>
          </div>
          {showTeamForm && (
            <form className="card" onSubmit={handleAddTeam}>
              <div className="form-group">
                <label className="form-label">Багийн нэр *</label>
                <input
                  className="input"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Жнь: Хурд монтаж баг"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Гишүүний зорилтот тоо (2–10)</label>
                <input
                  className="input"
                  type="number"
                  min={2}
                  max={10}
                  value={teamTarget}
                  onChange={(e) => setTeamTarget(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Тайлбар / чиглэл</label>
                <input
                  className="input"
                  value={teamNote}
                  onChange={(e) => setTeamNote(e.target.value)}
                  placeholder="Үйлдвэрийн монтаж, өндөр хүчдэл..."
                />
              </div>
              <button type="submit" className="btn btn-yellow btn-full btn-sm">
                👷 Баг үүсгэх
              </button>
            </form>
          )}
          <div className="locked-note">
            Энэ хэсэг одоогоор төхөөрөмж дээр хадгалагдана. Нийтийн бригад
            бүртгэл үүсгэхийг хүсвэл «Профайл» хэсгээс Бригад сонгон бүртгүүлээрэй.
          </div>
          {hub.teams.length === 0 ? (
            <div className="card empty-state">Баг хараахан үүсээгүй байна.</div>
          ) : (
            hub.teams.map((t) => {
              const isMember =
                user && t.members.some((m) => m.userId === user.id);
              const isLeader = user && t.leaderId === user.id;
              const canDelete = Boolean(isLeader || user?.is_admin);
              return (
                <div key={t.id} className="card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <strong>👷 {t.name}</strong>
                    <span className="dist-badge">
                      {t.members.length}/{t.target} гишүүн
                    </span>
                  </div>
                  <div className="form-help" style={{marginTop: '4px'}}>
                    Ахлагч: {t.leaderName}
                    {t.note ? ` • ${t.note}` : ''}
                  </div>
                  <div className="tags" style={{marginBottom: '8px'}}>
                    {t.members.map((m) => (
                      <span key={m.userId} className="tag">
                        {m.name}
                      </span>
                    ))}
                  </div>
                  <div style={{display: 'flex', gap: '6px', flexWrap: 'wrap'}}>
                    {user && isProvRole(user.role) && !isLeader && (
                      <button
                        type="button"
                        className={`btn btn-sm ${isMember ? 'btn-outline' : 'btn-yellow'}`}
                        disabled={!isMember && t.members.length >= t.target}
                        onClick={() => handleToggleTeamMembership(t.id)}
                      >
                        {isMember
                          ? '↩️ Гарах'
                          : t.members.length >= t.target
                            ? 'Дүүрсэн'
                            : '✅ Багт элсэх'}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-red btn-sm"
                        onClick={() => handleDeleteTeam(t.id)}
                      >
                        🗑️ Устгах
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* PANEL 3: CALCULATOR */}
      {activeTool === 'calculator' && (
        <section>
          <div className="section-header">
            <div className="section-title">🧮 Цахилгааны төсөв тооцоолуур</div>
          </div>
          <div className="card">
            <div className="form-group">
              <label className="form-label">Кабелийн урт (метр)</label>
              <input
                className="input"
                type="number"
                min={0}
                value={calcCable}
                onChange={(e) => setCalcCable(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Кабелийн 1 метрийн үнэ (₮)</label>
              <input
                className="input"
                type="number"
                min={0}
                step={100}
                value={calcCablePrice}
                onChange={(e) => setCalcCablePrice(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Бусад материал (₮)</label>
              <input
                className="input"
                type="number"
                min={0}
                step={5000}
                value={calcMaterials}
                onChange={(e) => setCalcMaterials(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Ажлын хөлс (₮)</label>
              <input
                className="input"
                type="number"
                min={0}
                step={5000}
                value={calcLabor}
                onChange={(e) => setCalcLabor(e.target.value)}
              />
            </div>
            <div className="metric">
              <span style={{fontSize: '11px', color: 'var(--s6)'}}>
                Нийт урьдчилсан төсөв
              </span>
              <strong>{fmtMnt(calc.grandTotal)}</strong>
              <span
                style={{fontSize: '11px', color: 'var(--s6)', display: 'block'}}
              >
                Кабель: {fmtMnt(calc.cableTotal)} • Бусад:{' '}
                {fmtMnt(calc.materials)} • Хөлс: {fmtMnt(calc.labor)}
              </span>
              <span
                style={{
                  fontSize: '11px',
                  color: '#15803d',
                  display: 'block',
                  marginTop: '4px',
                  fontWeight: 700,
                }}
              >
                Ажлын хөлснөөс 5% шимтгэл: {fmtMnt(calc.platformFee)} • Цэвэр
                (95%): {fmtMnt(calc.netLabor)}
              </span>
            </div>
            <p className="form-help">
              Тооцоолол нь жишиг дүн. Бодит үнэ, кабелийн огтлол, ажлын
              нөхцөлийг газар дээр нь шалгана.
            </p>
          </div>
        </section>
      )}

      {/* PANEL 4: FINANCE */}
      {activeTool === 'finance' && (
        <section>
          <div className="section-header">
            <div className="section-title">💰 Орлого, зарлагын бүртгэл</div>
            <button
              type="button"
              className="btn btn-yellow btn-sm"
              onClick={() => {
                if (!requireLogin()) return;
                setShowFinForm((v) => !v);
              }}
            >
              {showFinForm ? '✕ Хаах' : '+ Бүртгэх'}
            </button>
          </div>
          {showFinForm && (
            <form className="card" onSubmit={handleAddFinance}>
              <div className="seg-tabs" style={{marginBottom: '10px'}}>
                <button
                  type="button"
                  className={`seg-tab ${finType === 'income' ? 'active' : ''}`}
                  onClick={() => setFinType('income')}
                >
                  🟢 Орлого
                </button>
                <button
                  type="button"
                  className={`seg-tab ${finType === 'expense' ? 'active' : ''}`}
                  onClick={() => setFinType('expense')}
                >
                  🔴 Зарлага
                </button>
              </div>
              <div className="form-group">
                <label className="form-label">Мөнгөн дүн (₮) *</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  step={1000}
                  value={finAmount}
                  onChange={(e) => setFinAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Тайлбар</label>
                <input
                  className="input"
                  value={finNote}
                  onChange={(e) => setFinNote(e.target.value)}
                  placeholder="Жнь: БЗД монтаж / кабель авсан"
                />
              </div>
              <button type="submit" className="btn btn-yellow btn-full btn-sm">
                💾 Хадгалах
              </button>
            </form>
          )}
          <div className="card">
            <div className="tool-grid">
              <div className="metric">
                <span style={{fontSize: '11px', color: 'var(--s6)'}}>
                  Нийт орлого
                </span>
                <strong style={{color: '#15803d'}}>
                  {fmtMnt(finSummary.income)}
                </strong>
              </div>
              <div className="metric">
                <span style={{fontSize: '11px', color: 'var(--s6)'}}>
                  Нийт зарлага
                </span>
                <strong style={{color: '#b91c1c'}}>
                  {fmtMnt(finSummary.expense)}
                </strong>
              </div>
            </div>
            <div className="metric" style={{marginTop: '8px'}}>
              <span style={{fontSize: '11px', color: 'var(--s6)'}}>
                Үлдэгдэл
              </span>
              <strong>{fmtMnt(finSummary.balance)}</strong>
            </div>
          </div>
          {!user ? (
            <div className="card empty-state">
              Хувийн орлого, зарлага хөтлөхийн тулд эхлээд нэвтэрнэ үү.
            </div>
          ) : myFinance.length === 0 ? (
            <div className="card empty-state">Санхүүгийн бүртгэл алга.</div>
          ) : (
            myFinance.map((x) => (
              <div
                key={x.id}
                className="card"
                style={{
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div>
                  <strong
                    style={{
                      color: x.type === 'income' ? '#15803d' : '#b91c1c',
                      fontSize: '13.5px',
                    }}
                  >
                    {x.type === 'income' ? '🟢 Орлого' : '🔴 Зарлага'} •{' '}
                    {fmtMnt(x.amount)}
                  </strong>
                  <div className="form-help">
                    {x.note} • {new Date(x.date).toLocaleDateString('mn-MN')}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-red btn-sm"
                  onClick={() => handleDeleteFinance(x.id)}
                  title="Устгах"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {/* PANEL 5: SHOP */}
      {activeTool === 'shop' && (
        <section>
          <div className="section-header">
            <div className="section-title">🛒 Цахилгааны барааны булан</div>
            <span className="dist-badge">Сагс: {cartQtyTotal}</span>
          </div>
          {SHOP_ITEMS.map((item) => {
            const qty = myCart.find((c) => c.itemId === item.id)?.qty || 0;
            return (
              <div
                key={item.id}
                className="card"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div>
                  <strong style={{fontSize: '13.5px'}}>{item.name}</strong>
                  <div className="form-help">
                    {fmtMnt(item.price)} / {item.unit}
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0,
                  }}
                >
                  {qty > 0 && (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => changeCartQty(item.id, -1)}
                      >
                        −
                      </button>
                      <b style={{minWidth: '18px', textAlign: 'center'}}>
                        {qty}
                      </b>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn-yellow btn-sm"
                    onClick={() => changeCartQty(item.id, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
          {cartQtyTotal > 0 && (
            <div className="card">
              <div className="split-row" style={{fontSize: '14px'}}>
                <span>Нийт сагсны дүн:</span>
                <b>{fmtMnt(cartPriceTotal)}</b>
              </div>
              <div style={{display: 'flex', gap: '8px', marginTop: '10px'}}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={clearMyCart}
                >
                  🧹 Цэвэрлэх
                </button>
                <button
                  type="button"
                  className="btn btn-navy btn-sm"
                  style={{flex: 1}}
                  onClick={() => {
                    setCalcMaterials(String(cartPriceTotal));
                    setActiveTool('calculator');
                    showToast('🧮 Сагсны дүн тооцоолуурт шилжлээ!');
                  }}
                >
                  🧮 Тооцоолуур руу шилжүүлэх
                </button>
              </div>
              <p className="form-help" style={{marginTop: '6px'}}>
                Энэ нь материалын жишиг үнийн сагс юм (онлайн худалдан авалтын
                холболт хараахан хийгдээгүй).
              </p>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
