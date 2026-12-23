import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import authService from '../../services/authService'
import { getErrorMessage } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { getGoogleClientId, renderGoogleIdentityButton } from '../../utils/googleIdentity'
import { isPasswordValid, passwordRequirements, passwordStrength, passwordStrengthLabel, validatePassword } from '../../utils/passwordValidation'
import AuthLayout from './AuthLayout'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const maxNameLength = 100
const normalizeEmailInput = (value) => value.trim().toLowerCase()
const normalizeNameInput = (value) => value.trim().replace(/\s+/g, ' ')
const sanitizePhoneInput = (value) => {
  const trimmed = value.trim()
  const prefix = trimmed.startsWith('+') ? '+' : ''
  return prefix + trimmed.replace(/[^\d]/g, '')
}
const isValidPhone = (value) => /^\+?\d{9,15}$/.test(value)

const Register = () => {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm_password: '', phone: '', otp_code: '' })
  const [status, setStatus] = useState({ enabled: true, otp_enabled: false, otp_cooldown: 60 })
  const [statusLoading, setStatusLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [otpLoading, setOtpLoading] = useState(false)
  const [otpStep, setOtpStep] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [otpDigits, setOtpDigits] = useState(Array(6).fill(''))
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const googleButtonRef = useRef(null)
  const otpInputRefs = useRef([])
  const { register, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const googleClientId = getGoogleClientId()
  const validation = validatePassword(form.password)
  const strength = passwordStrength(validation)
  const passwordMatches = form.confirm_password && form.password === form.confirm_password

  const rejectForm = (message) => {
    setFormError(message)
    return false
  }

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: '' }))
  }

  useEffect(() => {
    let timer
    if (countdown > 0) {
      timer = setInterval(() => {
        setCountdown((current) => {
          if (current <= 1) {
            localStorage.removeItem('3za_otp_expiry')
            return 0
          }
          return current - 1
        })
      }, 1000)
    }
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [countdown])

  useEffect(() => {
    let mounted = true
    
    // Restore countdown from localStorage
    const expiry = localStorage.getItem('3za_otp_expiry')
    if (expiry) {
      const remaining = Math.ceil((parseInt(expiry, 10) - Date.now()) / 1000)
      if (remaining > 0) {
        setCountdown(remaining)
        setOtpStep(true) // If there's an active timer, user should be in OTP step
      } else {
        localStorage.removeItem('3za_otp_expiry')
      }
    }

    authService.registerStatus()
      .then((response) => {
        if (mounted) setStatus({ enabled: true, otp_enabled: false, otp_cooldown: 60, ...(response.data.data || {}) })
      })
      .catch((error) => toast.error(getErrorMessage(error, 'Failed to load registration settings')))
      .finally(() => {
        if (mounted) setStatusLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const handleGoogleCredential = useCallback(async (credential) => {
    if (!credential) {
      toast.error('Google credential is missing')
      return
    }
    setLoading(true)
    const result = await loginWithGoogle(credential)
    setLoading(false)
    if (!result.success) {
      toast.error(result.error)
      return
    }
    toast.success('Signed in with Google')
    const canViewDashboard = result.user?.role === 'superadmin' || (result.permissions || []).some(
      (permission) => permission.resource === 'dashboard' && permission.action === 'view',
    )
    navigate(canViewDashboard ? '/dashboard' : '/profile', { replace: true })
  }, [loginWithGoogle, navigate])

  useEffect(() => {
    if (otpStep || !status.enabled || !googleClientId || !googleButtonRef.current) return undefined
    return renderGoogleIdentityButton({
      element: googleButtonRef.current,
      clientId: googleClientId,
      onCredential: handleGoogleCredential,
      text: 'signup_with',
    })
  }, [googleClientId, handleGoogleCredential, otpStep, status.enabled])

  const validateRegistrationDetails = () => {
    if (!status.enabled) {
      return rejectForm('Registration is disabled')
    }
    const name = normalizeNameInput(form.name)
    const errors = {}
    if (name.length < 3 || name.length > maxNameLength) {
      errors.name = 'Name must contain 3 to 100 characters.'
    }
    if (!emailPattern.test(form.email)) {
      errors.email = 'Enter a valid email address.'
    }
    if (!isValidPhone(form.phone)) {
      errors.phone = 'Phone must contain 9 to 15 digits.'
    }
    if (!isPasswordValid(validation)) {
      errors.password = 'Choose a password that meets every requirement.'
    }
    if (!form.confirm_password) errors.confirm_password = 'Confirm your password.'
    else if (form.password !== form.confirm_password) errors.confirm_password = 'Passwords do not match.'
    setFieldErrors(errors)
    if (Object.keys(errors).length) {
      setFormError('')
      return false
    }
    setFormError('')
    return true
  }

  const requestOTP = async () => {
    const email = normalizeEmailInput(form.email)
    const phone = sanitizePhoneInput(form.phone)
    
    if (!emailPattern.test(email)) {
      return rejectForm('Enter a valid email address')
    }
    if (!status.otp_enabled) {
      return rejectForm('Registration OTP is disabled')
    }
    setOtpLoading(true)
    try {
      await authService.sendRegisterOTP(email, phone)
      setForm((current) => ({ ...current, email, phone }))
      setFormError('')
      const cooldownSeconds = status.otp_cooldown || 60
      setCountdown(cooldownSeconds)
      localStorage.setItem('3za_otp_expiry', (Date.now() + cooldownSeconds * 1000).toString())
      toast.success('OTP sent')
      return true
    } catch (error) {
      const message = getErrorMessage(error, 'Failed to send OTP')
      setFormError(message)
      return false
    } finally {
      setOtpLoading(false)
    }
  }

  const submit = async (event) => {
    if (event) event.preventDefault()
    if (otpStep && !form.email) {
      setOtpStep(false)
      setFormError('Re-enter your details to finish verification.')
      setFieldErrors({})
      setOtpDigits(Array(6).fill(''))
      setForm((current) => ({ ...current, otp_code: '' }))
      return
    }
    if (!validateRegistrationDetails()) return

    if (status.otp_enabled && !otpStep) {
      const sent = await requestOTP()
      if (sent) setOtpStep(true)
      return
    }

    if (status.otp_enabled && form.otp_code.length !== 6) {
      rejectForm('Enter the complete 6-digit verification code')
      return
    }

    setFormError('')
    setLoading(true)
    const payload = {
      ...form,
      name: normalizeNameInput(form.name),
      email: normalizeEmailInput(form.email),
      phone: sanitizePhoneInput(form.phone),
    }
    delete payload.confirm_password
    if (!status.otp_enabled || !payload.otp_code) delete payload.otp_code
    const result = await register(payload)
    setLoading(false)
    if (!result.success) {
      setFormError(result.error)
      return
    }
    localStorage.removeItem('3za_otp_expiry')
    toast.success('Account created')
    navigate('/login')
  }

  const updateOtpDigits = (nextDigits) => {
    setOtpDigits(nextDigits)
    setForm((current) => ({ ...current, otp_code: nextDigits.join('') }))
  }

  const handleOtpChange = (index, value) => {
    const cleanValue = value.replace(/\D/g, '')
    if (!cleanValue && value !== '') return

    const nextDigits = [...otpDigits]
    cleanValue.split('').slice(0, 6 - index).forEach((digit, offset) => {
      nextDigits[index + offset] = digit
    })
    if (!cleanValue) nextDigits[index] = ''
    updateOtpDigits(nextDigits)

    if (cleanValue && index + cleanValue.length < 6) {
      otpInputRefs.current[index + cleanValue.length]?.focus()
    }
  }

  const handleOtpKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !otpDigits[index] && index > 0) {
      event.preventDefault()
      const nextDigits = [...otpDigits]
      nextDigits[index - 1] = ''
      updateOtpDigits(nextDigits)
      otpInputRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      otpInputRefs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault()
      otpInputRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpPaste = (event) => {
    event.preventDefault()
    const pastedData = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pastedData) {
      const nextDigits = Array(6).fill('')
      pastedData.split('').forEach((digit, index) => { nextDigits[index] = digit })
      updateOtpDigits(nextDigits)
      const nextFocus = Math.min(pastedData.length, 5)
      otpInputRefs.current[nextFocus]?.focus()
    }
  }

  return (
    <AuthLayout
      title={otpStep ? 'Verify your email.' : 'Create a 3ZA Digital account.'}
      description={otpStep ? (form.email ? 'Enter the six-digit code sent to ' + form.email + '.' : 'Enter the six-digit code we emailed you.') : 'Use your email address to get started with 3ZA Digital.'}
      actionLabel="Sign in"
      actionTo="/login"
    >

        {!statusLoading && !status.enabled && (
          <div className="auth-alert" role="status">Public registration is currently disabled.</div>
        )}
        {formError && <div className="auth-message auth-message-error" role="alert">{formError}</div>}
        <form className="auth-form" noValidate onSubmit={submit} onChange={() => formError && setFormError('')} aria-busy={loading || otpLoading}>
          {!otpStep ? (
            <>
              <div className="auth-two-col">
                <label className="auth-field">
                  <span>Name</span>
                  <div className="auth-input">
                    <i className="bi bi-person"></i>
                    <input
                      value={form.name}
                      onBlur={() => setForm((current) => ({ ...current, name: normalizeNameInput(current.name) }))}
                      onChange={(event) => updateField('name', event.target.value.slice(0, maxNameLength))}
                      placeholder="Full name"
                      autoComplete="name"
                      maxLength={maxNameLength}
                      minLength="3"
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
                    />
                  </div>
                  {fieldErrors.name && <span className="auth-field-error" id="register-name-error">{fieldErrors.name}</span>}
                </label>
                <label className="auth-field">
                  <span>Phone</span>
                  <div className="auth-input">
                    <i className="bi bi-phone"></i>
                    <input
                      value={form.phone}
                      onChange={(event) => updateField('phone', sanitizePhoneInput(event.target.value))}
                      placeholder="628..."
                      autoComplete="tel"
                      inputMode="tel"
                      maxLength="16"
                      pattern="^\+?\d{9,15}$"
                      title="Phone must contain 9 to 15 digits"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? 'register-phone-error' : undefined}
                    />
                  </div>
                  {fieldErrors.phone && <span className="auth-field-error" id="register-phone-error">{fieldErrors.phone}</span>}
                </label>
              </div>

              <label className="auth-field">
                <span>Email</span>
                <div className="auth-input">
                  <i className="bi bi-envelope"></i>
                  <input
                    type="email"
                    value={form.email}
                    onBlur={() => setForm((current) => ({ ...current, email: normalizeEmailInput(current.email) }))}
                    onChange={(event) => updateField('email', event.target.value.replace(/\s/g, ''))}
                    placeholder="name@example.com"
                    autoComplete="email"
                    inputMode="email"
                    pattern="^[^\s@]+@[^\s@]+\.[^\s@]+$"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                  />
                </div>
                {fieldErrors.email && <span className="auth-field-error" id="register-email-error">{fieldErrors.email}</span>}
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input">
                  <i className="bi bi-lock"></i>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={(event) => updateField('password', event.target.value)}
                    placeholder="Create password"
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'register-password-error' : undefined}
                  />
                  <button type="button" className="auth-input-action" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
                {fieldErrors.password && <span className="auth-field-error" id="register-password-error">{fieldErrors.password}</span>}
              </label>

              {form.password && (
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
                <span>Confirm password</span>
                <div className="auth-input">
                  <i className="bi bi-shield-lock"></i>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={form.confirm_password}
                    onChange={(event) => updateField('confirm_password', event.target.value)}
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.confirm_password)}
                    aria-describedby={fieldErrors.confirm_password ? 'register-confirm-password-error' : undefined}
                  />
                  <button type="button" className="auth-input-action" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}>
                    <i className={`bi ${showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
                {fieldErrors.confirm_password && <span className="auth-field-error" id="register-confirm-password-error">{fieldErrors.confirm_password}</span>}
              </label>

              {form.confirm_password && !fieldErrors.confirm_password && (
                <div className={`password-match-note ${passwordMatches ? 'valid' : ''}`} aria-live="polite">
                  <i className={`bi ${passwordMatches ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill'}`}></i>
                  {passwordMatches ? 'Passwords match' : 'Passwords do not match'}
                </div>
              )}
            </>
          ) : (
            <div className="auth-otp-modern-container">
              <div className="otp-segmented-input" role="group" aria-label="Six-digit verification code" onPaste={handleOtpPaste}>
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => (otpInputRefs.current[i] = el)}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    maxLength={i === 0 ? 6 : 1}
                    autoFocus={i === 0}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    aria-label={`Verification code digit ${i + 1} of 6`}
                    className={digit ? 'has-value' : ''}
                  />
                ))}
              </div>

              <div className="otp-countdown-luxe">
                {countdown > 0 ? (
                  <div className="otp-timer-row">
                    <span className="timer-text">Resend available in</span>
                    <span className="timer-value">{String(Math.floor(countdown / 60)).padStart(2, '0')}:{String(countdown % 60).padStart(2, '0')}</span>
                  </div>
                ) : (
                  <button 
                    type="button" 
                    className="otp-resend-link" 
                    onClick={requestOTP} 
                    disabled={otpLoading}
                  >
                    {otpLoading ? 'Sending...' : "Didn't receive code? Resend"}
                  </button>
                )}
              </div>

              <div className="otp-change-email-row">
                <button 
                  type="button" 
                  className="btn btn-link btn-sm" 
                  onClick={() => {
                    setOtpStep(false)
                    setFormError('')
                    setOtpDigits(Array(6).fill(''))
                    setForm((current) => ({ ...current, otp_code: '' }))
                  }}
                >
                  Change email address
                </button>
              </div>
            </div>
          )}

          <div className="auth-submit-area">
            <button type="submit" className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2" disabled={loading || otpLoading || statusLoading || !status.enabled}>
              {loading || otpLoading ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                  <span>{otpLoading ? 'Processing...' : 'Loading...'}</span>
                </>
              ) : (
                otpStep ? 'Verify and Create Account' : 'Create account'
              )}
            </button>
          </div>
        </form>
        
        {!otpStep && googleClientId && status.enabled && (
          <div className="auth-google-options">
            <div className="auth-divider"><span>or continue with</span></div>
            <div className="google-auth-button" ref={googleButtonRef}></div>
          </div>
        )}
    </AuthLayout>
  )
}

export default Register
