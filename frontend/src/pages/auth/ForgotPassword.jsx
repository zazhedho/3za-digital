import { useState } from 'react'
import { toast } from 'react-toastify'
import authService from '../../services/authService'
import { getErrorMessage } from '../../services/api'
import AuthLayout from './AuthLayout'

const ForgotPassword = () => {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      await authService.forgotPassword(email)
      setSent(true)
      setFormError('')
      toast.success('Reset link sent')
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to send reset link')
      setFormError(message)
      toast.error(message)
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
          <form className="auth-form" onSubmit={submit} onChange={() => formError && setFormError('')} aria-busy={loading}>
            {formError && <div className="auth-message auth-message-error" role="alert">{formError}</div>}
            <label className="auth-field">
              <span>Email Address</span>
              <div className="auth-input">
                <i className="bi bi-envelope"></i>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                />
              </div>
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
