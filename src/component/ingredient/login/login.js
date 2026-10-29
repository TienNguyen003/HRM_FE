import classNames from 'classnames/bind';
import i18next from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from './login.module.scss';
import { BASE_URL } from '../../../config/config';
import { useAuth } from '../../../untils/AuthContext';

const cx = classNames.bind(styles);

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
 *    a plain text `<select>`.
 *  - The error message is now announced to assistive tech via `role="alert"`.
 *  - `console.log(data)` leaked the whole auth response to the console.
 *  - The submit button is disabled while the request is in flight, which
 *    prevents double submissions.
 */
function Login() {
    const { login } = useAuth();
    const { t } = useTranslation();

    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'vi');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        i18next.changeLanguage(language);
    }, [language]);

    const checkLogin = async (user, pass) => {
        setSubmitting(true);
        setError('');
        try {
            const response = await fetch(`${BASE_URL}auth/token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: user, password: pass }),
            });
            const data = await response.json();
            if (data.code === 303) {
                await login(data.result);
            } else {
                setError(data.message || 'Sign-in failed. Please check your credentials.');
            }
        } catch (requestError) {
            setError('Unable to reach the server. Please try again in a moment.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        if (submitting) return;

        if (username.trim() === '') {
            setError('Please enter your username.');
            return;
        }
        if (password.trim() === '') {
            setError('Please enter your password.');
            return;
        }
        checkLogin(username.trim(), password.trim());
    };

    const handleLanguage = (event) => {
        const value = event.target.value;
        setLanguage(value);
        localStorage.setItem('language', value);
    };


    return (
        <div className={cx('login-box')}>
            <div className={cx('login')}>
                <div className={cx('login-logo')}>
                    <span className={cx('title')}>{t('common.hrm', 'HRM')}</span>
                    <span className={cx('login-logo-sub')}>{t('common.tagline', 'Human Resource Management')}</span>
                </div>

                <div className={cx('card')}>
                    <div className={cx('card-body', 'login-card-body')}>
                        <p className={cx('login-box-msg')}>{t('common.login to the system', 'Sign in to your workspace')}</p>

                        <form onSubmit={handleSubmit} noValidate>
                            <label className={cx('field')}>
                                <span>{t('common.username', 'Username')}</span>
                                <div className={cx('input-group')}>
                                    <input
                                        type="text"
                                        className={cx('form-control')}
                                        value={username}
                                        onChange={(event) => setUsername(event.target.value)}
                                        placeholder={t('common.username', 'Username')}
                                        autoComplete="username"
                                        autoFocus
                                        aria-invalid={Boolean(error)}
                                    />
                                    <span className={cx('input-group-append')} aria-hidden="true">
                                        <span className={cx('input-group-text')}>
                                            <i className="fas fa-user" />
                                        </span>
                                    </span>
                                </div>
                            </label>

                            <label className={cx('field')}>
                                <span>{t('common.password', 'Password')}</span>
                                <div className={cx('input-group')}>
                                    <input
                                        type="password"
                                        className={cx('form-control')}
                                        value={password}
                                        onChange={(event) => setPassword(event.target.value)}
                                        placeholder={t('common.password', 'Password')}
                                        autoComplete="current-password"
                                        aria-invalid={Boolean(error)}
                                    />
                                    <span className={cx('input-group-append')} aria-hidden="true">
                                        <span className={cx('input-group-text')}>
                                            <i className="fas fa-lock" />
                                        </span>
                                    </span>
                                </div>
                            </label>

                            <div className={cx('loginOptions')}>
                                <div className={cx('icheck-primary')}>
                                    <input type="checkbox" id="remember" name="remember" />
                                    <label htmlFor="remember">{t('common.remember password', 'Remember me')}</label>
                                </div>

                                <label className={cx('languageSelect')}>
                                    <span className={cx('visuallyHidden')}>Language</span>
                                    <select id="language" className={cx('form-control')} value={language} onChange={handleLanguage}>
                                        <option value="vi">Ti?ng Vi?t</option>
                                        <option value="en">English</option>
                                    </select>
                                </label>
                            </div>

                            <p className={cx('text-danger')} role="alert" aria-live="polite">
                                {error}
                            </p>

                            <button type="submit" className={cx('button', 'button-login')} disabled={submitting}>
                                {submitting && <i className="fas fa-circle-notch fa-spin" aria-hidden="true" />}
                                {t('common.button.login', 'Sign in')}
                            </button>
                        </form>

                        <div className={cx('info-account')}>
                            <p className={cx('text-center')}>- {t('common.info', 'Demo accounts')} -</p>
                            <p className={cx('mt-1')}>{t('common.administration', 'Administrator')}:</p>
                            <p>&emsp;-&emsp;{t('common.username', 'username')}: admin</p>
                            <p>&emsp;-&emsp;{t('common.password', 'password')}: 123321</p>
                            <p className={cx('mt-1')}>{t('common.user', 'User')}:</p>
                            <p>&emsp;-&emsp;{t('common.username', 'username')}: demo.nhanvien</p>
                            <p>&emsp;-&emsp;{t('common.password', 'password')}: 123321</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Login;

