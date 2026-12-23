import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import authService from '../../services/authService'
import { useAuth } from '../../contexts/AuthContext'
import { getGoogleClientId, renderGoogleIdentityButton } from '../../utils/googleIdentity'
import AuthLayout from './AuthLayout'

const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [registerEnabled, setRegisterEnabled] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState('')
  const googleButtonRef = useRef(null)
  const { login, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const googleClientId = getGoogleClientId()

  useEffect(() => {
    authService.registerStatus()
      .then((response) => setRegisterEnabled(Boolean(response.data.data?.enabled)))
      .catch(() => setRegisterEnabled(false))
  }, [])

  const redirectAfterLogin = useCallback((result) => {
    const canViewDashboard = result.user?.role === 'superadmin' || (result.permissions || []).some(
      (permission) => permission.resource === 'dashboard' && permission.action === 'view',
    )
    navigate(canViewDashboard ? '/dashboard' : '/profile', { replace: true })
  }, [navigate])

  const handleGoogleCredential = useCallback(async (credential) => {
    if (!credential) {
      setFormError('Google sign-in could not start. Try again or use your email and password.')
      return
    }
    setLoading(true)
    const result = await loginWithGoogle(credential)
    setLoading(false)
    if (!result.success) {
      setFormError(result.error)
      return
    }
    setFormError('')
    toast.success('Login successful')
    redirectAfterLogin(result)
  }, [loginWithGoogle, redirectAfterLogin])

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return undefined
    return renderGoogleIdentityButton({
      element: googleButtonRef.current,
      clientId: googleClientId,
      onCredential: handleGoogleCredential,
      text: 'signin_with',
    })
  }, [googleClientId, handleGoogleCredential])

  const submit = async (event) => {
    event.preventDefault()
    const errors = {}
    if (!form.email.trim()) errors.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Enter a valid email address.'
    if (!form.password) errors.password = 'Enter your password.'
    setFieldErrors(errors)
    setFormError('')
    if (Object.keys(errors).length) return

    setLoading(true)
    const result = await login(form.email, form.password)
    setLoading(false)

    if (!result.success) {
      setFormError(result.error)
      return
    }
    setFormError('')
    toast.success('Login successful')
    redirectAfterLogin(result)
  }

  return (
    <AuthLayout
      title="Sign in to 3ZA Digital."
      description="Manage your digital services, orders, and wallet from one account."
      actionLabel={registerEnabled ? 'Create account' : undefined}
      actionTo={registerEnabled ? '/register' : undefined}
    >
        {formError && <div className="auth-message auth-message-error" role="alert">{formError}</div>}
        <form className="auth-form" noValidate onSubmit={submit} onChange={() => formError && setFormError('')} aria-busy={loading}>
          <label className="auth-field">
            <span>Email</span>
            <div className="auth-input">
              <i className="bi bi-envelope"></i>
              <input
                type="email"
                value={form.email}
                onChange={(event) => {
                  setForm((current) => ({ ...current, email: event.target.value }))
                  setFieldErrors((current) => ({ ...current, email: '' }))
                }}
                placeholder="name@example.com"
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              />
            </div>
            {fieldErrors.email && <span className="auth-field-error" id="login-email-error">{fieldErrors.email}</span>}
          </label>

          <div className="auth-field">
            <div className="auth-field-head">
              <label htmlFor="login-password">Password</label>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>
            <div className="auth-input">
              <i className="bi bi-lock"></i>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(event) => {
                  setForm((current) => ({ ...current, password: event.target.value }))
                  setFieldErrors((current) => ({ ...current, password: '' }))
                }}
                placeholder="Enter password"
                autoComplete="current-password"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              />
              <button type="button" className="auth-input-action" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
              </button>
            </div>
            {fieldErrors.password && <span className="auth-field-error" id="login-password-error">{fieldErrors.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                <span>Signing in...</span>
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </form>

        {googleClientId && (
          <div className="auth-google-options">
            <div className="auth-divider"><span>or continue with</span></div>
            <div className="google-auth-button" ref={googleButtonRef}></div>
          </div>
        )}

    </AuthLayout>
  )
}

export default Login
