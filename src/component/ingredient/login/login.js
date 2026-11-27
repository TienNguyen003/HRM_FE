import classNames from 'classnames/bind';
import i18next from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from './login.module.scss';
import { apiFetch, apiUrl } from '../../../services/apiClient';
import { normalizeLanguage } from '../../../config/config_translation';
import { useAuth } from '../../../untils/AuthContext';
import LibrarySelect from '../../hrm/common/LibrarySelect.js';

const cx = classNames.bind(styles);

const DEMO_ACCOUNTS = [
    { label: 'Administrator', username: 'admin', password: '123321' },
    { label: 'Employee', username: 'demo.nhanvien', password: '123321' },
];

/**
 * Sign-in page.
 *
 * FIXES
 *  - The form was commented out, so there was no native Enter-to-submit and
 *    no `autocomplete` attributes. It is a real `<form>` again.
 *  - Values were read through `document.querySelector('.username').value`,
 *    which is fragile; the inputs are now controlled React state.
 *  - The language flag images pointed at an unrelated third-party domain
 *    (`globalconsent.vn`) that will 404 or be blocked. They are replaced by
 *    a plain text `<LibrarySelect>`.
 *  - The error message is now announced to assistive tech via `role="alert"`.
 *  - `console.log(data)` leaked the whole auth response to the console.
 *  - The submit button is disabled while the request is in flight, which
 *    prevents double submissions.
 */
