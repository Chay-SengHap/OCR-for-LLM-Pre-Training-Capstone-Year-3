import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import api from '../../api.js';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';
import LanguageToggle from '../../components/LanguageToggle';
import './Login.css';

const Asterisk = ({ className }) => (
    <svg
        className={className}
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="butt"
    >
        <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
    </svg>
);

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

const Login = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { loginUser } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    const validate = () => {
        const errs = {};
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            errs.email = t('login.errors.email');
        }
        if (!password || password.length < 8) {
            errs.password = t('login.errors.password');
        }
        return errs;
    };

    const handleSubmit = async (ev) => {
        ev.preventDefault();
        const e = validate();
        setErrors(e);
        if (Object.keys(e).length > 0) return;

        setBusy(true);
        try {
            const { data } = await api.post('/auth/login', { email, password });
            loginUser(data.user);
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
            <div className="login-controls">
                <LanguageToggle />
                <ThemeToggle />
            </div>
            <main className="login-shell">
                <aside className="login-hero">
                    <div className="login-hero-top">
                        <span className="login-hero-badge">{t('login.badge')}</span>
                        <Asterisk className="mark" />
                    </div>
                    <div className="login-hero-content">
                        <p className="lead">{t('login.heroLead')}</p>
                        <h2>{t('login.heroTitle')}</h2>
                        <p className="hero-desc">
                            {t('login.heroDesc')}
                        </p>
                    </div>
                    <div className="login-hero-footer">
                        <span>{t('login.heroFooter')}</span>
                    </div>
                </aside>

                <section className="login-panel">
                    <form className="login-form" onSubmit={handleSubmit} noValidate>
                        <Asterisk className="mark" />
                        <h1>{t('login.title')}</h1>
                        <p className="sub">
                            {t('login.sub')}
                        </p>

                        <div className="login-field">
                            <label htmlFor="email">{t('login.emailLabel')}</label>
                            <input
                                id="email"
                                className="login-input"
                                type="email"
                                autoComplete="email"
                                placeholder="name@cadt.edu.kh"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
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
                                className="login-input pw"
                                type={show ? 'text' : 'password'}
                                autoComplete="current-password"
                                placeholder="••••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                aria-invalid={!!errors.password}
                                aria-describedby={errors.password ? 'pw-err' : undefined}
                            />
                            <button
                                type="button"
                                className="login-eye"
                                onClick={() => setShow(!show)}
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
