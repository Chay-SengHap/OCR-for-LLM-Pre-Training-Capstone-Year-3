import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import api from '../../api.js';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import './Login.css';


const Eye = ({ off }) => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        {off && <path d="M4 4l16 16" />}
    </svg>
);

const KHMER_SAMPLE_TEXT = "ក ខ គ ឃ ង ច ឆ ជ ឈ ញ";

const TypingKhmerText = ({ text = KHMER_SAMPLE_TEXT }) => {
    const [displayedText, setDisplayedText] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        let timer;
        if (!isDeleting && displayedText.length < text.length) {
            timer = setTimeout(() => {
                setDisplayedText(text.slice(0, displayedText.length + 1));
            }, 120);
        } else if (!isDeleting && displayedText.length === text.length) {
            timer = setTimeout(() => {
                setIsDeleting(true);
            }, 2400);
        } else if (isDeleting && displayedText.length > 0) {
            timer = setTimeout(() => {
                setDisplayedText(text.slice(0, displayedText.length - 1));
            }, 60);
        } else if (isDeleting && displayedText.length === 0) {
            timer = setTimeout(() => {
                setIsDeleting(false);
            }, 600);
        }
        return () => clearTimeout(timer);
    }, [displayedText, isDeleting, text]);

    return (
        <span className="ocr-sample-text" aria-label={text}>
            <span aria-hidden="true">{displayedText}</span>
            <span className="ocr-cursor" aria-hidden="true" />
        </span>
    );
};

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { t } = useTranslation();
    const { loginUser } = useAuth();
    const formRef = useRef(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    // Start with readOnly=true on load so the browser does NOT force-fill credentials into the inputs
    const [isReadOnly, setIsReadOnly] = useState(true);

    // Ensure inputs are completely empty upon loading or returning after logout
    useEffect(() => {
        setIsReadOnly(true);
        setEmail('');
        setPassword('');
        setShow(false);
        setErrors({});
        if (formRef.current) {
            formRef.current.reset();
        }
    }, [location.key]);

    // Unlock inputs as soon as the user interacts (clicks or focuses), enabling browser autofill on demand
    const handleInteraction = () => {
        if (isReadOnly) {
            setIsReadOnly(false);
        }
    };

    const validate = (em = email, pw = password) => {
        const errs = {};
        if (!/^\S+@\S+\.\S+$/.test(em)) {
            errs.email = t('login.errors.email');
        }
        if (!pw || pw.length < 8) {
            errs.password = t('login.errors.password');
        }
        return errs;
    };

    const handleSubmit = async (ev) => {
        ev.preventDefault();
        const currentEmail = (email || formRef.current?.elements?.email?.value || '').trim();
        const currentPassword = password || formRef.current?.elements?.password?.value || '';

        const e = validate(currentEmail, currentPassword);
        setErrors(e);
        if (Object.keys(e).length > 0) return;

        setBusy(true);
        try {
            const { data } = await api.post('/auth/login', { email: currentEmail, password: currentPassword });
            loginUser(data.user);
            setIsReadOnly(true);
            setEmail('');
            setPassword('');
            setShow(false);
            setErrors({});
            if (formRef.current) {
                formRef.current.reset();
            }
            toast.success(t('login.errors.welcomeBack', { name: data.user.firstName }));

            // Route based on user role
            const role = data.user?.role?.toUpperCase();
            if (role === 'ADMIN') {
                navigate('/admin');
            } else if (role === 'ANNOTATOR') {
                navigate('/annotator');
            } else {
                navigate('/');
            }
        } catch (err) {
            // err.response exists when the server replied with 4xx/5xx
            const msg = err.response?.data?.message || t('login.errors.serverError');
            toast.error(msg);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-back-nav">
                <button
                    type="button"
                    className="login-back-btn"
                    onClick={() => navigate('/')}
                    title={t('common.back', 'Back')}
                    aria-label={t('common.back', 'Back')}
                >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>{t('common.back', 'Back')}</span>
                </button>
            </div>

            <div className="login-controls">
                <LanguageToggle />
                <ThemeToggle />
            </div>
            <main className="login-shell">
                <aside className="login-hero">
                    <div className="login-hero-header">
                        <div className="login-brand-tag">
                            <span className="login-brand-dot"></span>
                            <span>{t('login.badge')}</span>
                        </div>
                    </div>

                    <div className="login-hero-body">
                        {/* Distinct OCR subject matter visual: bounding box / ground-truth text scanner representation */}
                        <div className="ocr-preview-motif" aria-hidden="true">
                            <div className="ocr-corner top-left"></div>
                            <div className="ocr-corner top-right"></div>
                            <div className="ocr-corner bottom-left"></div>
                            <div className="ocr-corner bottom-right"></div>
                            <div className="ocr-scan-line"></div>
                            <div className="ocr-target-row">
                                <span className="ocr-label-pill">OCR Ground Truth</span>
                                <TypingKhmerText />
                            </div>
                        </div>

                        <h2>{t('login.heroTitle')}</h2>
                        <p className="hero-desc">{t('login.heroDesc')}</p>
                    </div>

                    <div className="login-hero-footer">
                        <span>{t('login.heroFooter')}</span>
                    </div>
                </aside>

                <section className="login-panel">
                    <form ref={formRef} className="login-form" onSubmit={handleSubmit} noValidate>
                        <header className="login-form-header">
                            <h1>{t('login.title')}</h1>
                            <p className="sub">{t('login.sub')}</p>
                        </header>

                        <div className="login-field">
                            <label htmlFor="email">{t('login.emailLabel')}</label>
                            <input
                                id="email"
                                name="email"
                                className="login-input"
                                type="email"
                                autoComplete="email"
                                readOnly={isReadOnly}
                                onFocus={handleInteraction}
                                onMouseDown={handleInteraction}
                                onTouchStart={handleInteraction}
                                placeholder="name@cadt.edu.kh"
                                value={email}
                                onChange={(e) => {
                                    setIsReadOnly(false);
                                    setEmail(e.target.value);
                                }}
                                aria-invalid={!!errors.email}
                                aria-describedby={errors.email ? 'email-err' : undefined}
                            />
                        </div>
                        {errors.email && (
                            <p className="login-err" id="email-err" role="alert">
                                {errors.email}
                            </p>
                        )}

                        <div className="login-field">
                            <label htmlFor="password">{t('login.passwordLabel')}</label>
                            <input
                                id="password"
                                name="password"
                                className="login-input pw"
                                type={show ? 'text' : 'password'}
                                autoComplete="current-password"
                                readOnly={isReadOnly}
                                onFocus={handleInteraction}
                                onMouseDown={handleInteraction}
                                onTouchStart={handleInteraction}
                                placeholder="••••••••••"
                                value={password}
                                onChange={(e) => {
                                    setIsReadOnly(false);
                                    setPassword(e.target.value);
                                }}
                                aria-invalid={!!errors.password}
                                aria-describedby={errors.password ? 'pw-err' : undefined}
                            />
                            <button
                                type="button"
                                className="login-eye"
                                onClick={() => setShow(!show)}
                                disabled={!password}
                                aria-label={show ? t('login.hidePassword') : t('login.showPassword')}
                                aria-pressed={show}
                            >
                                <Eye off={show} />
                            </button>
                        </div>
                        {errors.password && (
                            <p className="login-err" id="pw-err" role="alert">
                                {errors.password}
                            </p>
                        )}

                        <button className="login-cta" type="submit" disabled={busy}>
                            {busy ? t('login.submittingBtn') : t('login.submitBtn')}
                        </button>
                    </form>
                </section>
            </main>
        </div>
    );
};

export default Login;
