import { FormEvent, useEffect, useMemo, useState } from 'react';

type User = { id: string; name: string; email: string; role?: string };
type AuthResult = { user?: User; message?: string };
type Listing = {
  id: string; title: string; description: string; category: string; quantity: number; unit: string;
  pickupArea: string; pickupAddress?: string; pickupInstructions?: string; availableUntil: string;
  status: string; createdAt: string;
};
const categories = ['All food', 'Produce', 'Pantry'];
const icons: Record<string, string> = { Produce: '🥬', Pantry: '🫙' };

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init.headers } });
  if (response.status === 204) return undefined as T;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Request failed.');
  return payload as T;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [mine, setMine] = useState<Listing[]>([]);
  const [area, setArea] = useState('');
  const [category, setCategory] = useState('All food');
  const [tab, setTab] = useState<'browse' | 'mine'>('browse');
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login' | 'forgot' | 'resend'>('register');
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [reporting, setReporting] = useState<Listing | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadListings() {
    try {
      const params = new URLSearchParams();
      if (area.trim()) params.set('area', area.trim());
      if (category !== 'All food') params.set('category', category);
      const result = await api<{ listings: Listing[] }>(`/listings?${params}`);
      setListings(result.listings);
    } catch (e) { setError(message(e)); }
  }
  async function loadMine() {
    if (!user) return;
    try { const result = await api<{ listings: Listing[] }>('/me/listings'); setMine(result.listings); }
    catch (e) { setError(message(e)); }
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    const verifyToken = url.searchParams.get('verify');
    const recoveryToken = url.searchParams.get('reset');
    if (recoveryToken) setResetToken(recoveryToken);
    if (verifyToken) {
      void api<{ user: User }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token: verifyToken }) })
        .then((result) => { setUser(result.user); setNotice('Your email is verified. Welcome to FoodSaver!'); })
        .catch((e) => setError(message(e)))
        .finally(() => { url.searchParams.delete('verify'); window.history.replaceState({}, '', url.pathname + url.search + url.hash); });
    } else {
      void api<{ user: User }>('/auth/me').then((r) => setUser(r.user)).catch(() => undefined);
    }
    if (verifyToken || recoveryToken) { url.searchParams.delete('verify'); url.searchParams.delete('reset'); window.history.replaceState({}, '', url.pathname + url.search + url.hash); }
  }, []);
  useEffect(() => { void loadListings(); }, [area, category]);
  useEffect(() => { if (user) void loadMine(); else setMine([]); }, [user]);

  async function reserve(id: string) {
    if (!user) { setAuthMode('register'); setAuthOpen(true); return; }
    setBusy(true); setError(''); setNotice('');
    try { await api(`/listings/${id}/reserve`, { method: 'POST' }); setNotice('It’s yours! Pickup details are in My activity.'); await loadListings(); await loadMine(); setTab('mine'); }
    catch (e) { setError(message(e)); await loadListings(); }
    finally { setBusy(false); }
  }
  async function updateListing(id: string, action: 'collected' | 'cancel') {
    setBusy(true); setError(''); setNotice('');
    try { await api(`/listings/${id}/${action}`, { method: 'POST' }); setNotice(action === 'collected' ? 'Pickup marked complete. Thanks for sharing!' : 'Offer cancelled.'); await loadMine(); await loadListings(); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  async function signOut() {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined); setUser(null); setMine([]); setTab('browse'); setNotice('You are signed out.');
  }

  const active = useMemo(() => listings.filter((item) => item.status === 'available'), [listings]);
  return <>
    <header className="topbar">
      <a className="brand" href="#top" aria-label="FoodSaver home"><span className="brand-mark">f</span><span>food<span className="brand-green">saver</span></span></a>
      <nav className="top-actions" aria-label="Main navigation">
        <a className="nav-link" href="#how">How it works</a>
        {user ? <><button className="text-button account-name" onClick={() => { setTab('mine'); window.scrollTo({ top: 560, behavior: 'smooth' }); }}>{user.name}</button>{user.role === 'admin' && <button className="text-button" onClick={() => setAdminOpen(true)}>Moderation</button>}<button className="text-button" onClick={() => setAccountOpen(true)}>Account</button><button className="outline-button small" onClick={() => void signOut()}>Sign out</button></> : <button className="outline-button small" onClick={() => { setAuthMode('login'); setAuthOpen(true); }}>Log in</button>}
        <button className="primary-button small" onClick={() => user ? setOfferOpen(true) : (setAuthMode('register'), setAuthOpen(true))}>＋ Share food</button>
      </nav>
    </header>

    <main id="top">
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow"><span className="live-dot" /> GOOD FOOD DESERVES ANOTHER TABLE</div>
          <h1>Share a little.<br /><em>Waste a lot less.</em></h1>
          <p className="hero-copy">Extra bread from the bakery. A crate of garden tomatoes. Pass good food on to someone nearby.</p>
          <div className="hero-actions"><button className="primary-button" onClick={() => document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth' })}>Find food nearby <span>↗</span></button><button className="soft-button" onClick={() => user ? setOfferOpen(true) : (setAuthMode('register'), setAuthOpen(true))}>I have food to share</button></div>
          <div className="hero-note"><span>✳</span> Free to share. Pickups arranged directly between neighbors.</div>
        </div>
        <div className="hero-art" aria-label="Illustration of fresh food being shared">
          <div className="sun-disc" /><div className="art-leaf leaf-one">✿</div><div className="art-leaf leaf-two">❋</div>
          <div className="food-bag"><div className="bag-handle"/><span className="food-item food-apple">●</span><span className="food-item food-carrot">◆</span><span className="food-item food-leaf">✦</span><div className="bag-smile">good things inside</div></div>
          <div className="art-sticker">PASS<br />IT ON <span>♡</span></div><div className="art-caption">A little extra<br />goes a long way.</div>
        </div>
      </section>

      <section className="impact-strip" aria-label="FoodSaver values"><div><strong>01</strong><span>Post what’s extra</span></div><i/><div><strong>02</strong><span>Meet someone nearby</span></div><i/><div><strong>03</strong><span>Keep good food going</span></div><div className="impact-aside">Small acts.<br /><b>Less waste.</b></div></section>

      <section id="offers" className="offers-section">
        <div className="section-heading"><div><div className="eyebrow dark">YOUR NEIGHBORHOOD PANTRY</div><h2>{tab === 'browse' ? 'Good things, nearby.' : 'Your food circle.'}</h2><p>{tab === 'browse' ? 'A neighbor has a little extra. Maybe it’s just what you need.' : 'Offers you’ve shared and food you’ve claimed.'}</p></div><div className="heading-count"><span>{tab === 'browse' ? active.length : mine.length}</span><small>{tab === 'browse' ? 'open offers' : 'your offers'}</small></div></div>
        <div className="toolbar">
          <div className="tabs"><button className={tab === 'browse' ? 'tab active' : 'tab'} onClick={() => setTab('browse')}>Find food</button><button className={tab === 'mine' ? 'tab active' : 'tab'} onClick={() => user ? setTab('mine') : (setAuthMode('login'), setAuthOpen(true))}>My activity</button></div>
          {tab === 'browse' && <div className="filters"><label className="search-field"><span>⌕</span><input aria-label="Filter by neighborhood" placeholder="Neighborhood or area" value={area} onChange={(e) => setArea(e.target.value)} /></label><label className="select-wrap"><span className="sr-only">Food category</span><select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label></div>}
        </div>
        {notice && <div role="status" className="notice">✓ {notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
        {error && <div role="alert" className="error-banner">{error}<button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
        {tab === 'browse' ? active.length ? <div className="listing-grid">{active.map((item) => <article className="listing-card" key={item.id}><div className={`listing-visual visual-${item.category.toLowerCase()}`}><span className="category-pill">{item.category}</span><span className="food-emoji">{icons[item.category] || icons.Other}</span><span className="fresh-stamp">GOOD<br />TO GO</span></div><div className="card-content"><div className="card-meta"><span>⌖ {item.pickupArea}</span><span>◷ {timeLeft(item.availableUntil)}</span></div><h3>{item.title}</h3><p className="card-description">{item.description}</p><div className="card-bottom"><span className="quantity"><b>{item.quantity}</b> {item.unit} available</span><button className="claim-button" disabled={busy} onClick={() => void reserve(item.id)}>Claim <span>→</span></button></div><div className="card-owner">Shared by a community member{user && <button className="report-link" onClick={() => setReporting(item)}>Report offer</button>}</div></div></article>)}</div> : <EmptyState icon="✳" title="No offers just yet." copy={area ? `Nothing available in “${area}” right now. Try another area or check back soon.` : 'When a neighbor shares something good, it’ll show up here.'} action={user ? 'Share the first offer' : 'Join your food circle'} onClick={() => user ? setOfferOpen(true) : (setAuthMode('register'), setAuthOpen(true))} /> : mine.length ? <div className="activity-list">{mine.map((item) => <article className="activity-card" key={item.id}><div className="activity-icon">{icons[item.category] || icons.Other}</div><div className="activity-main"><div className="activity-top"><h3>{item.title}</h3><span className={`status status-${item.status}`}>{item.status}</span></div><p>{item.quantity} {item.unit} · {item.pickupArea} · pickup by {new Date(item.availableUntil).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>{item.pickupAddress && <div className="pickup-details"><b>Pickup address</b> {item.pickupAddress}{item.pickupInstructions && <><br/><b>Note</b> {item.pickupInstructions}</>}</div>}</div><div className="activity-actions">{item.status === 'reserved' && <button className="primary-button small" onClick={() => void updateListing(item.id, 'collected')} disabled={busy}>Mark picked up</button>}{['available','reserved'].includes(item.status) && <button className="text-button" onClick={() => void updateListing(item.id, 'cancel')} disabled={busy}>Cancel offer</button>}</div></article>)}</div> : <EmptyState icon="♡" title="Your food circle starts here." copy="Claim a neighbor’s offer or share something extra. Your pickup details will live right here." action="Share food" onClick={() => setOfferOpen(true)} />}
      </section>

      <section className="how-section" id="how"><div><div className="eyebrow dark">GOOD FOOD, BETTER CIRCLES</div><h2>As easy as<br /><em>passing the plate.</em></h2><p>No payment. No complicated handoff. Just people nearby making sure good food finds a home.</p></div><div className="how-steps"><div><span>01</span><div><h3>Spot something extra?</h3><p>Post what it is, how much you have, and when it’s ready.</p></div><b>↗</b></div><div><span>02</span><div><h3>Find your nearby offer.</h3><p>Browse food in your area and claim what works for you.</p></div><b>⌖</b></div><div><span>03</span><div><h3>Pick up. Pass it on.</h3><p>Coordinate a simple pickup and enjoy something good.</p></div><b>♡</b></div></div></section>
      <section className="closing"><span className="closing-flower">✳</span><div><p>A little extra can mean a lot.</p><h2>There’s always room<br />at the <em>table.</em></h2></div><button className="light-button" onClick={() => user ? setOfferOpen(true) : (setAuthMode('register'), setAuthOpen(true))}>Join your food circle <span>↗</span></button></section>
    </main>
    <footer><a className="brand footer-brand" href="#top"><span className="brand-mark">f</span><span>food<span className="brand-green">saver</span></span></a><span>Good food deserves another table.</span><span className="footer-note">Community sharing · Handle food safely</span></footer>
    {authOpen && <AuthModal mode={authMode} close={() => setAuthOpen(false)} onSuccess={(result) => { if (result.user) setUser(result.user); setAuthOpen(false); setNotice(result.message || `Welcome to FoodSaver, ${result.user?.name.split(' ')[0]}!`); }} />}
    {offerOpen && user && <OfferModal close={() => setOfferOpen(false)} onCreated={async () => { setOfferOpen(false); setTab('mine'); await loadMine(); await loadListings(); setNotice('Your offer is live. Thanks for sharing!'); }} />}
    {reporting && <ReportModal listing={reporting} close={() => setReporting(null)} onDone={() => { setReporting(null); setNotice('Thanks. Your report was sent for review.'); }} />}
    {resetToken && <PasswordResetModal token={resetToken} close={() => setResetToken(null)} onDone={() => { setResetToken(null); setNotice('Password changed. You can now sign in.'); setAuthMode('login'); setAuthOpen(true); }} />}
    {adminOpen && <AdminModal close={() => setAdminOpen(false)} />}
    {accountOpen && user && <AccountModal email={user.email} close={() => setAccountOpen(false)} onDeleted={() => { setAccountOpen(false); setUser(null); setMine([]); setTab('browse'); setNotice('Your account and offers have been deleted.'); }} />}
  </>;
}

function AuthModal({ mode, close, onSuccess }: { mode: 'register' | 'login' | 'forgot' | 'resend'; close: () => void; onSuccess: (result: AuthResult) => void }) {
  const [activeMode, setActiveMode] = useState(mode);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { setActiveMode(mode); }, [mode]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); const form = new FormData(event.currentTarget);
    const endpoint = activeMode === 'forgot' ? '/auth/password-reset' : activeMode === 'resend' ? '/auth/resend-verification' : `/auth/${activeMode}`;
    const payload = activeMode === 'register' || activeMode === 'login' ? { name: form.get('name'), email: form.get('email'), password: form.get('password') } : { email: form.get('email') };
    try { const result = await api<AuthResult>(endpoint, { method: 'POST', body: JSON.stringify(payload) }); onSuccess(result); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  const heading = activeMode === 'register' ? 'Join the circle.' : activeMode === 'login' ? 'Welcome back.' : activeMode === 'forgot' ? 'Reset password.' : 'Verify your email.';
  const description = activeMode === 'register' ? 'We’ll email you a short link to verify your account.' : activeMode === 'login' ? 'Sign in to see your food circle.' : activeMode === 'forgot' ? 'We’ll send a reset link if a verified account matches.' : 'We’ll send another verification link if your account needs one.';
  return <Modal close={close}><div className="modal-heading"><div className="eyebrow dark">A GOOD THING STARTS HERE</div><h2>{heading}</h2><p>{description}</p></div><form className="form" onSubmit={(e) => void submit(e)}>{activeMode === 'register' && <Field label="Your name"><input name="name" autoComplete="name" minLength={2} maxLength={100} required placeholder="Alex Green" /></Field>}<Field label="Email address"><input name="email" type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com" /></Field>{(activeMode === 'register' || activeMode === 'login') && <Field label="Password"><input name="password" type="password" autoComplete={activeMode === 'register' ? 'new-password' : 'current-password'} minLength={activeMode === 'register' ? 12 : 1} maxLength={128} required placeholder={activeMode === 'register' ? 'At least 12 characters' : 'Your password'} /></Field>}{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button full" disabled={busy}>{busy ? 'One moment…' : activeMode === 'register' ? 'Create account →' : activeMode === 'login' ? 'Log in →' : activeMode === 'forgot' ? 'Send reset link →' : 'Send verification link →'}</button><p className="switch-auth">{activeMode === 'register' ? <>Already in the circle? <button type="button" onClick={() => setActiveMode('login')}>Log in</button></> : activeMode === 'login' ? <>New to FoodSaver? <button type="button" onClick={() => setActiveMode('register')}>Create an account</button><br /><button type="button" onClick={() => setActiveMode('forgot')}>Forgot password?</button> · <button type="button" onClick={() => setActiveMode('resend')}>Resend verification</button></> : <>Remembered your password? <button type="button" onClick={() => setActiveMode('login')}>Log in</button></>}</p></form></Modal>;
}

function OfferModal({ close, onCreated }: { close: () => void; onCreated: () => Promise<void> }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { const onMode = () => undefined; window.addEventListener('keydown', onMode); return () => window.removeEventListener('keydown', onMode); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); const form = new FormData(event.currentTarget);
    const availableUntil = new Date(String(form.get('availableUntil'))).toISOString();
    try { await api('/listings', { method: 'POST', body: JSON.stringify({ title: form.get('title'), description: form.get('description'), safetyAcknowledged: form.get('safetyAcknowledged') === 'on', category: form.get('category'), quantity: Number(form.get('quantity')), unit: form.get('unit'), pickupArea: form.get('pickupArea'), pickupAddress: form.get('pickupAddress'), pickupInstructions: form.get('pickupInstructions'), availableUntil }) }); await onCreated(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  return <Modal close={close}><div className="modal-heading"><div className="eyebrow dark">PASS SOMETHING GOOD ON</div><h2>Share a little extra.</h2><p>Your exact pickup address is only shown after someone claims your offer.</p></div><form className="form" onSubmit={(e) => void submit(e)}><Field label="What are you sharing?"><input name="title" minLength={3} maxLength={120} required placeholder="A box of garden tomatoes" /></Field><Field label="Details, including expiry and known allergens"><textarea name="description" minLength={5} maxLength={1000} required placeholder="Unopened, expires 12 May. Contains peanuts…" /></Field><div className="form-row"><Field label="Category"><select name="category" required>{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="How much?"><input name="quantity" type="number" min="1" max="500" required defaultValue="1" /></Field><Field label="Unit"><input name="unit" maxLength={24} required placeholder="bags, packets…" /></Field></div><Field label="Neighborhood / area"><input name="pickupArea" minLength={2} maxLength={120} required placeholder="Sector 62, Noida" /></Field><Field label="Pickup address"><input name="pickupAddress" minLength={5} maxLength={250} required placeholder="Shared only after a claim" /></Field><Field label="Pickup note (optional)"><input name="pickupInstructions" maxLength={500} placeholder="Ring the side door bell" /></Field><Field label="Pickup by"><input name="availableUntil" type="datetime-local" required min={localDatetimeMin()} defaultValue={localDatetimeDefault()} /></Field><label className="safety-check"><input name="safetyAcknowledged" type="checkbox" required /><span>I confirm this is whole produce or sealed, labelled pantry food, is safe to share, and the expiry/allergen details above are accurate. I will not list cooked meals, opened packs, or food needing temperature-controlled pickup.</span></label>{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button full" disabled={busy}>{busy ? 'Posting…' : 'Post my offer →'}</button></form></Modal>;
}

function ReportModal({ listing, close, onDone }: { listing: Listing; close: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); const form = new FormData(event.currentTarget);
    try { await api(`/listings/${listing.id}/report`, { method: 'POST', body: JSON.stringify({ reason: form.get('reason'), details: form.get('details') }) }); onDone(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  return <Modal close={close}><div className="modal-heading"><div className="eyebrow dark">COMMUNITY CARE</div><h2>Report this offer.</h2><p>Tell the moderation team what concerns you about “{listing.title}”.</p></div><form className="form" onSubmit={(e) => void submit(e)}><Field label="What is the concern?"><select name="reason" required><option value="food_safety">Food safety or allergen concern</option><option value="inaccurate">Misleading or inaccurate details</option><option value="spam">Spam or commercial misuse</option><option value="harassment">Harassment or inappropriate content</option><option value="other">Something else</option></select></Field><Field label="More details (optional)"><textarea name="details" maxLength={1000} placeholder="Help us understand what needs review…" /></Field>{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button full" disabled={busy}>{busy ? 'Sending…' : 'Send report →'}</button></form></Modal>;
}

function PasswordResetModal({ token, close, onDone }: { token: string; close: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); const form = new FormData(event.currentTarget);
    try { await api('/auth/password-reset/confirm', { method: 'POST', body: JSON.stringify({ token, password: form.get('password') }) }); onDone(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  return <Modal close={close}><div className="modal-heading"><div className="eyebrow dark">ACCOUNT SECURITY</div><h2>Choose a new password.</h2><p>Use at least 12 characters. The reset link can only be used once.</p></div><form className="form" onSubmit={(e) => void submit(e)}><Field label="New password"><input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={128} required /></Field>{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button full" disabled={busy}>{busy ? 'Saving…' : 'Change password →'}</button></form></Modal>;
}

type ModerationReport = { id: string; reason: string; details: string; status: string; createdAt: string; listingId: string; title: string; pickupArea: string; listingStatus: string };
function AdminModal({ close }: { close: () => void }) {
  const [reports, setReports] = useState<ModerationReport[]>([]); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function reload() { try { const result = await api<{ reports: ModerationReport[] }>('/admin/reports'); setReports(result.reports); } catch (e) { setError(message(e)); } }
  useEffect(() => { void reload(); }, []);
  async function review(id: string, status: 'reviewing' | 'dismissed' | 'removed') {
    setBusy(true); setError('');
    try { await api(`/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); await reload(); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return <Modal close={close}><div className="modal-heading"><div className="eyebrow dark">FOODSAVER MODERATION</div><h2>Review reports.</h2><p>Review safety and conduct reports. Removing an offer cancels it for everyone.</p></div>{error && <div className="form-error" role="alert">{error}</div>}{reports.length ? <div className="moderation-list">{reports.map((report) => <article className="moderation-card" key={report.id}><div className="activity-top"><h3>{report.title}</h3><span className={`status status-${report.status}`}>{report.status}</span></div><p>{report.reason.replace('_',' ')} · {report.pickupArea} · {new Date(report.createdAt).toLocaleString()}</p>{report.details && <p className="moderation-details">{report.details}</p>}<div className="moderation-actions"><button className="outline-button small" disabled={busy} onClick={() => void review(report.id,'reviewing')}>Keep in review</button><button className="outline-button small" disabled={busy} onClick={() => void review(report.id,'dismissed')}>Dismiss</button><button className="danger-button" disabled={busy} onClick={() => void review(report.id,'removed')}>Remove offer</button></div></article>)}</div> : !error && <div className="empty"><span>✓</span><h3>No open reports.</h3><p>The moderation queue is clear.</p></div>}</Modal>;
}

function AccountModal({ email, close, onDeleted }: { email: string; close: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm('Delete your FoodSaver account, offers, and active reservations? This cannot be undone.')) return;
    setBusy(true); setError(''); const form = new FormData(event.currentTarget);
    try { await api('/me', { method: 'DELETE', body: JSON.stringify({ password: form.get('password') }) }); onDeleted(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  return <Modal close={close}><div className="modal-heading"><div className="eyebrow dark">ACCOUNT SETTINGS</div><h2>Your account.</h2><p>Signed in as {email}. Deleting your account removes your offers and reports, and cancels active reservations.</p></div><form className="form" onSubmit={(e) => void remove(e)}><Field label="Confirm with your password"><input name="password" type="password" autoComplete="current-password" required maxLength={128} /></Field>{error && <div className="form-error" role="alert">{error}</div>}<button className="danger-button" disabled={busy}>{busy ? 'Deleting…' : 'Delete account and offers'}</button></form></Modal>;
}

function Modal({ children, close }: { children: React.ReactNode; close: () => void }) {
  useEffect(() => { const listener = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', listener); return () => document.removeEventListener('keydown', listener); }, [close]);
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><section className="modal" role="dialog" aria-modal="true"><button className="modal-close" onClick={close} aria-label="Close">×</button>{children}</section></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="field"><span>{label}</span>{children}</label>; }
function EmptyState({ icon, title, copy, action, onClick }: { icon: string; title: string; copy: string; action: string; onClick: () => void }) { return <div className="empty"><span>{icon}</span><h3>{title}</h3><p>{copy}</p><button className="outline-button" onClick={onClick}>{action} ↗</button></div>; }
function timeLeft(value: string) { const minutes = Math.max(0, Math.floor((Date.parse(value) - Date.now()) / 60_000)); if (minutes < 60) return `about ${Math.max(1, minutes)}m left`; const hours = Math.floor(minutes / 60); return hours < 24 ? `about ${hours}h left` : `until ${new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' })}`; }
function localDatetimeMin() { const date = new Date(Date.now() + 60_000); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function localDatetimeDefault() { const date = new Date(Date.now() + 6 * 60 * 60_000); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 16); }
function message(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong.'; }

export default App;
