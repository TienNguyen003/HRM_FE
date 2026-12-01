import { useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import { BANNER_IMAGES } from './publicImages';
import { PageHeroBanner, SectionHeading } from './PublicShell';
import styles from './public.module.scss';

const cx = classNames.bind(styles);

const CONTACTS = [
    { icon: 'fas fa-location-dot', key: 'contact.headquarters', lines: ['253 Nguyễn Văn Cừ, Phường 4, Quận 5', 'TP. Hồ Chí Minh, Việt Nam'] },
    { icon: 'fas fa-envelope', key: 'contact.emailTitle', lines: ['careers@northstar.io'], href: 'mailto:careers@northstar.io' },
    { icon: 'fas fa-phone', key: 'contact.phoneTitle', lines: ['+84 28 3800 0000'], href: 'tel:+842838000000' },
];

export default function ContactPage() {
    const { t } = useTranslation(['public', 'translation']);
    const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
    const [sent, setSent] = useState(false);

    const hours = [t('contact.hoursWeekdays'), t('contact.hoursWeekend')];
    const contactItems = [...CONTACTS, { icon: 'fas fa-clock', key: 'contact.hoursTitle', lines: hours }];

    const submit = (event) => {
        event.preventDefault();
        // Public contact form has no dedicated backend endpoint yet; the mailto
        // action keeps it functional without inventing a separate database.
        window.location.href = `mailto:careers@northstar.io?subject=${encodeURIComponent(form.subject || t('contact.defaultSubject'))}&body=${encodeURIComponent(`${form.message}\n\n${form.name} — ${form.email}`)}`;
        setSent(true);
    };

    return (
        <>
            {/* --------------------------------------------------- hero --- */}
            <section className={cx('contactHero')}>
                <PageHeroBanner image={BANNER_IMAGES.contact} />
                <div className={cx('container', 'contactHeroInner')}>
                    <nav className={cx('breadcrumb')} aria-label={t('nav.breadcrumbAria')}>
                        <Link to="/">{t('contact.home')}</Link><i className="fas fa-chevron-right" />
                        <span>{t('contact.contact')}</span>
                    </nav>
                    <span className={cx('contactHeroBadge')}><i className="fas fa-headset" aria-hidden="true" /> {t('contact.heroBadge')}</span>
                    <h1 className={cx('contactHeroTitle')}>{t('contact.title')}</h1>
                    <p className={cx('contactHeroText')}>{t('contact.subtitle')}</p>
                </div>
            </section>

            {/* -------------------------------------------------- form --- */}
            <section className={cx('section')}>
                <div className={cx('container', 'contactGrid')}>
                    <div>
                        <SectionHeading eyebrow={t('contact.infoEyebrow')} title={t('contact.headquarters')} />
                        <div className={cx('contactInfo')}>
                            {contactItems.map((item) => (
                                <div className={cx('contactItem')} key={item.key}>
                                    <span className={cx('contactIcon')}><i className={item.icon} aria-hidden="true" /></span>
                                    <div>
                                        <strong>{t(item.key)}</strong>
                                        {item.href
                                            ? <a href={item.href}>{item.lines[0]}</a>
                                            : <div className={cx('contactLines')}>{item.lines.map((line) => <span key={line}>{line}</span>)}</div>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <form className={cx('formCard')} onSubmit={submit}>
                        <SectionHeading eyebrow={t('contact.form.eyebrow')} title={t('contact.form.title')} />
                        <div className={cx('formGrid')}>
                            <Field id="contact-name" label={t('contact.form.name')} value={form.name} onChange={(name) => setForm({ ...form, name })} placeholder={t('contact.form.namePlaceholder')} />
                            <Field id="contact-email" label={t('contact.form.email')} type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} placeholder={t('contact.form.emailPlaceholder')} />
                        </div>
                        <div className={cx('formGrid', 'formSpaced')}>
                            <div className={cx('formField', 'formFull')}>
                                <label className={cx('formLabel')} htmlFor="subject">{t('contact.form.subject')}</label>
                                <input id="subject" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder={t('contact.form.subjectPlaceholder')} />
                            </div>
                            <div className={cx('formField', 'formFull')}>
                                <label className={cx('formLabel')} htmlFor="message">{t('contact.form.message')}</label>
                                <textarea id="message" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder={t('contact.form.messagePlaceholder')} required />
                            </div>
                        </div>
                        <div className={cx('formActions')}>
                            <button type="submit" className={cx('btnSubmit')}><i className="fas fa-paper-plane" aria-hidden="true" /> {t('contact.form.submit')}</button>
                            {sent && <span className={cx('formNotice')}>{t('contact.form.notice')}</span>}
                        </div>
                    </form>
                </div>
            </section>
        </>
    );
}

function Field({ id, label, type = 'text', value, onChange, placeholder }) {
    return (
        <div className={cx('formField')}>
            <label className={cx('formLabel')} htmlFor={id}>{label}</label>
            <input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
        </div>
    );
}
