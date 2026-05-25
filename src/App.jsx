import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import Navbar from './components/Navbar';

const emptyPackage = {
  title: '',
  location: '',
  duration: '',
  price: '',
  image: '',
  description: '',
  highlights: ''
};

const emptyGalleryItem = {
  title: '',
  image: '',
  caption: ''
};

const emptyBooking = {
  packageId: '',
  travelDate: '',
  members: 2,
  vehicle: 'Car',
  additionalDetails: ''
};

const emptyReview = {
  rating: 5,
  comment: ''
};

function App() {
  const [publicData, setPublicData] = useState({ packages: [], gallery: [], reviews: [] });
  const [ownerData, setOwnerData] = useState({ bookings: [], packages: [], gallery: [], reviews: [], customers: [] });
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [session, setSession] = useState(() => {
    const raw = localStorage.getItem('sunset-session');
    return raw ? JSON.parse(raw) : null;
  });
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [packageForm, setPackageForm] = useState(emptyPackage);
  const [galleryForm, setGalleryForm] = useState(emptyGalleryItem);
  const [bookingForm, setBookingForm] = useState(emptyBooking);
  const [reviewForm, setReviewForm] = useState(emptyReview);
  const [editingPackageId, setEditingPackageId] = useState(null);
  const [editingGalleryId, setEditingGalleryId] = useState(null);
  const noticeTimer = useRef(null);

  useEffect(() => {
    api.getPublicData().then(setPublicData).catch((error) => setMessage(error.message));
  }, []);

  useEffect(() => () => {
    if (noticeTimer.current) {
      window.clearTimeout(noticeTimer.current);
    }
  }, []);

  useEffect(() => {
    if (!session?.token) return;
    api.me(session.token)
      .then(setProfile)
      .catch(() => {
        localStorage.removeItem('sunset-session');
        setSession(null);
        setProfile(null);
        setOwnerData({ bookings: [], packages: [], gallery: [], reviews: [], customers: [] });
      });
  }, [session]);

  useEffect(() => {
    if (!session?.token || profile?.role !== 'owner') return;
    api.ownerOverview(session.token)
      .then(setOwnerData)
      .catch((error) => setMessage(error.message));
  }, [profile?.role, session]);

  const isOwner = profile?.role === 'owner';
  const isCustomer = profile?.role === 'customer';
  const selectedPackage = useMemo(
    () => publicData.packages.find((item) => item.id === bookingForm.packageId),
    [bookingForm.packageId, publicData.packages]
  );

  useEffect(() => {
    if (!bookingForm.packageId && publicData.packages[0]) {
      setBookingForm((current) => ({ ...current, packageId: publicData.packages[0].id }));
    }
  }, [bookingForm.packageId, publicData.packages]);

  function showNotice(text) {
    setMessage(text);
    if (noticeTimer.current) {
      window.clearTimeout(noticeTimer.current);
    }
    noticeTimer.current = window.setTimeout(() => setMessage(''), 3200);
  }

  async function refreshData() {
    setPublicData(await api.getPublicData());
    if (session?.token && profile?.role === 'owner') {
      setOwnerData(await api.ownerOverview(session.token));
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setLoading(true);
    try {
      const payload = authMode === 'login'
        ? await api.login(authForm)
        : await api.register(authForm);
      localStorage.setItem('sunset-session', JSON.stringify(payload));
      setSession(payload);
      setProfile(payload.user);
      showNotice(authMode === 'login' ? 'Welcome back.' : 'Account created successfully.');
      setAuthForm({ name: '', email: '', password: '' });
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleBookingSubmit(event) {
    event.preventDefault();
    setLoading(true);
    try {
      await api.createBooking(bookingForm, session.token);
      showNotice('Booking submitted successfully.');
      setBookingForm((current) => ({ ...emptyBooking, packageId: current.packageId }));
      await refreshData();
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleReviewSubmit(event) {
    event.preventDefault();
    setLoading(true);
    try {
      await api.createReview(reviewForm, session.token);
      showNotice('Review published.');
      setReviewForm(emptyReview);
      await refreshData();
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handlePackageSubmit(event) {
    event.preventDefault();
    if (!session?.token || profile?.role !== 'owner') {
      showNotice('You must be signed in as the owner to perform this action.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        ...packageForm,
        price: Number(packageForm.price),
        highlights: packageForm.highlights.split('\n').map((item) => item.trim()).filter(Boolean)
      };
      if (editingPackageId) {
        await api.updatePackage(editingPackageId, payload, session.token);
        showNotice('Package updated.');
      } else {
        await api.savePackage(payload, session.token);
        showNotice('Package added.');
      }
      setPackageForm(emptyPackage);
      setEditingPackageId(null);
      await refreshData();
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGallerySubmit(event) {
    event.preventDefault();
    if (!session?.token || profile?.role !== 'owner') {
      showNotice('You must be signed in as the owner to perform this action.');
      return;
    }
    setLoading(true);
    try {
      if (editingGalleryId) {
        await api.updateGalleryItem(editingGalleryId, galleryForm, session.token);
        showNotice('Gallery image updated.');
      } else {
        await api.saveGalleryItem(galleryForm, session.token);
        showNotice('Gallery image added.');
      }
      setGalleryForm(emptyGalleryItem);
      setEditingGalleryId(null);
      await refreshData();
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function deletePackage(id) {
    if (!session?.token || profile?.role !== 'owner') {
      showNotice('Owner privileges required to delete packages.');
      return;
    }
    setLoading(true);
    try {
      await api.deletePackage(id, session.token);
      showNotice('Package deleted.');
      await refreshData();
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteGalleryItem(id) {
    if (!session?.token || profile?.role !== 'owner') {
      showNotice('Owner privileges required to delete gallery items.');
      return;
    }
    setLoading(true);
    try {
      await api.deleteGalleryItem(id, session.token);
      showNotice('Gallery image deleted.');
      await refreshData();
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('sunset-session');
    setSession(null);
    setProfile(null);
    setOwnerData({ bookings: [], packages: [], gallery: [], reviews: [], customers: [] });
    setAuthMode('login');
    setMessage('');
  }

  function startPackageEdit(item) {
    setEditingPackageId(item.id);
    setPackageForm({
      title: item.title,
      location: item.location,
      duration: item.duration,
      price: String(item.price),
      image: item.image,
      description: item.description,
      highlights: item.highlights.join('\n')
    });
  }

  function startGalleryEdit(item) {
    setEditingGalleryId(item.id);
    setGalleryForm({ title: item.title, image: item.image, caption: item.caption });
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="hero">
        <Navbar session={session} profile={profile} onLogout={handleLogout} />

        <section className="hero-grid">
          <div className="hero-copy card glass reveal">
            <span className="section-tag">Airbnb-inspired light purple theme</span>
            <h2>Luxury tours managed by one trusted owner-driver.</h2>
            <p>
              Visitors can explore packages, images, and reviews without signing in.
              Customers register only when they are ready to book, and the owner gets a
              clean dashboard for bookings, package management, and gallery updates.
            </p>
            <div className="feature-chips">
              <span>Public browsing</span>
              <span>Customer booking</span>
              <span>Owner CRUD</span>
              <span>SQLite persistence</span>
            </div>
            <div className="hero-stats">
              <div><strong>{publicData.packages.length}</strong><span>Packages</span></div>
              <div><strong>{publicData.gallery.length}</strong><span>Gallery images</span></div>
              <div><strong>{publicData.reviews.length}</strong><span>Reviews</span></div>
            </div>
          </div>

          <div className="auth-card card glass reveal delay-1">
            <div className="auth-switch">
              <button type="button" className={authMode === 'login' ? 'active' : ''} onClick={() => setAuthMode('login')}>Login</button>
              <button type="button" className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>Register</button>
            </div>
            <form className="stack" onSubmit={handleAuthSubmit}>
              {authMode === 'register' ? (
                <label>
                  Full name
                  <input value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} />
                </label>
              ) : null}
              <label>
                Email
                <input type="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} />
              </label>
              <label>
                Password
                <input type="password" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} />
              </label>
              <button className="primary-btn" disabled={loading} type="submit">{loading ? 'Please wait...' : authMode === 'login' ? 'Login' : 'Create account'}</button>
            </form>
            <p className="hint">Owner demo: owner@sunsettours.com / Owner@12345</p>
          </div>
        </section>
      </header>

      <main className="content">
        {message ? <div className="toast">{message}</div> : null}

        <section id="packages" className="section-block reveal">
          <div className="section-heading">
            <div>
              <span className="section-tag">Public packages</span>
              <h3>Choose a tour that fits the trip.</h3>
              <p className="section-copy">Curated routes, clean pricing, and a premium presentation that feels welcoming on desktop and mobile.</p>
            </div>
          </div>
          <div className="card-grid">
            {publicData.packages.map((item) => (
              <article className="package-card card" key={item.id}>
                <img src={item.image} alt={item.title} />
                <div className="card-body">
                  <div className="card-tag-row">
                    <span>{item.duration}</span>
                    <span>From ${item.price}</span>
                  </div>
                  <div className="card-meta">
                    <span>{item.location}</span>
                    <strong>${item.price}</strong>
                  </div>
                  <h4>{item.title}</h4>
                  <p>{item.description}</p>
                  <ul>
                    {item.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="dashboard-grid">
          <section className="section-block card reveal">
            <span className="section-tag">Customer booking</span>
            <h3>Book after registering and logging in.</h3>
            <form className="stack" onSubmit={handleBookingSubmit}>
              <label>
                Package
                <select value={bookingForm.packageId} onChange={(event) => setBookingForm({ ...bookingForm, packageId: event.target.value })}>
                  {publicData.packages.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
                </select>
              </label>
              <div className="split-fields">
                <label>
                  Travel date
                  <input type="date" value={bookingForm.travelDate} onChange={(event) => setBookingForm({ ...bookingForm, travelDate: event.target.value })} />
                </label>
                <label>
                  Members
                  <input type="number" min="1" value={bookingForm.members} onChange={(event) => setBookingForm({ ...bookingForm, members: Number(event.target.value) })} />
                </label>
              </div>
              <label>
                Vehicle
                <select value={bookingForm.vehicle} onChange={(event) => setBookingForm({ ...bookingForm, vehicle: event.target.value })}>
                  <option>Car</option>
                  <option>Van</option>
                  <option>Bus</option>
                  <option>Luxury SUV</option>
                </select>
              </label>
              <label>
                Additional details
                <textarea rows="4" value={bookingForm.additionalDetails} onChange={(event) => setBookingForm({ ...bookingForm, additionalDetails: event.target.value })} />
              </label>
              <button className="primary-btn" disabled={!session || !isCustomer || loading} type="submit">
                {session ? 'Submit booking' : 'Login to book'}
              </button>
              {!session ? <p className="hint">Registration is required before booking.</p> : null}
              {selectedPackage ? <p className="preview-line">Selected: {selectedPackage.title}</p> : null}
            </form>
          </section>

          <section className="section-block card reveal delay-1">
            <span className="section-tag">Customer reviews</span>
            <h3>Share your travel experience.</h3>
            <form className="stack" onSubmit={handleReviewSubmit}>
              <label>
                Rating
                <select value={reviewForm.rating} onChange={(event) => setReviewForm({ ...reviewForm, rating: Number(event.target.value) })}>
                  <option value={5}>5</option>
                  <option value={4}>4</option>
                  <option value={3}>3</option>
                  <option value={2}>2</option>
                  <option value={1}>1</option>
                </select>
              </label>
              <label>
                Review
                <textarea rows="6" value={reviewForm.comment} onChange={(event) => setReviewForm({ ...reviewForm, comment: event.target.value })} />
              </label>
              <button className="primary-btn" disabled={!session || !isCustomer || loading} type="submit">Publish review</button>
            </form>
          </section>
        </section>

        <section id="gallery" className="section-block reveal">
          <span className="section-tag">Public gallery</span>
          <h3>Previous trips and destination highlights.</h3>
          <p className="section-copy">A quieter, editorial-style gallery keeps the travel content feeling premium instead of busy.</p>
          <div className="gallery-grid">
            {publicData.gallery.map((item) => (
              <figure className="gallery-card card" key={item.id}>
                <img src={item.image} alt={item.title} />
                <figcaption>
                  <strong>{item.title}</strong>
                  <p>{item.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section id="reviews" className="section-block reveal">
          <span className="section-tag">Reviews</span>
          <h3>Recent customer feedback.</h3>
          <p className="section-copy">The review section is styled like a calm testimonial wall so the site feels trustworthy and polished.</p>
          <div className="review-list">
            {publicData.reviews.map((item) => (
              <article className="review-card card" key={item.id}>
                <div className="review-top">
                  <strong>{item.name}</strong>
                  <span>{'★'.repeat(item.rating)}</span>
                </div>
                <p>{item.comment}</p>
              </article>
            ))}
          </div>
        </section>

        {isOwner ? (
          <section className="owner-panel reveal">
            <div className="section-heading">
              <div>
                <span className="section-tag">Owner dashboard</span>
                <h3>Manage bookings, packages, and gallery content.</h3>
                <p className="section-copy">The owner sees live bookings plus editable package and gallery records in one place.</p>
              </div>
            </div>
            <div className="owner-grid">
              <div className="card owner-card">
                <h4>Bookings</h4>
                <div className="owner-list">
                  {ownerData.bookings.map((item) => (
                    <div className="owner-row" key={item.id}>
                      <div>
                        <strong>{item.packageTitle}</strong>
                        <p>{item.customerName} · {item.travelDate} · {item.members} members · {item.vehicle}</p>
                      </div>
                      <span>{item.status}</span>
                    </div>
                  ))}
                </div>
              </div>

              <form className="card owner-card stack" onSubmit={handlePackageSubmit}>
                <h4>{editingPackageId ? 'Update package' : 'Add package'}</h4>
                <div className="two-col">
                  <label>Title<input value={packageForm.title} onChange={(event) => setPackageForm({ ...packageForm, title: event.target.value })} /></label>
                  <label>Location<input value={packageForm.location} onChange={(event) => setPackageForm({ ...packageForm, location: event.target.value })} /></label>
                </div>
                <div className="two-col">
                  <label>Duration<input value={packageForm.duration} onChange={(event) => setPackageForm({ ...packageForm, duration: event.target.value })} /></label>
                  <label>Price<input type="number" value={packageForm.price} onChange={(event) => setPackageForm({ ...packageForm, price: event.target.value })} /></label>
                </div>
                <label>Image URL<input value={packageForm.image} onChange={(event) => setPackageForm({ ...packageForm, image: event.target.value })} /></label>
                <label>Description<textarea rows="3" value={packageForm.description} onChange={(event) => setPackageForm({ ...packageForm, description: event.target.value })} /></label>
                <label>Highlights<textarea rows="4" value={packageForm.highlights} onChange={(event) => setPackageForm({ ...packageForm, highlights: event.target.value })} /></label>
                <button className="primary-btn" disabled={loading} type="submit">{editingPackageId ? 'Save package' : 'Add package'}</button>
                {editingPackageId ? <button className="ghost-btn" type="button" onClick={() => { setPackageForm(emptyPackage); setEditingPackageId(null); }}>Cancel edit</button> : null}
                <div className="owner-list compact">
                  {publicData.packages.map((item) => (
                    <div className="owner-row" key={item.id}>
                      <span>{item.title}</span>
                      <div className="inline-actions">
                        <button type="button" onClick={() => startPackageEdit(item)}>Edit</button>
                        <button type="button" onClick={() => deletePackage(item.id)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </form>

              <form className="card owner-card stack" onSubmit={handleGallerySubmit}>
                <h4>{editingGalleryId ? 'Update gallery item' : 'Add gallery image'}</h4>
                <label>Title<input value={galleryForm.title} onChange={(event) => setGalleryForm({ ...galleryForm, title: event.target.value })} /></label>
                <label>Image URL<input value={galleryForm.image} onChange={(event) => setGalleryForm({ ...galleryForm, image: event.target.value })} /></label>
                <label>Caption<textarea rows="4" value={galleryForm.caption} onChange={(event) => setGalleryForm({ ...galleryForm, caption: event.target.value })} /></label>
                <button className="primary-btn" disabled={loading} type="submit">{editingGalleryId ? 'Save image' : 'Add image'}</button>
                {editingGalleryId ? <button className="ghost-btn" type="button" onClick={() => { setGalleryForm(emptyGalleryItem); setEditingGalleryId(null); }}>Cancel edit</button> : null}
                <div className="owner-list compact">
                  {publicData.gallery.map((item) => (
                    <div className="owner-row" key={item.id}>
                      <span>{item.title}</span>
                      <div className="inline-actions">
                        <button type="button" onClick={() => startGalleryEdit(item)}>Edit</button>
                        <button type="button" onClick={() => deleteGalleryItem(item.id)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

export default App;
