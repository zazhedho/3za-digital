import { Link } from 'react-router-dom'

const AuthLayout = ({ title, description, actionLabel, actionTo, children }) => (
  <main className="auth-screen">
    <header className="auth-topbar">
      <Link className="auth-wordmark" to="/login" aria-label="3ZA Digital">
        <span className="auth-wordmark-mark">3ZA</span>
        <span className="auth-wordmark-name">Digital</span>
      </Link>
      {actionLabel && actionTo && (
        <nav className="auth-topbar-nav" aria-label="Account navigation">
          <Link to={actionTo}>{actionLabel}</Link>
        </nav>
      )}
    </header>

    <div className="auth-layout-grid">
      <section className="auth-intro" aria-labelledby="auth-title">
        <h1 className="auth-title" id="auth-title" tabIndex={-1}>{title}</h1>
        <span className="auth-accent-rule" aria-hidden="true"></span>
        <p className="auth-description">{description}</p>
      </section>

      <section className="auth-form-column" aria-label="Account access">
        <div className="auth-form-content">{children}</div>
      </section>
    </div>
  </main>
)

export default AuthLayout
