import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  CheckCheck,
  CreditCard,
  FilePlus2,
  FolderCheck,
  Globe,
  LayoutDashboard,
  Linkedin,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
  X,
  Youtube
} from 'lucide-react';
import { isBackendConfigured, SITE_CONFIG } from '../../config/siteConfig';
import { useAuth } from '../../context/AuthContext';
import { getPortalHomeForRole } from '../../services/apiClient';
import { formatDateTime } from '../../utils/calculations';
import { AlertBanner, ToastStack, VerificationBadge } from '../ui/CommonUI';

const BrandMark: React.FC<{ darkText?: boolean }> = ({ darkText = true }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
    <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
      <rect width="36" height="36" rx="8" fill={darkText ? '#0F172A' : '#1D4ED8'} />
      <path d="M9 25V11h5v14H9zm7-8h11v4H16v-4zm5-6h6v4h-6v-4z" fill="#38BDF8" />
    </svg>
    <span style={{ color: darkText ? '#0F172A' : '#FFFFFF', fontWeight: 800, letterSpacing: '-0.02em' }}>
      {SITE_CONFIG.appName}
    </span>
  </span>
);

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand-logo" onClick={() => setMobileOpen(false)}>
            <BrandMark />
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/catalog" className="nav-link">
              Parametric Catalog
            </NavLink>
            <NavLink to="/how-it-works" className="nav-link">
              How It Works
            </NavLink>
            <NavLink to="/pricing" className="nav-link">
              Pricing
            </NavLink>
            <NavLink to="/about" className="nav-link">
              About
            </NavLink>
            <NavLink to="/contact" className="nav-link">
              Contact
            </NavLink>
          </nav>

          <div className="header-actions">
            {isAuthenticated && user ? (
              <>
                <Link to={getPortalHomeForRole(user.role)} className="btn btn-primary btn-sm">
                  Go to Portal
                </Link>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`mobile-drawer ${mobileOpen ? 'open' : ''}`}>
          <NavLink to="/catalog" className="nav-link" onClick={() => setMobileOpen(false)}>
            Parametric Catalog
          </NavLink>
          <NavLink to="/how-it-works" className="nav-link" onClick={() => setMobileOpen(false)}>
            How It Works
          </NavLink>
          <NavLink to="/pricing" className="nav-link" onClick={() => setMobileOpen(false)}>
            Pricing
          </NavLink>
          <NavLink to="/about" className="nav-link" onClick={() => setMobileOpen(false)}>
            About
          </NavLink>
          <NavLink to="/contact" className="nav-link" onClick={() => setMobileOpen(false)}>
            Contact & Support
          </NavLink>
          <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--border-light)' }} />
          {isAuthenticated && user ? (
            <>
              <Link
                to={getPortalHomeForRole(user.role)}
                className="btn btn-primary"
                onClick={() => setMobileOpen(false)}
              >
                Open {user.role} Portal
              </Link>
              <button type="button" className="btn btn-outline" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline" onClick={() => setMobileOpen(false)}>
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary" onClick={() => setMobileOpen(false)}>
                Create Free Account
              </Link>
            </>
          )}
        </div>
      </header>

      {!isBackendConfigured() && (
        <div className="container" style={{ marginTop: 14 }}>
          <AlertBanner type="warning">
            <strong>Setup Notice:</strong> <code>VITE_APPS_SCRIPT_URL</code> is not configured yet. Deploy{' '}
            <code>backend/Code.gs</code> as a Google Apps Script Web App and set{' '}
            <code>VITE_APPS_SCRIPT_URL</code> before live API calls.
          </AlertBanner>
        </div>
      )}

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className="container">
          <div className="grid-4" style={{ gap: 28 }}>
            <div>
              <BrandMark darkText={false} />
              <p className="text-sm" style={{ color: '#94A3B8', marginTop: 12 }}>
                Direct industrial OEM procurement platform eliminating 5–15% middleman markups through
                verified factory profiles, parametric filters, and audit-trailed bulk RFQs.
              </p>
            </div>

            <div>
              <h4>Platform</h4>
              <Link to="/catalog" className="footer-link">
                Parametric Part Catalog
              </Link>
              <Link to="/how-it-works" className="footer-link">
                How Bulk RFQs Work
              </Link>
              <Link to="/pricing" className="footer-link">
                Plans & Pricing
              </Link>
              <Link to="/register" className="footer-link">
                Register Buyer / OEM
              </Link>
            </div>

            <div>
              <h4>Company & Legal</h4>
              <Link to="/about" className="footer-link">
                Verification Standards
              </Link>
              <Link to="/faqs" className="footer-link">
                FAQs
              </Link>
              <Link to="/contact" className="footer-link">
                Contact & Support
              </Link>
              <Link to="/terms" className="footer-link">
                Terms & Conditions
              </Link>
              <Link to="/privacy" className="footer-link">
                Privacy Policy
              </Link>
              <Link to="/admin-login" className="footer-link">
                Administrator Console
              </Link>
            </div>

            <div>
              <h4>Connect</h4>
              <p className="text-xs" style={{ color: '#94A3B8' }}>
                Follow platform updates and supplier onboarding announcements.
              </p>
              <div className="social-row">
                <a
                  href={SITE_CONFIG.socialLinks.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="social-icon-btn"
                  aria-label="LinkedIn"
                >
                  <Linkedin size={16} />
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.twitterX}
                  target="_blank"
                  rel="noreferrer"
                  className="social-icon-btn"
                  aria-label="X"
                >
                  <Globe size={16} />
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.youtube}
                  target="_blank"
                  rel="noreferrer"
                  className="social-icon-btn"
                  aria-label="YouTube"
                >
                  <Youtube size={16} />
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="social-icon-btn"
                  aria-label="WhatsApp"
                >
                  <MessageSquare size={16} />
                </a>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 32,
              paddingTop: 18,
              borderTop: '1px solid #1E293B',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 12,
              fontSize: '0.8rem',
              color: '#94A3B8'
            }}
          >
            <span>© {new Date().getFullYear()} {SITE_CONFIG.appName}. All rights reserved.</span>
            <span>Construction · Machinery · Electrical Hardware</span>
          </div>
        </div>
      </footer>
      <ToastStack />
    </div>
  );
};