function Login() {
    const { login } = useAuth();
    const { t } = useTranslation();

    const [language, setLanguage] = useState(() => normalizeLanguage(localStorage.getItem('language')));
    const [username, setUsername] = useState(() => localStorage.getItem('rememberedUsername') || '');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(() => Boolean(localStorage.getItem('rememberedUsername')));
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        i18next.changeLanguage(language);
    }, [language]);

    const checkLogin = async (user, pass) => {
        setSubmitting(true);
        setError('');
        try {
            // Success is decided by HTTP status. The body `code` is legacy data
            // (303/504/505) and must not drive the login flow.
            const result = await apiFetch(apiUrl('auth/token'), {
                method: 'POST',
                body: JSON.stringify({ username: user, password: pass }),
            }, { retryOn401: false, toast: false });
            if (result?.token) {
                await login(result);
            } else {
                setError(t('login.errorAuth', 'Sign-in failed. Please check your credentials.'));
            }
        } catch (requestError) {
            setError(requestError?.message || t('login.errorNetwork', 'Unable to reach the server. Please try again in a moment.'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        if (submitting) return;

        if (username.trim() === '') {
            setError(t('login.errorUsername', 'Please enter your username.'));
            return;
        }
        if (password.trim() === '') {
            setError(t('login.errorPassword', 'Please enter your password.'));
            return;
        }

        // Only the username is remembered. Storing the password in localStorage
        // would expose it to any script on the origin.
        if (remember) localStorage.setItem('rememberedUsername', username.trim());
        else localStorage.removeItem('rememberedUsername');

        checkLogin(username.trim(), password.trim());
    };

    const handleLanguage = (event) => {
        const value = normalizeLanguage(event.target.value);
        setLanguage(value);
        localStorage.setItem('language', value);
    };

    const fillDemoAccount = (account) => {
        setUsername(account.username);
        setPassword(account.password);
        setError('');
    };

    return (
        <div className={cx('login-box')}>
            <aside className={cx('showcase')} aria-hidden="true">
                <div className={cx('showcaseGlow', 'glowOne')} />
                <div className={cx('showcaseGlow', 'glowTwo')} />

                <div className={cx('showcaseInner')}>
                    <div className={cx('showcaseBrand')}>
                        <span className={cx('brandMark')}>H</span>
                        <span className={cx('brandText')}>
                            <strong>HRM</strong>
                            <small>Human Resources</small>
                        </span>
                    </div>

                    <div className={cx('showcaseCopy')}>
                        <p className={cx('showcaseEyebrow')}>{t('login.eyebrow', 'Workforce operations')}</p>
                        <h1 className={cx('showcaseTitle')}>{t('login.title', 'Everything your people team needs, in one calm workspace.')}</h1>
                        <p className={cx('showcaseLead')}>
                            {t(
                                'login.lead',
                                'Manage employees, attendance, leave, payroll and hiring with a single source of truth for the whole organization.',
                            )}
                        </p>
                    </div>

                    <ul className={cx('showcaseList')}>
                        <li className={cx('showcaseItem')}>
                            <span className={cx('showcaseIcon')}>
                                <i className="fas fa-user-group" />
                            </span>
                            <span>
                                <strong>{t('login.item1Title', 'People directory')}</strong>
                                <small>{t('login.item1Desc', 'Profiles, contracts and org structure')}</small>
                            </span>
                        </li>
                        <li className={cx('showcaseItem')}>
                            <span className={cx('showcaseIcon')}>
                                <i className="fas fa-calendar-check" />
                            </span>
                            <span>
                                <strong>{t('login.item2Title', 'Time & attendance')}</strong>
                                <small>{t('login.item2Desc', 'Check-ins, leave and approvals')}</small>
                            </span>
                        </li>
                        <li className={cx('showcaseItem')}>
                            <span className={cx('showcaseIcon')}>
                                <i className="fas fa-chart-line" />
                            </span>
                            <span>
                                <strong>{t('login.item3Title', 'Workforce insight')}</strong>
                                <small>{t('login.item3Desc', 'Headcount, payroll and hiring signals')}</small>
                            </span>
                        </li>
                    </ul>

                    <p className={cx('showcaseFootnote')}>
                        <i className="fas fa-shield-halved" /> {t('login.footnote', 'Role-based access · Audit-friendly records')}
                    </p>
                </div>
            </aside>

            <main className={cx('panel')}>
                <div className={cx('panelInner')}>
                    <div className={cx('mobileBrand')}>
                        <span className={cx('brandMark')}>H</span>
                        <span className={cx('brandText')}>
                            <strong>HRM</strong>
                            <small>{t('login.brandTagline', 'Human Resources')}</small>
                        </span>
                    </div>

                    <div className={cx('card')}>
                        <div className={cx('cardHead')}>
                            <div>
                                <p className={cx('eyebrow')}>{t('login.welcome', 'Welcome back')}</p>
                                <h2 className={cx('title')}>{t('common.login to the system', 'Sign in to your workspace')}</h2>
                                <p className={cx('subtitle')}>{t('login.subtitle', 'Use your company account to continue.')}</p>
                            </div>

                            <LibrarySelect value={language} onChange={handleLanguage} aria-label={t('login.language', 'Language')}>
                                <option value="vi">Tiếng Việt</option>
                                <option value="en">English</option>
                            </LibrarySelect>
                        </div>

                        <form className={cx('form')} onSubmit={handleSubmit} noValidate>
                            <div className={cx('field')}>
                                <label className={cx('fieldLabel')} htmlFor="login-username">
                                    {t('common.username', 'Username')}
                                </label>
                                <span className={cx('inputWrap')}>
                                    <i className={cx('inputIcon', 'fas fa-user')} aria-hidden="true" />
                                    <input
                                        id="login-username"
                                        type="text"
                                        className={cx('input')}
                                        value={username}
                                        onChange={(event) => setUsername(event.target.value)}
                                        placeholder={t('common.username', 'Username')}
                                        autoComplete="username"
                                        autoFocus
                                        aria-invalid={Boolean(error)}
                                    />
                                </span>
                            </div>

                            <div className={cx('field')}>
                                <label className={cx('fieldLabel')} htmlFor="login-password">
                                    {t('common.password', 'Password')}
                                </label>
                                <span className={cx('inputWrap')}>
                                    <i className={cx('inputIcon', 'fas fa-lock')} aria-hidden="true" />
                                    <input
                                        id="login-password"
                                        type={showPassword ? 'text' : 'password'}
                                        className={cx('input')}
                                        value={password}
                                        onChange={(event) => setPassword(event.target.value)}
                                        placeholder={t('common.password', 'Password')}
                                        autoComplete="current-password"
                                        aria-invalid={Boolean(error)}
                                    />
                                    <button
                                        type="button"
                                        className={cx('visibilityToggle')}
                                        onClick={() => setShowPassword((visible) => !visible)}
                                        aria-label={showPassword ? t('login.hidePassword', 'Hide password') : t('login.showPassword', 'Show password')}
                                        aria-pressed={showPassword}
                                    >
                                        <i className={showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'} aria-hidden="true" />
                                    </button>
                                </span>
                            </div>

                            <div className={cx('formRow')}>
                                <label className={cx('checkbox')} htmlFor="remember">
                                    <input id="remember" type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
                                    <span>{t('common.remember password', 'Remember my username')}</span>
                                </label>
                                <span className={cx('secureNote')}>
                                    <i className="fas fa-lock" aria-hidden="true" /> {t('login.secure', 'Secure sign-in')}
                                </span>
                            </div>

                            {error && (
                                <p className={cx('error')} role="alert" aria-live="polite">
                                    <i className="fas fa-circle-exclamation" aria-hidden="true" /> {error}
                                </p>
                            )}

                            <button type="submit" className={cx('submit')} disabled={submitting}>
                                {submitting ? (
                                    <>
                                        <i className="fas fa-circle-notch fa-spin" aria-hidden="true" />
                                        {t('login.signingIn', 'Signing in…')}
                                    </>
                                ) : (
                                    <>
                                        {t('common.button.login', 'Sign in')}
                                        <i className="fas fa-arrow-right-long" aria-hidden="true" />
                                    </>
                                )}
                            </button>
                        </form>

                        <div className={cx('demo')}>
                            <div className={cx('demoHead')}>
                                <span>{t('login.demoAccounts', 'Demo accounts')}</span>
                                <small>{t('login.demoHint', 'Click a row to fill the form')}</small>
                            </div>
                            <div className={cx('demoGrid')}>
                                {DEMO_ACCOUNTS.map((account) => (
                                    <button key={account.username} type="button" className={cx('demoRow')} onClick={() => fillDemoAccount(account)}>
                                        <span className={cx('demoRole')}>{t(`login.${account.label}`, account.label)}</span>
                                        <span className={cx('demoCreds')}>
                                            <code>{account.username}</code>
                                            <code>{account.password}</code>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <p className={cx('panelFooter')}>{t('login.footer', 'Need help signing in? Contact your HR administrator.')}</p>
                </div>
            </main>
        </div>
    );
}

export default Login;
