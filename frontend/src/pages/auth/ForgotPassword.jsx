import { useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import authService from '../../services/authService'
import { getErrorMessage } from '../../services/api'
import AuthLayout from './AuthLayout'

const ForgotPassword = () => {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState('')
  const [emailError, setEmailError] = useState('')

  useEffect(() => {
    if (sent) document.getElementById('auth-title')?.focus()
  }, [sent])

  const submit = async (event) => {
    event.preventDefault()
    if (!email.trim()) {
      setEmailError('Enter your email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError('Enter a valid email address.')
      return
    }
    setEmailError('')
    setFormError('')
    setLoading(true)
    try {
      await authService.forgotPassword(email)
      setSent(true)
      setFormError('')
      toast.success('Reset link sent')
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to send reset link')
      setFormError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your email.' : 'Forgot your password?'}
      description={sent ? 'If an account matches ' + email + ', a reset link is on the way.' : 'Enter your email address. We’ll send reset instructions if an account matches it.'}
      actionLabel="Sign in"
      actionTo="/login"
    >
        {sent ? (
          <div className="auth-success-state" role="status">
            <div className="auth-state-icon" aria-hidden="true">
              <i className="bi bi-envelope-check"></i>
            </div>
            <p>Check <strong>{email}</strong> for a password reset message.</p>
            <button type="button" className="auth-secondary-action" onClick={() => setSent(false)}>Use another email</button>
          </div>
        ) : (
          <form className="auth-form" noValidate onSubmit={submit} onChange={() => formError && setFormError('')} aria-busy={loading}>
            {formError && <div className="auth-message auth-message-error" role="alert">{formError}</div>}
            <label className="auth-field">
              <span>Email Address</span>
              <div className="auth-input">
                <i className="bi bi-envelope"></i>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setEmailError('')
                  }}
                  placeholder="name@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'forgot-email-error' : undefined}
                />
              </div>
              {emailError && <span className="auth-field-error" id="forgot-email-error">{emailError}</span>}
            </label>

            <button type="submit" className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 mt-2" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                  <span>Sending Link...</span>
                </>
              ) : (
                'Send Reset Link'
              )}
            </button>
          </form>
        )}

    </AuthLayout>
  )
}

export default ForgotPassword
