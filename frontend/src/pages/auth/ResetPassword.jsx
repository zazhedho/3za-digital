import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import authService from '../../services/authService'
import { getErrorMessage } from '../../services/api'
import { isPasswordValid, passwordRequirements, passwordStrength, passwordStrengthLabel, validatePassword } from '../../utils/passwordValidation'
import AuthLayout from './AuthLayout'

const ResetPassword = () => {
  const [params] = useSearchParams()
  const [token, setToken] = useState(params.get('token') || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState('')
  const [resetFailed, setResetFailed] = useState(false)
  const [success, setSuccess] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    if (success) document.getElementById('auth-title')?.focus()
  }, [success])

  const validation = validatePassword(password)
  const strength = passwordStrength(validation)
  const passwordMatches = confirmPassword && password === confirmPassword

  const submit = async (event) => {
    event.preventDefault()
    setResetFailed(false)
    setFormError('')
    const errors = {}
    if (!token.trim()) errors.token = 'Enter your reset token.'
    if (!isPasswordValid(validation)) errors.password = 'Choose a password that meets every requirement.'
    if (!confirmPassword) errors.confirmPassword = 'Confirm your new password.'
    else if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.'
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setLoading(true)
    try {
      await authService.resetPassword(token, password)
      setSuccess(true)
      setResetFailed(false)
      setFormError('')
      toast.success('Password reset successful')
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to reset password')
      setResetFailed(true)
      setFormError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={success ? 'Password updated.' : resetFailed ? 'Password not updated.' : 'Reset your password.'}
      description={success ? 'Your password has been reset. Sign in with the new password.' : resetFailed ? 'We couldn’t complete this reset. Review the message below and try again.' : 'Choose a new password for your 3ZA Digital account.'}
      actionLabel="Sign in"
      actionTo="/login"
    >
      {success ? (
        <div className="auth-success-state" role="status">
          <div className="auth-state-icon" aria-hidden="true"><i className="bi bi-check2-circle"></i></div>
          <Link className="btn btn-primary auth-success-link" to="/login">Continue to sign in</Link>
        </div>
      ) : (
        <>
        {formError && (
          <div className="auth-message auth-message-error" role="alert">
            <p>{formError}</p>
            {resetFailed && <span>The reset token may be invalid or expired. <Link to="/forgot-password">Request a new reset link</Link>.</span>}
          </div>
        )}
        <form className="auth-form" noValidate onSubmit={submit} onChange={() => {
          if (formError) setFormError('')
          if (resetFailed) setResetFailed(false)
        }} aria-busy={loading}>
          <label className="auth-field">
            <span>Reset Token</span>
            <div className="auth-input">
              <i className="bi bi-ticket-perforated"></i>
              <input
                value={token}
                onChange={(event) => {
                  setToken(event.target.value)
                  setFieldErrors((current) => ({ ...current, token: '' }))
                }}
                placeholder="Enter your reset token"
                aria-invalid={Boolean(fieldErrors.token)}
                aria-describedby={fieldErrors.token ? 'reset-token-error' : undefined}
              />
            </div>
            {fieldErrors.token && <span className="auth-field-error" id="reset-token-error">{fieldErrors.token}</span>}
          </label>

          <label className="auth-field">
            <span>New Password</span>
            <div className="auth-input">
              <i className="bi bi-lock"></i>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setFieldErrors((current) => ({ ...current, password: '' }))
                }}
                placeholder="Create new password"
                autoComplete="new-password"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'reset-password-error' : undefined}
              />
              <button type="button" className="auth-input-action" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
              </button>
            </div>
            {fieldErrors.password && <span className="auth-field-error" id="reset-password-error">{fieldErrors.password}</span>}
          </label>

          {password && (
            <div className="password-validation-card">
              <div className="password-meter-row">
                <div className="password-meter" role="progressbar" aria-label={`Password strength: ${passwordStrengthLabel(strength)}`} aria-valuemin="0" aria-valuemax="5" aria-valuenow={strength}>
                  <span style={{ width: `${(strength / 5) * 100}%` }}></span>
                </div>
                <strong>{passwordStrengthLabel(strength)}</strong>
              </div>
              <div className="password-requirements">
                {passwordRequirements.map(([key, label]) => (
                  <span className={validation[key] ? 'valid' : ''} key={key}>
                    <i className={`bi ${validation[key] ? 'bi-check-circle-fill' : 'bi-circle'}`}></i>{label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <label className="auth-field">
            <span>Confirm New Password</span>
            <div className="auth-input">
              <i className="bi bi-shield-lock"></i>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value)
                  setFieldErrors((current) => ({ ...current, confirmPassword: '' }))
                }}
                placeholder="Confirm new password"
                autoComplete="new-password"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? 'reset-confirm-password-error' : undefined}
              />
            </div>
            {fieldErrors.confirmPassword && <span className="auth-field-error" id="reset-confirm-password-error">{fieldErrors.confirmPassword}</span>}
          </label>

          {confirmPassword && !fieldErrors.confirmPassword && (
            <div className={`password-match-note ${passwordMatches ? 'valid' : ''}`} aria-live="polite">
              <i className={`bi ${passwordMatches ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill'}`}></i>
              {passwordMatches ? 'Passwords match' : 'Passwords do not match'}
            </div>
          )}

          <button type="submit" className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 mt-2" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                <span>Saving...</span>
              </>
            ) : (
              'Reset Password'
            )}
          </button>
        </form>
        </>
      )}
    </AuthLayout>
  )
}

export default ResetPassword
