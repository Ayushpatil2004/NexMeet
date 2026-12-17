import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import PersonIcon from '@mui/icons-material/Person';
import LockIcon from '@mui/icons-material/Lock';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import BadgeIcon from '@mui/icons-material/Badge';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import Snackbar from '@mui/material/Snackbar';
import { AuthContext } from '../contexts/AuthContext';
import '../styles/authentication.css';

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export default function Authentication() {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");

  const [formState, setFormState] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [showLoginPassword, setShowLoginPassword] = React.useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Forgot-password state: null | 'email' | 'otp' | 'reset'
  const [forgotStep, setForgotStep] = React.useState(null);
  const [resetEmail, setResetEmail] = React.useState("");
  const [otpDigits, setOtpDigits] = React.useState(["", "", "", "", "", ""]);
  const [resendCooldown, setResendCooldown] = React.useState(0);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const otpInputRefs = React.useRef([]);

  const {
    handleRegister,
    handleLogin,
    handleGoogleAuth,
    handleForgotPassword,
    handleVerifyResetOtp,
    handleResetPassword,
    userData,
    authLoading
  } = React.useContext(AuthContext);
  const navigate = useNavigate();

  React.useEffect(() => {
    if (!authLoading && userData?.username && localStorage.getItem("token")?.trim()) {
      navigate("/home");
    }
  }, [authLoading, userData, navigate]);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  React.useEffect(() => {
    if (forgotStep === "otp") {
      setTimeout(() => otpInputRefs.current[0]?.focus(), 60);
    }
  }, [forgotStep]);

  const triggerGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setError("");
      setIsSubmitting(true);
      try {
        await handleGoogleAuth({ accessToken: tokenResponse.access_token });
      } catch (err) {
        setError(err?.response?.data?.message || "Google sign-in failed. Please try again.");
      } finally {
        setIsSubmitting(false);
      }
    },
    onError: () => {
      setError("Google sign-in was cancelled or failed.");
    }
  });

  const handleGoogleClick = () => {
    if (isSubmitting) return;
    setError("");
    if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
      setError("Google Sign-In is not configured yet. Add VITE_GOOGLE_CLIENT_ID in Frontend/.env.");
      return;
    }
    triggerGoogleLogin();
  };

  const resetForgotFlow = () => {
    setForgotStep(null);
    setResetEmail("");
    setOtpDigits(["", "", "", "", "", ""]);
    setNewPassword("");
    setConfirmPassword("");
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResendCooldown(0);
    setError("");
  };

  const handleAuth = async () => {
    if (isSubmitting) return;
    setError("");
    try {
      if (formState === 0) {
        if (!username.trim() || !password) {
          setError("Please enter username and password");
          return;
        }
        setIsSubmitting(true);
        await handleLogin(username.trim(), password);
      }
      if (formState === 1) {
        if (!name.trim() || !username.trim() || !email.trim() || !password) {
          setError("Please fill in all fields");
          return;
        }
        setIsSubmitting(true);
        const result = await handleRegister(name.trim(), username.trim(), email.trim(), password);
        setName("");
        setUsername("");
        setEmail("");
        setMessage(result);
        setOpen(true);
        setError("");
        setFormState(0);
        setPassword("");
        setShowRegisterPassword(false);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendResetCode = async () => {
    if (isSubmitting) return;
    setError("");
    if (!resetEmail.trim()) {
      setError("Please enter your registered email");
      return;
    }
    setIsSubmitting(true);
    try {
      const data = await handleForgotPassword(resetEmail.trim());
      if (data?.email) {
        setResetEmail(data.email);
      }
      setOtpDigits(["", "", "", "", "", ""]);
      setResendCooldown(30);
      setForgotStep("otp");
      setMessage(data?.message || "Verification code sent to your email");
      setOpen(true);
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to send verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpChange = (index, rawValue) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }

    // Handle multi-digit input (autofill or fast paste fallback)
    if (digitsOnly.length > 1) {
      const next = [...otpDigits];
      const start = digitsOnly.length >= 6 ? 0 : index;
      for (let i = 0; i < digitsOnly.length && start + i < 6; i++) {
        next[start + i] = digitsOnly[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(start + digitsOnly.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...otpDigits];
      if (next[index]) {
        next[index] = "";
        setOtpDigits(next);
        if (index > 0) {
          otpInputRefs.current[index - 1]?.focus();
        }
      } else if (index > 0) {
        next[index - 1] = "";
        setOtpDigits(next);
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (index, e) => {
    e.preventDefault();
    const pasted = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const next = [...otpDigits];
    const start = pasted.length >= 6 ? 0 : index;
    for (let i = 0; i < pasted.length && start + i < 6; i++) {
      next[start + i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(start + pasted.length - 1, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyOtpSubmit = async () => {
    if (isSubmitting) return;
    setError("");
    const otpCode = otpDigits.join("");
    if (otpCode.length !== 6) {
      setError("Please enter all 6 digits of the verification code");
      return;
    }
    setIsSubmitting(true);
    try {
      await handleVerifyResetOtp(resetEmail.trim(), otpCode);
      setForgotStep("reset");
    } catch (err) {
      setError(err?.response?.data?.message || "Invalid verification code");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async () => {
    if (isSubmitting) return;
    setError("");
    if (!newPassword || !confirmPassword) {
      setError("Please enter and confirm your new password");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setIsSubmitting(true);
    try {
      const data = await handleResetPassword(
        resetEmail.trim(),
        otpDigits.join(""),
        newPassword,
        confirmPassword
      );
      setMessage(data?.message || "Password updated! Please sign in.");
      setOpen(true);
      resetForgotFlow();
      setPassword("");
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to reset password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderPasswordBox = ({
    id,
    placeholder = "Password",
    value,
    onChange,
    showPassword,
    onToggleShow
  }) => (
    <div className="authInputBox authPasswordBox">
      <input
        type={showPassword ? "text" : "password"}
        id={id}
        name={id}
        placeholder={placeholder}
        value={value}
        required
        onChange={onChange}
      />
      <button
        type="button"
        className="authPasswordToggle"
        onClick={onToggleShow}
        aria-label={showPassword ? "Hide password" : "Show password"}
      >
        {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
      </button>
      <span className="authInputIcon authPasswordLock">
        <LockIcon fontSize="small" />
      </span>
    </div>
  );

  return (
    <div className="authPageContainer">
      <nav className="authTopNav">
        <Link to="/" className="authLogoLink">
          <img src="/logo_lg.png" alt="NexMeet" />
        </Link>
        <Link to="/" className="authBackLink">
          <ArrowBackRoundedIcon className="authBackIcon" fontSize="small" />
          <span>Back to Home</span>
        </Link>
      </nav>

      <div className="authMainWrapper">
        <div className={`authCard ${formState === 1 ? "active" : ""}`}>
          <div className="formBox login">
            {forgotStep === null ? (
              <form onSubmit={(e) => { e.preventDefault(); handleAuth(); }}>
                <h1>Login</h1>
                <p className="authFormSubtitle">Welcome back! Sign in to continue</p>
                <div className="authInputBox">
                  <input
                    type="text"
                    id="login-username"
                    name="username"
                    placeholder="Username or Email"
                    value={username}
                    autoFocus
                    required
                    onChange={(e) => { setUsername(e.target.value); }}
                  />
                  <span className="authInputIcon">
                    <PersonIcon fontSize="small" />
                  </span>
                </div>
                {renderPasswordBox({
                  id: "login-password",
                  value: password,
                  onChange: (e) => setPassword(e.target.value),
                  showPassword: showLoginPassword,
                  onToggleShow: () => setShowLoginPassword((prev) => !prev)
                })}
                <div className="authForgotRow">
                  <button
                    type="button"
                    className="authInlineLink"
                    onClick={() => {
                      setError("");
                      setForgotStep("email");
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                {error && formState === 0 ? <p className="authError">{error}</p> : null}
                <button type="submit" className="authSubmitBtn" disabled={isSubmitting}>
                  {isSubmitting ? "Signing in..." : "Login"}
                </button>
                <div className="authDivider">
                  <span>or</span>
                </div>
                <button
                  type="button"
                  className="authGoogleBtn"
                  onClick={handleGoogleClick}
                  disabled={isSubmitting}
                >
                  <GoogleMark />
                  <span>Continue with Google</span>
                </button>
              </form>
            ) : forgotStep === "email" ? (
              <form onSubmit={(e) => { e.preventDefault(); handleSendResetCode(); }}>
                <h1>Forgot Password</h1>
                <p className="authFormSubtitle">
                  Enter your registered email to receive a 6-digit code
                </p>
                <div className="authInputBox">
                  <input
                    type="email"
                    id="forgot-email"
                    name="email"
                    placeholder="Email address"
                    value={resetEmail}
                    autoFocus
                    required
                    onChange={(e) => setResetEmail(e.target.value)}
                  />
                  <span className="authInputIcon">
                    <EmailOutlinedIcon fontSize="small" />
                  </span>
                </div>
                {error ? <p className="authError">{error}</p> : null}
                <button type="submit" className="authSubmitBtn" disabled={isSubmitting}>
                  {isSubmitting ? "Sending code..." : "Send 6-Digit Code"}
                </button>
                <button
                  type="button"
                  className="authBackInlineBtn"
                  onClick={resetForgotFlow}
                  disabled={isSubmitting}
                >
                  Back to Login
                </button>
              </form>
            ) : forgotStep === "otp" ? (
              <form onSubmit={(e) => { e.preventDefault(); handleVerifyOtpSubmit(); }}>
                <h1>Verify Code</h1>
                <p className="authFormSubtitle">
                  Enter the 6-digit code sent to <strong>{resetEmail}</strong>
                </p>
                <div className="otpGrid" role="group" aria-label="6-digit verification code">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => { otpInputRefs.current[idx] = el; }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={idx === 0 ? 6 : 1}
                      className={`otpCell ${digit ? "filled" : ""}`}
                      aria-label={`Digit ${idx + 1}`}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={(e) => handleOtpPaste(idx, e)}
                    />
                  ))}
                </div>
                <div className="otpHelperRow">
                  <button
                    type="button"
                    className="authInlineLink"
                    disabled={resendCooldown > 0 || isSubmitting}
                    onClick={handleSendResetCode}
                  >
                    {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                  </button>
                  <button
                    type="button"
                    className="authInlineLink muted"
                    onClick={() => {
                      setError("");
                      setForgotStep("email");
                    }}
                  >
                    Change email
                  </button>
                </div>
                {error ? <p className="authError">{error}</p> : null}
                <button type="submit" className="authSubmitBtn" disabled={isSubmitting}>
                  {isSubmitting ? "Verifying..." : "Verify Code"}
                </button>
                <button
                  type="button"
                  className="authBackInlineBtn"
                  onClick={resetForgotFlow}
                  disabled={isSubmitting}
                >
                  Back to Login
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); handleResetPasswordSubmit(); }}>
                <h1>New Password</h1>
                <p className="authFormSubtitle">Create a new password for your account</p>
                {renderPasswordBox({
                  id: "reset-new-password",
                  placeholder: "New Password",
                  value: newPassword,
                  onChange: (e) => setNewPassword(e.target.value),
                  showPassword: showNewPassword,
                  onToggleShow: () => setShowNewPassword((prev) => !prev)
                })}
                {renderPasswordBox({
                  id: "reset-confirm-password",
                  placeholder: "Confirm Password",
                  value: confirmPassword,
                  onChange: (e) => setConfirmPassword(e.target.value),
                  showPassword: showConfirmPassword,
                  onToggleShow: () => setShowConfirmPassword((prev) => !prev)
                })}
                {error ? <p className="authError">{error}</p> : null}
                <button type="submit" className="authSubmitBtn" disabled={isSubmitting}>
                  {isSubmitting ? "Updating..." : "Update Password"}
                </button>
                <button
                  type="button"
                  className="authBackInlineBtn"
                  onClick={resetForgotFlow}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          <div className="formBox register">
            <form onSubmit={(e) => { e.preventDefault(); handleAuth(); }}>
              <h1>Registration</h1>
              <p className="authFormSubtitle">Create your NexMeet account to get started</p>
              <div className="authInputBox">
                <input
                  type="text"
                  id="register-fullname"
                  name="fullname"
                  placeholder="Full Name"
                  value={name}
                  required
                  onChange={(e) => { setName(e.target.value); }}
                />
                <span className="authInputIcon">
                  <BadgeIcon fontSize="small" />
                </span>
              </div>
              <div className="authInputBox">
                <input
                  type="text"
                  id="register-username"
                  name="username"
                  placeholder="Username"
                  value={username}
                  required
                  onChange={(e) => { setUsername(e.target.value); }}
                />
                <span className="authInputIcon">
                  <PersonIcon fontSize="small" />
                </span>
              </div>
              <div className="authInputBox">
                <input
                  type="email"
                  id="register-email"
                  name="email"
                  placeholder="Email"
                  value={email}
                  required
                  onChange={(e) => { setEmail(e.target.value); }}
                />
                <span className="authInputIcon">
                  <EmailOutlinedIcon fontSize="small" />
                </span>
              </div>
              {renderPasswordBox({
                id: "register-password",
                value: password,
                onChange: (e) => setPassword(e.target.value),
                showPassword: showRegisterPassword,
                onToggleShow: () => setShowRegisterPassword((prev) => !prev)
              })}
              {error && formState === 1 ? <p className="authError">{error}</p> : null}
              <button type="submit" className="authSubmitBtn" disabled={isSubmitting}>
                {isSubmitting ? "Creating account..." : "Register"}
              </button>
              <div className="authDivider">
                <span>or</span>
              </div>
              <button
                type="button"
                className="authGoogleBtn"
                onClick={handleGoogleClick}
                disabled={isSubmitting}
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>
            </form>
          </div>

          <div className="toggleBox">
            <div className="togglePanel toggleLeft">
              <div className="toggleVideoIcon" aria-hidden="true">
                <VideocamOutlinedIcon sx={{ fontSize: 52 }} />
              </div>
              <h1>Welcome to NexMeet</h1>
              <p className="toggleTagline">Connect - Meet - Collaborate</p>
              <p className="toggleSubtext">Don&apos;t have an account?</p>
              <button
                type="button"
                className="toggleOutlineBtn"
                disabled={isSubmitting}
                onClick={() => {
                  setFormState(1);
                  resetForgotFlow();
                  setShowLoginPassword(false);
                }}
              >
                Register
              </button>
            </div>
            <div className="togglePanel toggleRight">
              <div className="toggleVideoIcon" aria-hidden="true">
                <VideocamOutlinedIcon sx={{ fontSize: 52 }} />
              </div>
              <h1>Welcome Back!</h1>
              <p className="toggleTagline">Connect - Meet - Collaborate</p>
              <p className="toggleSubtext">Already have an account?</p>
              <button
                type="button"
                className="toggleOutlineBtn"
                disabled={isSubmitting}
                onClick={() => {
                  setFormState(0);
                  setError("");
                  setShowRegisterPassword(false);
                }}
              >
                Login
              </button>
            </div>
          </div>
        </div>
      </div>
      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={() => setOpen(false)}
        message={message}
      />
    </div>
  );
}
