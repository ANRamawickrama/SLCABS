import { useState } from 'react';

export default function Navbar({ session, profile, onLogout }) {
  const [open, setOpen] = useState(false);

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <a className="brand" href="#home">
          <img src="/logo.png" alt="Sunset Tours" className="brand-logo" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div className="brand-text">
            <span className="brand-name">SLCABS</span>
            <small className="brand-sub">Tour • Travel • Explore</small>
          </div>
        </a>

        <button className="nav-toggle" aria-label="Open menu" onClick={() => setOpen(!open)}>
          <span className="hamburger" />
        </button>

        <div className={`nav-links ${open ? 'open' : ''}`}>
          <a href="#packages" onClick={() => setOpen(false)}>Packages</a>
          <a href="#gallery" onClick={() => setOpen(false)}>Gallery</a>
          <a href="#reviews" onClick={() => setOpen(false)}>Reviews</a>
          {!session ? (
            <a href="#auth" className="cta" onClick={() => setOpen(false)}>Sign in</a>
          ) : (
            <>
              <span className="nav-welcome">Hi, {profile?.name}</span>
              <button className="ghost-btn" onClick={() => { setOpen(false); onLogout?.(); }}>Logout</button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
