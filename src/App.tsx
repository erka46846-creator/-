/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useState} from 'react';
import {
  acceptCurrentPrice,
  centerOnMyGPS,
  clearHomeSearch,
  clearJobPhoto,
  clearLicensePhoto,
  closeBackdrop,
  closeModal,
  enableNotifications,
  handleLogin,
  handleLogout,
  handleRegister,
  initTsahilgaanApp,
  openAdminModal,
  openModal,
  openRequestModal,
  pickJobPhoto,
  pickLicensePhoto,
  pickPhoto,
  pickStar,
  saveApiConfig,
  saveMyBankAccount,
  saveProfileDetails,
  sendChatMessage,
  sendCounterOffer,
  sendTestPushNotification,
  setAuthMode,
  setFilter,
  setMapFilter,
  setHomeSearch,
  setHomeSort,
  setJobTab,
  setRegRole,
  shareLink,
  shareMyProfileLink,
  showToast,
  startLiveGPS,
  startNearbySearch,
  submitCancelJob,
  submitComplaint,
  submitReview,
  submitServiceRequest,
  switchTab,
  toggleMyAvailability,
} from './appController';
import {
  AppUpdateBanner,
  OfflineIndicator,
  PWAInstallBanner,
  PWAInstallGuideModal,
} from './components/PWAInstallUI';
import {WorkHubPage} from './components/WorkHubPage';
import {CURRENT_APP_VERSION, useAppUpdate} from './hooks/useAppUpdate';
import {usePWAInstall} from './hooks/usePWAInstall';
import {
  type AppLang,
  type AppTheme,
  getAppLang,
  getAppTheme,
  t,
  toggleAppLang,
  toggleAppTheme,
} from './i18n';

