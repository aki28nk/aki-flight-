import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { NOTIFICATION_COPY } from '../data/mockAlerts';
import { Icon } from '../components/Icon';
import { Toggle } from '../components/Toggle';
import { CURRENCIES } from '../services/currency/currencyService';
import { formatMoney } from '../services/currency/currencyService';
import { checkForAppUpdate, getAppVersion, isNativeAndroid, openExternalUrl, type UpdateInfo } from '../services/native/vaanamNative';

const REPO = 'aki28nk/Vaanam';

export function SettingsScreen() {
  const { state, setTab, setNotification, setCurrency, addExpense, removeExpense, resetAppData, showToast, rates } = useApp();
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<'flight' | 'hotel' | 'food' | 'transport' | 'other'>('flight');
  const [appVersion, setAppVersion] = useState('1.1.0');
  const [checking, setChecking] = useState(false);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);

  const total = state.expenses.reduce((s, e) => s + e.amountINR, 0);

  useEffect(() => {
    void getAppVersion().then((v) => { if (v?.versionName) setAppVersion(v.versionName); });
  }, []);

  const onAdd = () => {
    const amt = Number(amount);
    if (!label.trim() || !Number.isFinite(amt) || amt <= 0) { showToast('Enter an expense name and amount'); return; }
    addExpense({ label: label.trim(), amountINR: amt, category });
    setLabel(''); setAmount('');
  };

  const onCheckUpdate = async () => {
    setChecking(true);
    setUpdate(null);
    const info = await checkForAppUpdate(REPO, appVersion);
    setUpdate(info);
    setChecking(false);
    if (info.available) showToast(`Update available: v${info.latestVersion}`);
    else if (info.error) showToast('Could not check updates');
    else showToast('You are on the latest version');
  };

  return (
    <div className="screen settings-screen">
      <header className="topbar settings-topbar">
        <button type="button" className="icon-button" aria-label="Back" onClick={() => setTab('search')}>
          <Icon name="chevron-left" size={20} />
        </button>
        <div className="settings-heading">
          <span className="eyebrow">VAANAM</span>
          <h1 className="settings-title">Settings</h1>
        </div>
        <div style={{ width: 40 }} />
      </header>

      <div className="screen__scroll settings-scroll">
        <section className="card settings-card">
          <div className="settings-card__head">
            <span className="section-label">CURRENCY</span>
            <span className="section-hint">Prices shown across the app</span>
          </div>
          <div className="currency-grid">
            {CURRENCIES.map((c) => (
              <button key={c.code} type="button" className={`currency-chip ${state.currency === c.code ? 'is-active' : ''}`} onClick={() => setCurrency(c.code)}>
                <span className="currency-chip__code">{c.code}</span>
                <span className="currency-chip__symbol">{c.symbol}</span>
              </button>
            ))}
          </div>
          <p className="settings-copy">Live FX rates refresh automatically (fallback rates used offline).</p>
        </section>

        <section className="card settings-card">
          <div className="settings-card__head">
            <span className="section-label">EXPENSES TRACKER</span>
            <span className="section-hint">Simple trip spending (in INR)</span>
          </div>
          <div className="expense-total">
            <span className="expense-total__label">Total</span>
            <span className="expense-total__value">{formatMoney(total, state.currency, rates)}</span>
          </div>
          <div className="expense-form">
            <input className="expense-input" placeholder="Expense (e.g. Taxi)" value={label} onChange={(e) => setLabel(e.target.value)} />
            <input className="expense-input expense-input--amount" placeholder="Amount INR" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
            <select className="expense-input expense-input--select" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              <option value="flight">Flight</option>
              <option value="hotel">Hotel</option>
              <option value="food">Food</option>
              <option value="transport">Transport</option>
              <option value="other">Other</option>
            </select>
            <button type="button" className="button-primary expense-add" onClick={onAdd}>ADD</button>
          </div>
          <div className="expense-list">
            {state.expenses.length === 0 ? (
              <p className="settings-copy">No expenses yet. Add your first trip cost above.</p>
            ) : state.expenses.map((e) => (
              <div key={e.id} className="expense-row">
                <div className="expense-row__main">
                  <span className="expense-row__label">{e.label}</span>
                  <span className="expense-row__meta">{e.category} · {new Date(e.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                </div>
                <span className="expense-row__amount">{formatMoney(e.amountINR, state.currency, rates)}</span>
                <button type="button" className="icon-button icon-button--sm" aria-label="Remove expense" onClick={() => removeExpense(e.id)}>
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="card settings-card">
          <div className="settings-card__head">
            <span className="section-label">NOTIFICATIONS</span>
            <span className="section-hint">Alerts and live updates</span>
          </div>
          <div className="settings-toggles">
            {NOTIFICATION_COPY.map((item) => (
              <div key={item.key} className="settings-toggle-row">
                <div className="settings-toggle-row__copy">
                  <span className="settings-toggle-row__title">{item.title}</span>
                  <span className="settings-toggle-row__desc">{item.description}</span>
                </div>
                <Toggle checked={state.notifications[item.key]} onChange={(v) => setNotification(item.key, v)} label={item.title} />
              </div>
            ))}
          </div>
          <p className="settings-copy">Live tracking notification and home widget update when tracking is enabled (Android app).</p>
        </section>

        <section className="card settings-card">
          <div className="settings-card__head">
            <span className="section-label">APP UPDATES</span>
            <span className="section-hint">GitHub Releases</span>
          </div>
          <div className="source-list">
            <div className="source-row"><span className="source-row__label">Current version</span><span className="source-row__value">v{appVersion}</span></div>
            <div className="source-row"><span className="source-row__label">Platform</span><span className="source-row__value">{isNativeAndroid() ? 'Android app' : 'Web app'}</span></div>
          </div>
          <button type="button" className="button-primary button-primary--full" onClick={onCheckUpdate} disabled={checking}>
            {checking ? 'CHECKING…' : 'CHECK FOR UPDATES'}
          </button>
          {update && (
            <div className="update-result">
              {update.available ? (
                <>
                  <p className="update-result__title">Update available: v{update.latestVersion}</p>
                  {update.name && <p className="update-result__meta">{update.name}</p>}
                  <div className="update-actions">
                    {update.apkUrl && <button type="button" className="button-secondary" onClick={() => void openExternalUrl(update.apkUrl!)}>DOWNLOAD APK</button>}
                    {update.releaseUrl && <button type="button" className="button-ghost" onClick={() => void openExternalUrl(update.releaseUrl!)}>VIEW RELEASE</button>}
                  </div>
                </>
              ) : (
                <p className="update-result__meta">{update.error ? `Update check failed: ${update.error}` : 'You are on the latest version.'}</p>
              )}
            </div>
          )}
        </section>

        <section className="card settings-card">
          <div className="settings-card__head">
            <span className="section-label">APP</span>
          </div>
          <div className="source-list">
            <div className="source-row"><span className="source-row__label">Live map</span><span className="source-row__value">OpenStreetMap + OpenSky (free)</span></div>
            <div className="source-row"><span className="source-row__label">Fares</span><span className="source-row__value">Live provider when configured, else estimate</span></div>
            <div className="source-row"><span className="source-row__label">Widget</span><span className="source-row__value">Home screen route/fare/status widget</span></div>
          </div>
          <button type="button" className="button-ghost button-ghost--full" onClick={() => { resetAppData(); showToast('App data reset'); }}>
            <Icon name="refresh" size={15} strokeWidth={2} /> RESET APP DATA
          </button>
          <p className="settings-version">Vaanam : Flight Tracker · v{appVersion}</p>
        </section>
      </div>
    </div>
  );
}
