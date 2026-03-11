import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { signInWithPopup, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink } from 'firebase/auth';
import { auth, googleProvider } from '../config/firebase';
import { BriefcaseMedical, LogIn, Mail, ArrowLeft } from 'lucide-react';
import './SignIn.css';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

const SignIn = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  const from = location.state?.from?.pathname || '/';

  const createUserDocument = async (user) => {
    console.log('Creating user document for:', user.email); // Debug log
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      console.log('User document exists:', userSnap.exists()); // Debug log

      // Only create if doesn't exist
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          email: user.email,
          displayName: user.displayName || '',
          photoURL: user.photoURL || '',
          cart: [],
          favorites: [],
          isAdmin: false,
          createdAt: new Date().toISOString(),
          lastLogin: new Date().toISOString(),
        });
        console.log('User document created successfully'); // Debug log
      } else {
        // ✅ Update lastLogin for existing users
        await setDoc(userRef, {
          lastLogin: new Date().toISOString()
        }, { merge: true });
        console.log('User lastLogin updated'); // Debug log
      }
    } catch (error) {
      console.error('Error creating user document:', error);
      console.error('Error details:', error.code, error.message); // More details
    }
  };

  const completeEmailSignIn = async (emailToUse) => {
    setLoading(true);
    setError('');

    try {
      console.log('Completing email sign-in for:', emailToUse); // Debug log
      const result = await signInWithEmailLink(auth, emailToUse, window.location.href);
      console.log('Email sign-in successful:', result.user.email); // Debug log

      window.localStorage.removeItem('emailForSignIn');

      // ✅ Create user document if it doesn't exist
      await createUserDocument(result.user);

      navigate(from, { replace: true });
    } catch (error) {
      console.error('Error completing email sign-in:', error);
      if (error.code === 'auth/invalid-action-code') {
        setError('This sign-in link has expired or already been used. Please request a new one.');
      } else if (error.code === 'auth/invalid-email') {
        setError('Invalid email address. Please try again.');
      } else {
        setError('Failed to complete sign-in. Please try again.');
      }
      setLoading(false);
      setShowEmailForm(true);
    }
  };

  // Check if user is completing email link sign-in
  useEffect(() => {
    if (isSignInWithEmailLink(auth, window.location.href)) {
      let email = window.localStorage.getItem('emailForSignIn');

      if (!email) {
        // If email not in localStorage, show input form
        setShowEmailForm(true);
        setError('Please enter your email address to complete sign-in');
      } else {
        completeEmailSignIn(email);
      }
    }
  }, []); // Empty dependency array is fine here

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError('');

    try {
      console.log('Starting Google sign-in'); // Debug log

      // ✅ Force account selection prompt
      googleProvider.setCustomParameters({
        prompt: 'select_account'
      });

      const result = await signInWithPopup(auth, googleProvider);
      console.log('Google sign-in successful:', result.user.email); // Debug log

      // ✅ Create user document if it doesn't exist
      await createUserDocument(result.user);

      navigate(from, { replace: true });
    } catch (error) {
      console.error('Error signing in with Google:', error);
      console.error('Error details:', error.code, error.message); // More details
      setError('Failed to sign in. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSignIn = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      setError('Please enter your email address');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    // If this is being called from the email link completion flow
    if (isSignInWithEmailLink(auth, window.location.href)) {
      completeEmailSignIn(email);
      return;
    }

    setLoading(true);
    setError('');

    const actionCodeSettings = {
      url: `${window.location.origin}/signin`,
      handleCodeInApp: true,
    };

    try {
      await sendSignInLinkToEmail(auth, email, actionCodeSettings);
      window.localStorage.setItem('emailForSignIn', email);
      setEmailSent(true);
    } catch (error) {
      console.error('Error sending email link:', error);
      if (error.code === 'auth/invalid-email') {
        setError('Please enter a valid email address');
      } else if (error.code === 'auth/quota-exceeded') {
        setError('Too many requests. Please try again later.');
      } else {
        setError('Failed to send sign-in link. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBackToOptions = () => {
    setShowEmailForm(false);
    setEmailSent(false);
    setEmail('');
    setError('');
  };

  return (
    <div className="signin-page">
      <div className="signin-container">
        <div className="signin-left">
          <div className="signin-branding">
            <div className="brand-logo">
              <BriefcaseMedical size={48} strokeWidth={2} />
            </div>
            <h1>SRI SARATHAA AGENCIES</h1>
            <p>Streamline your medical supply procurement with confidence</p>
          </div>

          <div className="signin-features">
            <div className="feature-signin">
              <div className="feature-icon-signin">💊</div>
              <div>
                <h3>Extensive Medical Catalog</h3>
                <p>Instant access to a wide range of medicines and surgical equipment</p>
              </div>
            </div>
            <div className="feature-signin">
              <div className="feature-icon-signin">📦</div>
              <div>
                <h3>Real-Time Stock Insights</h3>
                <p>View live inventory, batch details, and expiry dates before ordering</p>
              </div>
            </div>
            <div className="feature-signin">
              <div className="feature-icon-signin">🛡️</div>
              <div>
                <h3>Seamless Bulk Ordering</h3>
                <p>Place orders efficiently with flexible payments and automated invoicing</p>
              </div>
            </div>
          </div>
        </div>

        <div className="signin-right">
          <div className="signin-card">
            {!showEmailForm ? (
              <>
                <div className="signin-header">
                  <h2>Welcome Back</h2>
                  <p>Sign in to continue shopping and access your account</p>
                </div>

                {error && (
                  <div className="error-message">
                    <span>{error}</span>
                  </div>
                )}

                <div className="signin-methods">
                  <button
                    className="signin-btn google-btn"
                    onClick={handleGoogleSignIn}
                    disabled={googleLoading}
                  >
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M19.6 10.227c0-.709-.064-1.39-.182-2.045H10v3.868h5.382a4.6 4.6 0 01-1.996 3.018v2.51h3.232c1.891-1.742 2.982-4.305 2.982-7.35z" fill="#4285F4" />
                      <path d="M10 20c2.7 0 4.964-.895 6.618-2.423l-3.232-2.509c-.895.6-2.04.955-3.386.955-2.605 0-4.81-1.76-5.595-4.123H1.064v2.59A9.996 9.996 0 0010 20z" fill="#34A853" />
                      <path d="M4.405 11.9c-.2-.6-.314-1.24-.314-1.9 0-.66.114-1.3.314-1.9V5.51H1.064A9.996 9.996 0 000 10c0 1.614.386 3.14 1.064 4.49l3.34-2.59z" fill="#FBBC05" />
                      <path d="M10 3.977c1.468 0 2.786.505 3.823 1.496l2.868-2.868C14.959.99 12.695 0 10 0 6.09 0 2.71 2.24 1.064 5.51l3.34 2.59C5.19 5.736 7.395 3.977 10 3.977z" fill="#EA4335" />
                    </svg>
                    {googleLoading ? 'Signing in...' : 'Continue with Google'}
                  </button>

                  <div className="divider">
                    <span>Or</span>
                  </div>

                  <button
                    className="signin-btn email-btn"
                    onClick={() => setShowEmailForm(true)}
                    disabled={googleLoading}
                  >
                    <Mail size={20} />
                    Continue with Email
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  className="back-button"
                  onClick={handleBackToOptions}
                  disabled={loading}
                >
                  <ArrowLeft size={20} />
                  Back
                </button>

                <div className="signin-header">
                  <h2>{emailSent ? 'Check Your Email' : 'Sign In with Email'}</h2>
                  <p>
                    {emailSent
                      ? 'We sent a sign-in link to your email address'
                      : 'We\'ll send you a magic link for a password-free sign in'}
                  </p>
                </div>

                {error && (
                  <div className="error-message">
                    <span>{error}</span>
                  </div>
                )}

                {emailSent ? (
                  <div className="email-sent-confirmation">
                    <div className="email-sent-icon">
                      <Mail size={48} />
                    </div>
                    <h3>Email Sent!</h3>
                    <p>We sent a sign-in link to:</p>
                    <p className="sent-email">{email}</p>
                    <p className="email-instructions">
                      Click the link in the email to complete your sign-in.
                      The link will expire in 1 hour.
                    </p>
                    <p className="email-instructions-note">
                      <strong>Note:</strong> Please open the link in the same browser where you requested it,
                      or you'll need to re-enter your email address.
                    </p>
                    <button
                      className="resend-btn"
                      onClick={handleEmailSignIn}
                      disabled={loading}
                    >
                      {loading ? 'Resending...' : 'Resend Email'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleEmailSignIn} className="email-form">
                    <div className="form-group">
                      <label htmlFor="email">Email Address</label>
                      <input
                        type="email"
                        id="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        disabled={loading}
                        autoFocus
                      />
                      {isSignInWithEmailLink(auth, window.location.href) && (
                        <small style={{ color: 'var(--color-text-light)', marginTop: '4px', display: 'block' }}>
                          Enter the email address you used to request the sign-in link
                        </small>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="signin-btn primary-btn"
                      disabled={loading}
                    >
                      {loading ? (isSignInWithEmailLink(auth, window.location.href) ? 'Signing in...' : 'Sending...') : (isSignInWithEmailLink(auth, window.location.href) ? 'Complete Sign In' : 'Send Sign-In Link')}
                    </button>
                  </form>
                )}
              </>
            )}

            <div className="signin-footer">
              <p>
                By signing in, you agree to our Terms of Service and Privacy Policy
              </p>
            </div>
          </div>

          <div className="signin-help">
            <p>Need help? <a href="mailto:productsscarlet@gmail.com">Contact Support</a></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignIn;