export default function App() {
  const {isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install} =
    usePWAInstall();
  const {needRefresh, isChecking, isUpdating, applyUpdate, checkForUpdate} =
    useAppUpdate();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [lang, setLang] = useState<AppLang>(() => getAppLang());
  const [theme, setTheme] = useState<AppTheme>(() => getAppTheme());

  useEffect(() => {
    const onPrefs = () => {
      setLang(getAppLang());
      setTheme(getAppTheme());
    };
    window.addEventListener('tz-prefs-updated', onPrefs);
    return () => window.removeEventListener('tz-prefs-updated', onPrefs);
  }, []);

  const handleManualUpdateCheck = async () => {
    const result = await checkForUpdate();
    if (result === 'update') {
      showToast('🔄 Шинэ хувилбар олдлоо! Дээрх «Шинэчлэх» товчийг дарна уу.');
    } else if (result === 'latest') {
      showToast('✅ Та хамгийн сүүлийн хувилбарыг ашиглаж байна.');
    } else {
      showToast('⚠️ Шинэчлэл шалгаж чадсангүй. Интернэт холболтоо шалгана уу.');
    }
  };

  const handleInstallAction = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        showToast('✅ «Цахилгаан Залуус» апп утсанд амжилттай суулаа!');
        setGuideOpen(false);
      }
      return;
    }
    setGuideOpen(true);
  };

  useEffect(() => {
    window.__openPwaInstall = () => {
      void handleInstallAction();
    };
    return () => {
      delete window.__openPwaInstall;
    };
  });

  useEffect(() => {
    void initTsahilgaanApp();
  }, []);

  return (
    <>
      <div id="toast" className="toast" />
      <OfflineIndicator />

      <div className="app-shell">
        <header className="top-header">
          <div className="header-row">
            <div className="brand">
              <div className="brand-logo">
                <img
                  src="/pwa-192x192.png"
                  alt="Цахилгаан Залуус"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <div className="brand-title">Цахилгаан Залуус</div>
                <div className="brand-sub" id="headerRoleLabel">
                  Холбогдож байна...
                </div>
              </div>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="pref-pill"
                aria-label={theme === 'dark' ? t('lightMode', lang) : t('darkMode', lang)}
                title={theme === 'dark' ? t('lightMode', lang) : t('darkMode', lang)}
                onClick={() => setTheme(toggleAppTheme())}
              >
                {theme === 'dark' ? '☀️' : '🌙'}
              </button>
              <button
                type="button"
                className="pref-pill"
                aria-label={lang === 'en' ? 'Switch to Mongolian' : 'Switch to English'}
                title={t('language', lang)}
                onClick={() => setLang(toggleAppLang())}
              >
                {lang === 'en' ? 'EN' : 'MN'}
              </button>
              {!isInstalled && (
                <button
                  type="button"
                  className="share-pill"
                  aria-label="Апп утсанд суулгах"
                  title="Апп утсанд суулгах"
                  onClick={handleInstallAction}
                >
                  📲
                </button>
              )}
              <button
                type="button"
                className="share-pill"
                aria-label="Линк хуваалцах"
                title="Линк хуваалцах"
                onClick={() => void shareLink()}
              >
                🔗
              </button>
              <button
                type="button"
                id="adminHeaderBtn"
                className="admin-pill"
                aria-label="Админ самбар нээх"
                style={{display: 'none'}}
                onClick={openAdminModal}
              >
                👑 Админ
              </button>
              <button
                type="button"
                className="role-pill"
                aria-label="Профайл руу очих"
                onClick={() => switchTab('profile')}
              >
                <span id="activeUserShort">Нэвтрэх</span>
              </button>
            </div>
          </div>
          <div className="gps-bar">
            <div className="gps-info" onClick={() => startLiveGPS(true)}>
              <span id="gpsStatusDot" className="gps-dot-pulse">📍</span>
              <span id="gpsAddressText">Шууд GPS хайж байна...</span>
            </div>
            <button
              type="button"
              className="gps-btn gps-btn-pulse"
              onClick={centerOnMyGPS}
            >
              Миний цэг
            </button>
          </div>
        </header>

        <AppUpdateBanner
          visible={needRefresh}
          isUpdating={isUpdating}
          onUpdateClick={() => void applyUpdate()}
        />

        {!bannerDismissed && (
          <PWAInstallBanner
            isInstalled={isInstalled}
            isInstallable={isInstallable}
            onInstallClick={handleInstallAction}
            onDismiss={() => setBannerDismissed(true)}
          />
        )}

        <main id="page-home" className="page active">
          <div id="homeHeroGuest" className="hero-card">
            <span className="hero-badge">⚡ ЦАХИЛГААН, БРИГАД &amp; КОМПАНИ</span>
            <h2>«Цахилгаан Залуус»-т тавтай морил!</h2>
            <p>
              Хэрэглэгч, Цахилгаанчин, Бригад эсвэл Барилгын компани болж
              бүртгүүлээд газрын зураг дээр бодит цагт холбогдоорой.
            </p>
            <div style={{display: 'flex', gap: '8px'}}>
              <button
                type="button"
                className="btn btn-yellow"
                style={{flex: 1}}
                onClick={() => switchTab('profile')}
              >
                🔐 Нэвтрэх / Бүртгүүлэх
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleInstallAction}
              >
                📲 Татах
              </button>
            </div>
          </div>

          <div id="nearbyPromptGuest" className="nearby-prompt">
            <div className="nearby-orbit">⚡</div>
            <div className="nearby-copy">
              <strong>Танд ойрхон цахилгаанчин хайж байна уу?</strong>
              <span>Байршлаа ашиглан ойр байгаа мэргэжилтнүүдийг олоорой.</span>
            </div>
            <button
              type="button"
              className="nearby-cta"
              onClick={startNearbySearch}
            >
              Хайх <span className="nearby-arrow-bounce">→</span>
            </button>
          </div>

          <div
            id="homeHeroCustomer"
            className="hero-card"
            style={{display: 'none'}}
          >
            <span className="hero-badge">⚡ 24/7 ШУУРХАЙ ДУУДЛАГА</span>
            <h2>Ойролцоох Цахилгаанчин, Бригад, Компани дууд!</h2>
            <p>
              Жижиг засвар бол цахилгаанчин, том монтаж бол бригад эсвэл
              барилгын компани сонгоорой. Төлбөрийг зөвхөн апп-аар хийнэ.
            </p>
            <div style={{display: 'flex', gap: '8px'}}>
              <button
                type="button"
                className="btn btn-yellow"
                style={{flex: 1}}
                onClick={() => openRequestModal(null)}
              >
                ⚡ Дуудлага өгөх
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => switchTab('map')}
              >
                🗺️ Газрын зураг
              </button>
            </div>
          </div>

          <div
            id="nearbyPromptCustomer"
            className="nearby-prompt"
            style={{display: 'none'}}
          >
            <div className="nearby-orbit">📍</div>
            <div className="nearby-copy">
              <strong>Танд ойрхон цахилгаанчин хэрэгтэй юу?</strong>
              <span>Газрын зураг дээрээс ойр мэргэжилтнээ сонгоорой.</span>
            </div>
            <button
              type="button"
              className="nearby-cta"
              onClick={startNearbySearch}
            >
              Олох <span className="nearby-arrow-bounce">→</span>
            </button>
          </div>

          <div
            id="homeHeroProvider"
            className="hero-card"
            style={{display: 'none'}}
          >
            <span className="hero-badge" id="providerHeroBadge">
              🛠️ САМБАР
            </span>
            <h2 id="elecDashWelcome">Сайн байна уу!</h2>
            <p id="elecDashStats" />
            <div id="companyApprovalBanner" style={{display: 'none'}} />
            <div id="workerSuspensionBanner" style={{display: 'none'}} />
            <div id="workerWarningBanner" style={{display: 'none'}} />
            <div style={{display: 'flex', gap: '8px'}}>
              <button
                type="button"
                id="toggleAvailBtn"
                className="btn btn-yellow"
                style={{flex: 1}}
                onClick={() => void toggleMyAvailability()}
              >
                🟢 Одоо бэлэн
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => switchTab('map')}
              >
                🗺️ Бригад &amp; Зураг
              </button>
            </div>
          </div>

          <div id="homePremiumBanner" style={{marginTop: '10px'}} />

          <div className="section-header">
            <div className="section-title">
              Цахилгаанчин, Бригад &amp; Компани
            </div>
            <span
              id="elecCountLabel"
              style={{fontSize: '12px', color: '#64748b', fontWeight: 700}}
            />
          </div>
          <div className="home-search-row">
            <div className="home-search-wrap">
              <input
                id="homeSearchInput"
                type="search"
                inputMode="search"
                className="home-search-input"
                aria-label={t('searchPlaceholder', lang)}
                placeholder={t('searchPlaceholder', lang)}
                onInput={(e) => setHomeSearch(e.currentTarget.value)}
              />
              <button
                type="button"
                id="homeSearchClearBtn"
                className="home-clear-btn"
                aria-label="Хайлт цэвэрлэх"
                title="Цэвэрлэх"
                onClick={clearHomeSearch}
              >
                ✕
              </button>
            </div>
            <select
              id="homeSortSelect"
              className="home-sort-select"
              defaultValue="distance"
              aria-label="Эрэмбэлэх"
              onChange={(e) => setHomeSort(e.currentTarget.value)}
            >
              <option value="distance">📍 Хамгийн ойр</option>
              <option value="rating">⭐ Үнэлгээ өндөр</option>
              <option value="price">💵 Хямд хөлс</option>
              <option value="available">🟢 Бэлэн эхэнд</option>
            </select>
          </div>
          <div className="chip-row" id="filterChips">
            <button
              type="button"
              className="chip active"
              onClick={(e) => setFilter('all', e.currentTarget)}
            >
              Бүгд
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setFilter('electrician', e.currentTarget)}
            >
              ⚡ Цахилгаанчин
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setFilter('brigade', e.currentTarget)}
            >
              🏗️ Бригад
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setFilter('company', e.currentTarget)}
            >
              🏢 Компани
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setFilter('available', e.currentTarget)}
            >
              🟢 Бэлэн
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setFilter('2km', e.currentTarget)}
            >
              2 км
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setFilter('5km', e.currentTarget)}
            >
              5 км
            </button>
          </div>
          <div id="electricianList" style={{marginTop: '10px'}} />
          <footer className="home-legal-footer" aria-label="Хууль эрх зүйн мэдээлэл">
            <span>© 2026 Цахилгаан Залуус v{CURRENT_APP_VERSION}</span>
            <span aria-hidden="true">•</span>
            <a href="/terms.html" target="_blank" rel="noopener noreferrer">
              {t('termsLabel', lang)}
            </a>
            <span aria-hidden="true">•</span>
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer">
              {t('privacyLabel', lang)}
            </a>
          </footer>
        </main>

        <main id="page-map" className="page">
          <div className="section-header" style={{marginTop: 0}}>
            <div className="section-title" id="mapEngineTitle">
              🗺️ Газрын зураг
            </div>
            <button
              type="button"
              className="btn btn-navy btn-sm"
              onClick={centerOnMyGPS}
            >
              📍 Миний цэг
            </button>
          </div>
          <div className="map-container-wrap">
            <div id="mapCanvas" />
          </div>
          <div className="map-legend">
            <span>🔵 Та</span>
            <span>⚡ Цахилгаанчин</span>
            <span style={{color: '#ea580c'}}>🏗️ Бригад</span>
            <span style={{color: '#1d4ed8'}}>🏢 Компани</span>
          </div>
          <div className="map-hint">
            <span>🟢 Дата &amp; GPS асаалттай үед шууд шинэчлэгдэнэ</span>
            <span
              id="mapNearbyCount"
              style={{color: 'var(--y)', fontWeight: 800}}
            />
          </div>
          <div
            className="chip-row"
            id="mapFilterChips"
            style={{marginTop: '10px'}}
          >
            <button
              type="button"
              className="chip active"
              onClick={(e) => setMapFilter('all', e.currentTarget)}
            >
              Бүгд
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setMapFilter('brigade', e.currentTarget)}
            >
              🏗️ Бригад
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setMapFilter('electrician', e.currentTarget)}
            >
              ⚡ Цахилгаанчин
            </button>
            <button
              type="button"
              className="chip"
              onClick={(e) => setMapFilter('company', e.currentTarget)}
            >
              🏢 Компани
            </button>
            <button
              type="button"
              id="mapJobsChip"
              className="chip"
              style={{display: 'none'}}
              onClick={(e) => setMapFilter('jobs', e.currentTarget)}
            >
              🛠️ Захиалагчид
            </button>
          </div>
          <div className="section-header">
            <div className="section-title" id="mapListTitle">
              Ойролцоох байршлууд
            </div>
          </div>
          <div id="mapElectricianMiniList" />
        </main>

        <main id="page-jobs" className="page">
          <div className="seg-tabs">
            <button
              type="button"
              id="segActiveBtn"
              className="seg-tab active"
              onClick={() => setJobTab('active')}
            >
              Идэвхтэй захиалгууд
            </button>
            <button
              type="button"
              id="segHistoryBtn"
              className="seg-tab"
              onClick={() => setJobTab('history')}
            >
              Ажлын түүх &amp; Үнэлгээ
            </button>
          </div>
          <div id="jobsList" />
        </main>

        <main id="page-profile" className="page">
          <div id="loggedInProfileBox" style={{display: 'none'}}>
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '10px',
                  marginBottom: '10px',
                }}
              >
                <div
                  style={{display: 'flex', gap: '10px', alignItems: 'center'}}
                >
                  <div id="myAvatarTop" />
                  <div>
                    <div
                      style={{
                        fontSize: '17px',
                        fontWeight: 800,
                        color: 'var(--navy)',
                      }}
                      id="profileCardName"
                    />
                    <div
                      style={{fontSize: '12px', color: 'var(--s6)'}}
                      id="profileCardMeta"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-red btn-sm"
                  onClick={handleLogout}
                >
                  Гарах
                </button>
              </div>
              <div id="profilePremiumBox" />
              <div id="myPerformanceBox" />
              <form
                onSubmit={(e) => void saveProfileDetails(e)}
                style={{
                  marginTop: '10px',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--s2)',
                }}
              >
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 800,
                    color: 'var(--navy)',
                    marginBottom: '8px',
                  }}
                >
                  🖼️ Зураг &amp; Мэдээлэл засах
                </div>
                <div className="photo-picker">
                  <div className="photo-prev" id="editAvatarPreview">
                    📷
                  </div>
                  <div style={{flex: 1}}>
                    <input
                      type="file"
                      accept="image/*"
                      id="editAvatarInput"
                      style={{display: 'none'}}
                      onChange={(e) =>
                        pickPhoto(e.currentTarget, 'editAvatarPreview', 'edit')
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-navy btn-sm"
                      onClick={() =>
                        document.getElementById('editAvatarInput')?.click()
                      }
                    >
                      📷 Зураг сонгох
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" id="editBioLabel">
                    Танилцуулга (Bio)
                  </label>
                  <textarea className="textarea" id="editBio" rows={3} />
                </div>
                <div id="editBrigadeFields" style={{display: 'none'}}>
                  <div className="form-group">
                    <label className="form-label">Бригадын ахлагч</label>
                    <input className="input" id="editLeader" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Гишүүдийн тоо (хүн)</label>
                    <input
                      className="input"
                      type="number"
                      min={2}
                      max={50}
                      id="editTeamSize"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Багаж, хүчин чадал</label>
                    <input className="input" id="editEquipment" />
                  </div>
                </div>
                <div
                  id="editCompanyFields"
                  className="comp-reg-box"
                  style={{display: 'none'}}
                >
                  <div className="comp-reg-title">
                    🏢 Барилгын компанийн мэдээлэл
                  </div>
                  <div className="form-group">
                    <label className="form-label">Захирал / Хариуцах хүн</label>
                    <input
                      className="input"
                      id="editCompanyDirector"
                      placeholder="Жнь: Б.Энхбаяр"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ажилчдын тоо (хүн)</label>
                    <input
                      className="input"
                      type="number"
                      min={2}
                      max={500}
                      id="editCompanySize"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      Үйл ажиллагааны чиглэл / Хүчин чадал
                    </label>
                    <input className="input" id="editCompanyScope" />
                  </div>
                  <div className="form-group" style={{marginBottom: 0}}>
                    <label className="form-label">
                      🛡️ Тусгай зөвшөөрлийн зураг
                    </label>
                    <div className="license-picker">
                      <div
                        className="license-prev-wrap"
                        id="editLicensePrevWrap"
                      >
                        <img id="editLicensePrevImg" alt="Тусгай зөвшөөрөл" />
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        id="editLicenseInput"
                        style={{display: 'none'}}
                        onChange={(e) =>
                          pickLicensePhoto(e.currentTarget, 'edit')
                        }
                      />
                      <div className="license-actions-row">
                        <button
                          type="button"
                          className="btn btn-navy btn-sm"
                          onClick={() =>
                            document.getElementById('editLicenseInput')?.click()
                          }
                        >
                          📄 Зураг солих / нэмэх
                        </button>
                        <button
                          type="button"
                          id="editLicenseClearBtn"
                          className="btn btn-red btn-sm"
                          style={{display: 'none'}}
                          onClick={() => clearLicensePhoto('edit')}
                        >
                          ✕ Устгах
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn btn-yellow btn-sm btn-full"
                >
                  💾 Мэдээлэл хадгалах
                </button>
              </form>
            </div>

            <div id="elecFinanceBox" className="card" style={{display: 'none'}}>
              <div className="section-title" style={{marginBottom: '8px'}}>
                💰 Цалин (95%) ба 5% шимтгэл
              </div>
              <div id="elecFinanceContent" />
              <form
                onSubmit={(e) => void saveMyBankAccount(e)}
                style={{
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--s2)',
                }}
              >
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 800,
                    color: 'var(--navy)',
                    marginBottom: '8px',
                  }}
                >
                  🏦 Цалин авах данс
                </div>
                <div className="form-group">
                  <label className="form-label">Банк</label>
                  <select className="select" id="myBankName">
                    <option>Хаан Банк</option>
                    <option>Голомт Банк</option>
                    <option>ХХБ (TDB)</option>
                    <option>Хас Банк</option>
                    <option>Төрийн Банк</option>
                    <option>М Банк</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Дансны дугаар *</label>
                  <input
                    className="input"
                    id="myBankAcc"
                    required
                    placeholder="50XXXXXXXX"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Данс эзэмшигч *</label>
                  <input
                    className="input"
                    id="myBankHolder"
                    required
                    placeholder="Овог Нэр"
                  />
                </div>
                <button type="submit" className="btn btn-navy btn-sm btn-full">
                  💾 Данс хадгалах
                </button>
              </form>
            </div>

            <div
              id="myComplaintsBox"
              className="card"
              style={{display: 'none'}}
            />
            <div style={{display: 'flex', gap: '8px', marginBottom: '8px'}}>
              <button
                type="button"
                className="btn btn-navy btn-sm"
                style={{flex: 1}}
                onClick={() => void shareLink()}
              >
                🔗 Апп шэйр
              </button>
              <button
                type="button"
                id="shareMyProfBtn"
                className="btn btn-yellow btn-sm"
                style={{flex: 1, display: 'none'}}
                onClick={shareMyProfileLink}
              >
                🔗 Миний линк
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleInstallAction}
              >
                📲 Татах
              </button>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-full"
              onClick={centerOnMyGPS}
            >
              📍 Шууд GPS шалгах
            </button>
          </div>

          <div id="authFormsBox" className="card">
            <div className="seg-tabs">
              <button
                type="button"
                id="authLoginTab"
                className="seg-tab active"
                onClick={() => setAuthMode('login')}
              >
                🔑 Нэвтрэх
              </button>
              <button
                type="button"
                id="authRegTab"
                className="seg-tab"
                onClick={() => setAuthMode('register')}
              >
                📝 Шинэ бүртгэл
              </button>
            </div>

            <form
              id="loginForm"
              autoComplete="off"
              onSubmit={(e) => void handleLogin(e)}
            >
              <div className="form-group">
                <label className="form-label">Утасны дугаар *</label>
                <input
                  className="input"
                  id="loginPhone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  placeholder="99******"
                />
              </div>
              <div className="form-group">
                <label className="form-label">ПИН код (4+ тэмдэгт) *</label>
                <input
                  className="input"
                  id="loginPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  minLength={4}
                  placeholder="••••"
                />
              </div>
              <button
                type="submit"
                id="loginSubmitBtn"
                className="btn btn-yellow btn-full"
              >
                🔑 Нэвтрэх
              </button>
            </form>

            <form
              id="registerForm"
              autoComplete="off"
              style={{display: 'none'}}
              onSubmit={(e) => void handleRegister(e)}
            >
              <div className="seg-tabs role-quad">
                <button
                  type="button"
                  id="regCustTab"
                  className="seg-tab active"
                  onClick={() => setRegRole('customer')}
                >
                  <span className="tab-ico">👤</span>
                  <span>Хэрэглэгч</span>
                </button>
                <button
                  type="button"
                  id="regElecTab"
                  className="seg-tab"
                  onClick={() => setRegRole('electrician')}
                >
                  <span className="tab-ico">⚡</span>
                  <span>Цахилгаанчин</span>
                </button>
                <button
                  type="button"
                  id="regBrigTab"
                  className="seg-tab"
                  onClick={() => setRegRole('brigade')}
                >
                  <span className="tab-ico">🏗️</span>
                  <span>Бригад</span>
                </button>
                <button
                  type="button"
                  id="regCompTab"
                  className="seg-tab"
                  onClick={() => setRegRole('company')}
                >
                  <span className="tab-ico">🏢</span>
                  <span>Компани</span>
                </button>
              </div>
              <div className="photo-picker">
                <div className="photo-prev" id="regAvatarPreview">
                  📷
                </div>
                <div style={{flex: 1}}>
                  <input
                    type="file"
                    accept="image/*"
                    id="regAvatarInput"
                    style={{display: 'none'}}
                    onChange={(e) =>
                      pickPhoto(e.currentTarget, 'regAvatarPreview', 'reg')
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-navy btn-sm"
                    onClick={() =>
                      document.getElementById('regAvatarInput')?.click()
                    }
                  >
                    📷 Зураг оруулах
                  </button>
                  <div
                    id="regAvatarHelp"
                    style={{
                      fontSize: '11px',
                      color: 'var(--s6)',
                      marginTop: '3px',
                    }}
                  >
                    Профайл / Лого зураг
                  </div>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" id="regNameLabel">
                  Овог, Нэр *
                </label>
                <input
                  className="input"
                  id="regName"
                  autoComplete="off"
                  required
                  placeholder="Жнь: Б.Тэмүүлэн"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Утасны дугаар *</label>
                <input
                  className="input"
                  id="regPhone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  placeholder="88******"
                />
              </div>
              <div className="form-group">
                <label className="form-label">ПИН код (4+ тэмдэгт) *</label>
                <input
                  className="input"
                  id="regPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={4}
                  placeholder="••••"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Дүүрэг / Хаяг *</label>
                <input
                  className="input"
                  id="regDistrict"
                  autoComplete="off"
                  required
                  placeholder="Жнь: Сүхбаатар"
                />
              </div>
              <div className="form-group">
                <label className="form-label" id="regBioLabel">
                  Танилцуулга (Bio)
                </label>
                <textarea
                  className="textarea"
                  id="regBio"
                  rows={2}
                  placeholder="Туршлага, онцлог, давуу тал..."
                />
              </div>
              <div
                id="brigadeRegFields"
                style={{
                  display: 'none',
                  background: '#fff7ed',
                  border: '1px solid #fdba74',
                  borderRadius: '12px',
                  padding: '10px',
                  marginBottom: '11px',
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    color: '#9a3412',
                    marginBottom: '6px',
                  }}
                >
                  🏗️ Бригадын нэмэлт мэдээлэл
                </div>
                <div className="form-group">
                  <label className="form-label">Бригадын ахлагчийн нэр *</label>
                  <input
                    className="input"
                    id="regLeader"
                    autoComplete="off"
                    placeholder="Жнь: Б.Ганзориг"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Хэдэн хүний бүрэлдэхүүнтэй вэ?
                  </label>
                  <input
                    className="input"
                    type="number"
                    min={2}
                    max={50}
                    id="regTeamSize"
                    defaultValue={4}
                  />
                </div>
                <div className="form-group" style={{marginBottom: 0}}>
                  <label className="form-label">
                    Тоног төхөөрөмж &amp; Хүчин чадал
                  </label>
                  <input
                    className="input"
                    id="regEquipment"
                    defaultValue="Том барилгын монтаж, 380В дэд станц, 220/380В бүрэн тоноглол"
                  />
                </div>
              </div>
              <div
                id="companyRegFields"
                className="comp-reg-box"
                style={{display: 'none'}}
              >
                <div className="comp-reg-title">
                  🏢 Барилгын компанийн нэмэлт мэдээлэл
                </div>
                <div className="form-group">
                  <label className="form-label">Захирал / Хариуцах хүн *</label>
                  <input
                    className="input"
                    id="regCompanyDirector"
                    autoComplete="off"
                    placeholder="Жнь: Б.Энхбаяр"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Ажилчдын тоо (хүн)</label>
                  <input
                    className="input"
                    type="number"
                    min={2}
                    max={500}
                    id="regCompanySize"
                    defaultValue={10}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Үйл ажиллагааны чиглэл &amp; Хүчин чадал
                  </label>
                  <input
                    className="input"
                    id="regCompanyScope"
                    defaultValue="Орон сууц, оффис, дэд бүтэц, 220/380В иж бүрэн угсралт"
                  />
                </div>
                <div className="form-group" style={{marginBottom: 0}}>
                  <label className="form-label">
                    🛡️ Тусгай зөвшөөрлийн зураг
                  </label>
                  <div className="license-picker">
                    <div className="license-prev-wrap" id="regLicensePrevWrap">
                      <img id="regLicensePrevImg" alt="Тусгай зөвшөөрөл" />
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      id="regLicenseInput"
                      style={{display: 'none'}}
                      onChange={(e) => pickLicensePhoto(e.currentTarget, 'reg')}
                    />
                    <div className="license-actions-row">
                      <button
                        type="button"
                        className="btn btn-navy btn-sm"
                        onClick={() =>
                          document.getElementById('regLicenseInput')?.click()
                        }
                      >
                        📄 Зөвшөөрлийн зураг оруулах
                      </button>
                      <button
                        type="button"
                        id="regLicenseClearBtn"
                        className="btn btn-red btn-sm"
                        style={{display: 'none'}}
                        onClick={() => clearLicensePhoto('reg')}
                      >
                        ✕ Устгах
                      </button>
                    </div>
                    <span className="form-help">
                      Тусгай зөвшөөрөл, гэрчилгээний тод зургаа хавсаргана уу.
                      Админ шалгаж баталгаажуулсны дараа жагсаалтад «Админ
                      баталгаажуулсан» тэмдэгтэй харагдана.
                    </span>
                  </div>
                </div>
              </div>
              <div id="providerRegFields" style={{display: 'none'}}>
                <div className="form-group">
                  <label className="form-label">Туршлага (жил)</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={45}
                    id="regExp"
                    defaultValue={4}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Суурь хөлс / Үнэлгээ (₮)
                  </label>
                  <input
                    className="input"
                    type="number"
                    step={5000}
                    id="regFee"
                    defaultValue={40000}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Мэргэшсэн чиглэл</label>
                  <input
                    className="input"
                    id="regSpecs"
                    defaultValue="Орон сууцны монтаж, Щит угсралт, Разетка солилт"
                  />
                </div>
                <div
                  style={{
                    background: 'var(--ys)',
                    border: '1px solid #fde047',
                    borderRadius: '12px',
                    padding: '10px',
                    marginBottom: '11px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 800,
                      color: '#854d0e',
                      marginBottom: '6px',
                    }}
                  >
                    🏦 Цалин авах данс (5% шимтгэл / 95% цалин)
                  </div>
                  <div className="form-group">
                    <label className="form-label">Банк</label>
                    <select className="select" id="regBankName">
                      <option>Хаан Банк</option>
                      <option>Голомт Банк</option>
                      <option>ХХБ (TDB)</option>
                      <option>Хас Банк</option>
                      <option>Төрийн Банк</option>
                      <option>М Банк</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Дансны дугаар</label>
                    <input
                      className="input"
                      id="regBankAcc"
                      placeholder="50XXXXXXXX"
                    />
                  </div>
                  <div className="form-group" style={{marginBottom: 0}}>
                    <label className="form-label">Данс эзэмшигч</label>
                    <input
                      className="input"
                      id="regBankHolder"
                      placeholder="Овог Нэр"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                id="regSubmitBtn"
                className="btn btn-yellow btn-full"
              >
                ✅ Бүртгүүлэх
              </button>
            </form>
          </div>

          <div
            className="card"
            style={{fontSize: '12px', color: 'var(--s6)', marginTop: '10px'}}
          >
            <div style={{display: 'flex', gap: '8px', marginBottom: '8px'}}>
              <button
                type="button"
                className="btn btn-navy btn-sm"
                style={{flex: 1}}
                onClick={() => void shareLink()}
              >
                🔗 Линк шэйрлэх
              </button>
              <button
                type="button"
                className="btn btn-yellow btn-sm"
                style={{flex: 1}}
                onClick={handleInstallAction}
              >
                📲 Утсанд татах
              </button>
            </div>
            <button
              type="button"
              id="notifToggleBtn"
              className="btn btn-outline btn-sm"
              style={{marginBottom: '8px', width: '100%'}}
              onClick={() => void enableNotifications()}
            >
              🔔 Дуудлагын мэдэгдэл асаах
            </button>
            <button
              type="button"
              id="pushTestBtn"
              className="btn btn-outline btn-sm"
              style={{marginBottom: '8px', width: '100%', display: 'none'}}
              onClick={() => void sendTestPushNotification()}
            >
              📲 Түгжээтэй дэлгэцийн тест мэдэгдэл
            </button>
            <button
              type="button"
              className={`btn btn-sm ${needRefresh ? 'btn-yellow' : 'btn-outline'}`}
              style={{marginBottom: '10px', width: '100%'}}
              disabled={isChecking || isUpdating}
              onClick={() =>
                needRefresh ? void applyUpdate() : void handleManualUpdateCheck()
              }
            >
              {isUpdating
                ? '⏳ Шинэчилж байна...'
                : needRefresh
                  ? '🔄 1 дараад шинэчлэх'
                  : isChecking
                    ? '⏳ Шалгаж байна...'
                    : '🔄 Шинэчлэл шалгах'}
            </button>
            <div
              style={{
                textAlign: 'center',
                fontSize: '11px',
                color: '#64748b',
                fontWeight: 700,
                marginTop: '-4px',
                marginBottom: '10px',
              }}
            >
              Хувилбар: v{CURRENT_APP_VERSION}
            </div>
            <div className="pref-toggle-grid">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                aria-label={theme === 'dark' ? t('lightMode', lang) : t('darkMode', lang)}
                onClick={() => setTheme(toggleAppTheme())}
              >
                {theme === 'dark' ? `☀️ ${t('lightMode', lang)}` : `🌙 ${t('darkMode', lang)}`}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                aria-label={lang === 'en' ? 'Switch to Mongolian' : 'Switch to English'}
                onClick={() => setLang(toggleAppLang())}
              >
                🌐 {lang === 'en' ? 'English (EN)' : 'Монгол (MN)'}
              </button>
            </div>
            🗺️ <strong>Google Maps API Key (Заавал биш):</strong>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{marginTop: '6px', width: '100%'}}
              onClick={() => openModal('configModal')}
            >
              Google Maps Key нэмэх
            </button>
            <div className="pref-toggle-grid" style={{marginTop: '8px', marginBottom: 0}}>
              <a
                href="/terms.html"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{textDecoration: 'none'}}
              >
                📄 {t('termsLabel', lang)}
              </a>
              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{textDecoration: 'none'}}
              >
                🔒 {t('privacyLabel', lang)}
              </a>
            </div>
          </div>
        </main>

        <WorkHubPage />

        <nav className="bottom-nav" aria-label="Үндсэн цэс">
          <button
            type="button"
            className="nav-item active"
            data-tab="home"
            aria-label={t('navHome', lang)}
            onClick={() => switchTab('home')}
          >
            <span className="nav-icon" aria-hidden="true">🏠</span>
            <span>{t('navHome', lang)}</span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="map"
            aria-label={t('navMap', lang)}
            onClick={() => switchTab('map')}
          >
            <span className="nav-loc-dot" aria-hidden="true" />
            <span className="nav-icon" aria-hidden="true">🗺️</span>
            <span>{t('navMap', lang)}</span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="jobs"
            aria-label={t('navJobs', lang)}
            onClick={() => switchTab('jobs')}
          >
            <span className="nav-icon" aria-hidden="true">📋</span>
            <span>{t('navJobs', lang)}</span>
            <span
              id="jobsNavBadge"
              className="nav-badge"
              style={{display: 'none'}}
            >
              0
            </span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="tools"
            aria-label={t('navHub', lang)}
            onClick={() => switchTab('tools')}
          >
            <span className="nav-icon" aria-hidden="true">🧰</span>
            <span>{t('navHub', lang)}</span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="profile"
            aria-label={t('navProfile', lang)}
            onClick={() => switchTab('profile')}
          >
            <span className="nav-icon" aria-hidden="true">👤</span>
            <span>{t('navProfile', lang)}</span>
          </button>
        </nav>
      </div>

      {/* App Modals */}
      <div
        id="profileModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'profileModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title" id="profileModalTitle">
              Профайл
            </div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('profileModal')}
            >
              ×
            </button>
          </div>
          <div id="profileModalBody" />
        </div>
      </div>

      <div
        id="requestModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'requestModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">⚡ Дуудлага өгөх</div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('requestModal')}
            >
              ×
            </button>
          </div>
          <form onSubmit={(e) => void submitServiceRequest(e)}>
            <div className="form-group">
              <label className="form-label">
                Цахилгаанчин / Бригад / Компани
              </label>
              <select className="select" id="reqElectricianId" required />
            </div>
            <div className="form-group">
              <label className="form-label">Төрөл</label>
              <select className="select" id="reqCategory">
                <option>Автомат, щит гэмтэл</option>
                <option>Разетка, унтраалга солих</option>
                <option>Гэрэлтүүлэг, люстр суурилуулах</option>
                <option>Бүрэн монтаж, утас татах</option>
                <option>Том барилга / 380В обьект (Бригад)</option>
                <option>Барилгын компани / Иж бүрэн төсөл</option>
                <option>Яаралтай гэмтэл (тог тасарсан)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Яаралтай эсэх</label>
              <select className="select" id="reqUrgency">
                <option value="Яаралтай (Одоо)">🔴 Яаралтай (Одоо)</option>
                <option value="Өнөөдөр">🟡 Өнөөдөр</option>
                <option value="Цаг товлох">🔵 Цаг товлох</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Тайлбар *</label>
              <textarea
                className="textarea"
                id="reqDesc"
                rows={2}
                required
                placeholder="Ямар гэмтэл гарсан, юу хийлгэхээ товч бичнэ үү..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">
                📷 Гэмтлийн зураг (заавал биш)
              </label>
              <div className="license-picker">
                <div className="license-prev-wrap" id="reqPhotoPrevWrap">
                  <img id="reqPhotoPrevImg" alt="Гэмтлийн зураг" />
                </div>
                <input
                  type="file"
                  accept="image/*"
                  id="reqPhotoInput"
                  style={{display: 'none'}}
                  onChange={(e) => pickJobPhoto(e.currentTarget)}
                />
                <div className="license-actions-row">
                  <button
                    type="button"
                    className="btn btn-navy btn-sm"
                    onClick={() =>
                      document.getElementById('reqPhotoInput')?.click()
                    }
                  >
                    📷 Зураг дарах / сонгох
                  </button>
                  <button
                    type="button"
                    id="reqPhotoClearBtn"
                    className="btn btn-red btn-sm"
                    style={{display: 'none'}}
                    onClick={clearJobPhoto}
                  >
                    ✕ Хасах
                  </button>
                </div>
                <span className="form-help">
                  Щит, разетка, утасны зураг хавсаргавал үнээ хурдан, зөв
                  тохиролцоно.
                </span>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Санал үнэ (₮) *</label>
              <input
                className="input"
                type="number"
                id="reqPrice"
                step={5000}
                min={10000}
                defaultValue={40000}
                required
              />
            </div>
            <button
              type="submit"
              id="reqSubmitBtn"
              className="btn btn-yellow btn-full"
            >
              🚀 Илгээх
            </button>
          </form>
        </div>
      </div>

      <div
        id="cancelModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'cancelModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">❌ Дуудлага цуцлах</div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('cancelModal')}
            >
              ×
            </button>
          </div>
          <form onSubmit={(e) => void submitCancelJob(e)}>
            <div
              style={{
                fontSize: '12.5px',
                color: 'var(--s6)',
                marginBottom: '10px',
              }}
            >
              Та энэ дуудлагыг цуцлахдаа итгэлтэй байна уу?
            </div>
            <div className="form-group">
              <label className="form-label">Шалтгаан</label>
              <select className="select" id="cancelReasonSelect">
                <option value="Асуудал өөрөөр шийдэгдсэн">
                  Асуудал өөрөөр шийдэгдсэн
                </option>
                <option value="Удаан хариу өгсөн">Удаан хариу өгсөн</option>
                <option value="Үнэ тохиролцож чадаагүй">
                  Үнэ тохиролцож чадаагүй
                </option>
                <option value="Өөр хүн дуудсан">Өөр хүн дуудсан</option>
                <option value="Бусад">Бусад</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">
                Нэмэлт тайлбар (заавал биш)
              </label>
              <input
                className="input"
                id="cancelReasonNote"
                placeholder="Товч тайлбар..."
              />
            </div>
            <div style={{display: 'flex', gap: '8px'}}>
              <button
                type="button"
                className="btn btn-outline"
                style={{flex: 1}}
                onClick={() => closeModal('cancelModal')}
              >
                Болих
              </button>
              <button
                type="submit"
                id="cancelSubmitBtn"
                className="btn btn-red"
                style={{flex: 1}}
              >
                ❌ Цуцлах
              </button>
            </div>
          </form>
        </div>
      </div>

      <div
        id="chatModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'chatModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title" id="chatModalTitle">
              💬 Чат
            </div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('chatModal')}
            >
              ×
            </button>
          </div>
          <div
            id="chatJobSummary"
            style={{
              fontSize: '12px',
              color: 'var(--s6)',
              marginBottom: '10px',
            }}
          />
          <div className="negotiate-bar" id="negotiateBar">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '6px',
              }}
            >
              <span
                style={{fontSize: '12px', fontWeight: 800, color: '#854d0e'}}
              >
                Санал: <span id="currentOfferText">0 ₮</span>
              </span>
              <button
                type="button"
                className="btn btn-green btn-sm"
                onClick={() => void acceptCurrentPrice()}
              >
                ✅ Зөвшөөрөх
              </button>
            </div>
            <div style={{display: 'flex', gap: '6px'}}>
              <input
                id="counterPriceInput"
                type="number"
                step={5000}
                className="input"
                style={{padding: '7px 10px', fontSize: '12.5px'}}
                placeholder="Шинэ үнэ (₮)"
              />
              <button
                type="button"
                className="btn btn-navy btn-sm"
                style={{whiteSpace: 'nowrap'}}
                onClick={() => void sendCounterOffer()}
              >
                Санал болгох
              </button>
            </div>
          </div>
          <div className="chat-box" id="chatMessagesBox" />
          <form
            onSubmit={(e) => void sendChatMessage(e)}
            style={{display: 'flex', gap: '8px'}}
          >
            <input
              id="chatInput"
              className="input"
              placeholder="Мессеж бичих..."
              required
            />
            <button type="submit" className="btn btn-yellow">
              Илгээх
            </button>
          </form>
        </div>
      </div>

      <div
        id="paymentModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'paymentModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">
              💳 Зөвхөн апп-аар төлөх (QR / Банк)
            </div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('paymentModal')}
            >
              ×
            </button>
          </div>
          <div id="paymentModalBody" />
        </div>
      </div>

      <div
        id="reviewModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'reviewModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title" id="reviewModalTitle">
              ⭐ Үнэлгээ &amp; Коммент
            </div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('reviewModal')}
            >
              ×
            </button>
          </div>
          <form onSubmit={(e) => void submitReview(e)}>
            <div className="form-group">
              <label className="form-label">Од</label>
              <div className="star-picker" id="starPicker">
                <span className="on" onClick={() => pickStar(1)}>
                  ★
                </span>
                <span className="on" onClick={() => pickStar(2)}>
                  ★
                </span>
                <span className="on" onClick={() => pickStar(3)}>
                  ★
                </span>
                <span className="on" onClick={() => pickStar(4)}>
                  ★
                </span>
                <span className="on" onClick={() => pickStar(5)}>
                  ★
                </span>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Сэтгэгдэл / Коммент *</label>
              <textarea
                className="textarea"
                id="reviewText"
                rows={3}
                required
                placeholder="Харьцаа хандлага, төлбөр тооцоо, ажлын чанарын талаар..."
              />
            </div>
            <button type="submit" className="btn btn-yellow btn-full">
              Хадгалах
            </button>
          </form>
        </div>
      </div>

      <div
        id="complaintModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'complaintModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">🚨 Гомдол гаргах</div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('complaintModal')}
            >
              ×
            </button>
          </div>
          <form onSubmit={(e) => void submitComplaint(e)}>
            <div
              id="compTargetLabel"
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: 'var(--navy)',
                marginBottom: '10px',
              }}
            />
            <div className="form-group">
              <label className="form-label">Гомдлын шалтгаан</label>
              <select className="select" id="compReason">
                <option>Ажил дутуу / чанаргүй хийсэн</option>
                <option>Цагтаа ирээгүй / Холбоо бариагүй</option>
                <option>Төлбөрийн маргаан / Апп-аас гадуур нэхсэн</option>
                <option>Зүй бус харьцаа</option>
                <option>Худал дуудлага / Хаяг буруу</option>
                <option>Бусад</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Дэлгэрэнгүй тайлбар *</label>
              <textarea
                className="textarea"
                id="compDetails"
                rows={3}
                required
                placeholder="Юу болсныг тодорхой бичнэ үү..."
              />
            </div>
            <button type="submit" className="btn btn-red btn-full">
              🚨 Гомдол илгээх
            </button>
          </form>
        </div>
      </div>

      <div
        id="adminModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'adminModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">
              👑 Админ: 5% Орлого, Цалин &amp; Гомдол
            </div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('adminModal')}
            >
              ×
            </button>
          </div>
          <div id="adminModalBody" />
        </div>
      </div>

      <div
        id="premiumModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'premiumModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">👑 Premium үйлчилгээ</div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('premiumModal')}
            >
              ×
            </button>
          </div>
          <div id="premiumModalBody" />
        </div>
      </div>

      <div
        id="workActModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'workActModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">{t('workActTitle', lang)}</div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('workActModal')}
            >
              ×
            </button>
          </div>
          <div id="workActModalBody" />
        </div>
      </div>

      <div
        id="configModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'configModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title">⚙️ Google Maps тохиргоо</div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('configModal')}
            >
              ×
            </button>
          </div>
          <form onSubmit={saveApiConfig}>
            <div className="form-group">
              <label className="form-label">Google Maps API Key</label>
              <input className="input" id="cfgGmap" placeholder="AIzaSy..." />
            </div>
            <button type="submit" className="btn btn-yellow btn-full">
              💾 Хадгалах
            </button>
          </form>
        </div>
      </div>

      <div
        id="licenseModal"
        className="modal-backdrop"
        onClick={(e) => closeBackdrop(e, 'licenseModal')}
      >
        <div className="modal-sheet">
          <div className="modal-header">
            <div className="modal-title" id="licenseModalTitle">
              🛡️ Тусгай зөвшөөрлийн зураг
            </div>
            <button
              type="button"
              className="close-btn"
              aria-label={t('close', lang)}
              onClick={() => closeModal('licenseModal')}
            >
              ×
            </button>
          </div>
          <div id="licenseModalBody" />
        </div>
      </div>

      {/* Visual PWA Install Guide Modal */}
      <PWAInstallGuideModal
        open={guideOpen}
        isInstalled={isInstalled}
        isInstallable={isInstallable}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInAppBrowser={isInAppBrowser}
        onDirectInstall={() => void handleInstallAction()}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}