export const PortalLayout: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { user, organization, notifications, unreadCount, markNotificationRead, logout } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [isMobilePortal, setIsMobilePortal] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1024px)').matches : false
  );
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsMobilePortal(e.matches);
      if (!e.matches) setPortalMenuOpen(false);
    };
    setIsMobilePortal(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems =
    user?.role === 'ADMIN'
      ? [
          { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
          { to: '/admin/verifications', label: 'KYC Queue', icon: ShieldCheck },
          { to: '/admin/users', label: 'Users & RFQs', icon: Users },
          { to: '/admin/billing', label: 'Billing & Ledger', icon: CreditCard },
          { to: '/admin/automation', label: 'Automation & AI', icon: Activity },
          { to: '/admin/analytics', label: 'Growth & Audit', icon: BarChart3 }
        ]
      : user?.role === 'SUPPLIER'
      ? [
          { to: '/supplier/dashboard', label: 'Factory Dashboard', icon: LayoutDashboard },
          { to: '/supplier/catalog', label: 'Catalog & MOQ', icon: Boxes },
          { to: '/supplier/verification', label: 'Compliance Vault', icon: FolderCheck },
          { to: '/supplier/messages', label: 'Audit Messages', icon: MessageSquare },
          { to: '/supplier/settings', label: 'Profile & Billing', icon: Settings }
        ]
      : [
          { to: '/buyer/dashboard', label: 'Buyer Dashboard', icon: LayoutDashboard },
          { to: '/buyer/rfq/new', label: 'Bulk RFQ Builder', icon: FilePlus2 },
          { to: '/catalog', label: 'Browse OEM Parts', icon: Boxes },
          { to: '/buyer/messages', label: 'Audit Messages', icon: MessageSquare },
          { to: '/buyer/settings', label: 'Profile & Billing', icon: Settings }
        ];

  const showSidebarNav = !isMobilePortal || portalMenuOpen;

  return (
    <div className="portal-shell">
      <aside className="portal-sidebar" aria-label="Portal sidebar">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <Link to="/" style={{ textDecoration: 'none' }} onClick={() => setPortalMenuOpen(false)}>
            <BrandMark darkText={false} />
          </Link>
          {isMobilePortal && (
            <button
              type="button"
              aria-label="Toggle portal navigation"
              aria-expanded={portalMenuOpen}
              onClick={() => setPortalMenuOpen((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 44,
                minHeight: 44,
                background: 'rgba(255, 255, 255, 0.1)',
                color: '#FFFFFF',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer'
              }}
            >
              {portalMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}
        </div>

        {showSidebarNav && (
          <>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className="portal-nav-item"
                    onClick={() => setPortalMenuOpen(false)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div style={{ borderTop: '1px solid #334155', paddingTop: 14, width: '100%' }}>
              <div className="text-xs" style={{ color: '#94A3B8', marginBottom: 8 }}>
                Signed in as <strong style={{ color: '#FFFFFF' }}>{user?.fullName}</strong>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ width: '100%', background: 'transparent', color: '#E2E8F0', borderColor: '#475569' }}
                onClick={handleLogout}
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          </>
        )}
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{title}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
              <span className="text-xs text-muted">{organization?.orgName}</span>
              <VerificationBadge status={organization?.verificationStatus} />
              <span className="badge badge-info">Plan: {organization?.planTier || 'FREE'}</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/catalog" className="btn btn-outline btn-sm">
              Public Catalog
            </Link>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="Open notifications"
              aria-expanded={notifOpen}
              onClick={() => setNotifOpen((v) => !v)}
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span
                  className="badge badge-danger"
                  style={{ padding: '1px 6px', fontSize: '0.7rem', marginLeft: 2 }}
                >
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="card"
                style={{
                  position: 'fixed',
                  top: 72,
                  right: 14,
                  width: 'min(360px, calc(100vw - 28px))',
                  zIndex: 75,
                  boxShadow: 'var(--shadow-lg)',
                  background: 'rgba(255, 255, 255, 0.96)',
                  padding: 14
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong className="text-sm">Notifications</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => markNotificationRead()}
                    >
                      <CheckCheck size={14} /> Mark read
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label="Close notifications"
                      onClick={() => setNotifOpen(false)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-muted">No notifications yet.</p>
                ) : (
                  <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {notifications.map((n) => (
                      <div
                        key={n.notifId}
                        style={{
                          padding: 10,
                          borderRadius: 'var(--radius-sm)',
                          background: n.isRead === true || n.isRead === 'true' ? 'var(--bg-subtle)' : 'var(--brand-soft)',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <div className="text-xs" style={{ fontWeight: 700 }}>{n.title}</div>
                        <div className="text-xs text-muted" style={{ marginTop: 2 }}>{n.message}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                          <span className="text-xs text-muted">{formatDateTime(n.createdAt)}</span>
                          {n.linkPath && (
                            <Link
                              to={n.linkPath}
                              className="text-xs"
                              onClick={() => {
                                markNotificationRead(n.notifId);
                                setNotifOpen(false);
                              }}
                            >
                              Open →
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="portal-content">{children}</main>
      </div>
      <ToastStack />
    </div>
  );
};
