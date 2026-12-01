import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames/bind';

import routes from '../../config/routes';
import { publicApiService } from '../../services/publicApiService';
import { BANNER_IMAGES } from './publicImages';
import { ErrorBlock, LoadingBlock, PageHeroBanner } from './PublicShell';
import styles from './public.module.scss';

const cx = classNames.bind(styles);

const EMPTY_FORM = {
    fullName: '',
    email: '',
    phone: '',
    currentPosition: '',
    experienceYears: '',
    coverLetter: '',
    portfolioUrl: '',
};

const validate = (form, file, t) => {
    const errors = {};
    if (!form.fullName.trim()) errors.fullName = t('apply.validation.fullNameRequired');
    if (!form.email.trim()) errors.email = t('apply.validation.emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = t('apply.validation.emailInvalid');
    if (!form.phone.trim()) errors.phone = t('apply.validation.phoneRequired');
    else if (!/^[0-9+\s().-]{8,20}$/.test(form.phone.trim())) errors.phone = t('apply.validation.phoneInvalid');
    if (!form.currentPosition.trim()) errors.currentPosition = t('apply.validation.currentPositionRequired');
    if (form.experienceYears === '' || Number(form.experienceYears) < 0 || Number(form.experienceYears) > 60) errors.experienceYears = t('apply.validation.experienceInvalid');
    if (!file) errors.cv = t('apply.validation.cvRequired');
    else if (!/\.(pdf|doc|docx)$/i.test(file.name)) errors.cv = t('apply.validation.cvFormat');
    else if (file.size > 10 * 1024 * 1024) errors.cv = t('apply.validation.cvSize');
    if (form.portfolioUrl && !/^https?:\/\//i.test(form.portfolioUrl.trim())) errors.portfolioUrl = t('apply.validation.portfolioUrl');
    return errors;
};

export default function ApplyPage() {
    const { t } = useTranslation(['public', 'translation']);
    const { slug } = useParams();
    const navigate = useNavigate();
    const fileInputRef = useRef(null);
    const [job, setJob] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [cvFile, setCvFile] = useState(null);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        let active = true;
        setLoading(true);
        setLoadError('');
        publicApiService.getJobBySlug(slug)
            .then((data) => { if (active) setJob(data); })
            .catch((error) => { if (active) setLoadError(error?.message || t('apply.loadError')); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [slug, t]);

    const setField = (key, value) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: undefined }));
    };

    const handleSubmit = useCallback(async (event) => {
        event.preventDefault();
        if (submitting) return;
        const nextErrors = validate(form, cvFile, t);
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) {
            setSubmitError(t('apply.validation.checkFields'));
            return;
        }
        if (!job) return;
        setSubmitting(true);
        setSubmitError('');
        try {
            await publicApiService.apply(slug, form, cvFile);
            setSuccess(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (error) {
            if (error.code === 'DUPLICATE_APPLICATION') {
                setSubmitError(error.message);
            } else {
                setSubmitError(error?.message || t('apply.submitError'));
            }
        } finally {
            setSubmitting(false);
        }
    }, [form, cvFile, job, slug, submitting, t]);

    if (loading) return <section className={cx('section')}><div className={cx('container')}><LoadingBlock rows={5} /></div></section>;
    if (loadError) return <section className={cx('section')}><div className={cx('container')}><ErrorBlock description={loadError} onRetry={() => navigate(0)} /></div></section>;
    if (!job) return <section className={cx('section')}><div className={cx('container')}><ErrorBlock title={t('apply.cannotApplyTitle')} description={t('apply.cannotApplyDescription')} /></div></section>;

    if (success) {
        return (
            <section className={cx('section')}>
                <div className={cx('container')}>
                    <div className={cx('successCard')} role="status">
                        <span className={cx('successIcon')}><i className="fas fa-check" aria-hidden="true" /></span>
                        <h2>{t('apply.successTitle')}</h2>
                        <p>
                            {t('apply.successBodyStart')} <strong>{job.title}</strong> {t('apply.successBodyMiddle')}
                            {' '}{t('apply.successBodyEnd')} <strong>{form.email}</strong>
                            {' '}{t('apply.successBodyTail')}
                        </p>
                        <div className={cx('heroActions', 'successActions')}>
                            <Link className={cx('btnPrimary')} to={routes.careers}>{t('apply.viewOtherJobs')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
                            <Link className={cx('btnGhost')} to={routes.home}>{t('apply.backHome')}</Link>
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <>
            <section className={cx('applyHero')}>
                <PageHeroBanner image={BANNER_IMAGES.apply} />
                <div className={cx('container', 'applyHeroInner')}>
                    <nav className={cx('breadcrumb')} aria-label={t('apply.breadcrumb')}>
                        <Link to={routes.home}>{t('apply.breadcrumbHome')}</Link><i className="fas fa-chevron-right" />
                        <Link to={routes.careers}>{t('apply.breadcrumbCareers')}</Link><i className="fas fa-chevron-right" />
                        <Link to={routes.jobDetail.replace(':slug', job.slug)}>{job.title}</Link><i className="fas fa-chevron-right" />
                        <span>{t('apply.breadcrumbApply')}</span>
                    </nav>
                    <span className={cx('applyHeroBadge')}><i className="fas fa-paper-plane" aria-hidden="true" /> {t('apply.heroBadge')}</span>
                    <h1 className={cx('applyHeroTitle')}>{t('apply.title', { title: job.title })}</h1>
                    <p className={cx('applyHeroText')}>{t('apply.subtitle')}</p>
                </div>
            </section>

            <section className={cx('section')}>
                <div className={cx('container', 'applyLayout')}>
                    <form className={cx('formCard')} onSubmit={handleSubmit} noValidate>
                        <div className={cx('formGrid')}>
                            <Field label={t('apply.fullName')} required error={errors.fullName} value={form.fullName} onChange={(value) => setField('fullName', value)} placeholder={t('apply.fullNamePlaceholder')} />
                            <Field label={t('apply.email')} required type="email" error={errors.email} value={form.email} onChange={(value) => setField('email', value)} placeholder="you@example.com" />
                            <Field label={t('apply.phone')} required error={errors.phone} value={form.phone} onChange={(value) => setField('phone', value)} placeholder={t('apply.phonePlaceholder')} />
                            <Field label={t('apply.currentPosition')} required error={errors.currentPosition} value={form.currentPosition} onChange={(value) => setField('currentPosition', value)} placeholder={t('apply.currentPositionPlaceholder')} />
                            <Field label={t('apply.experienceYears')} required type="number" error={errors.experienceYears} value={form.experienceYears} onChange={(value) => setField('experienceYears', value)} placeholder="3" min="0" max="60" />
                            <Field label={t('apply.portfolio')} error={errors.portfolioUrl} value={form.portfolioUrl} onChange={(value) => setField('portfolioUrl', value)} placeholder="https://linkedin.com/in/..." />
                        </div>

                        <div className={cx('formGrid', 'formSpaced')}>
                            <div className={cx('formField', 'formFull', errors.cv && 'fieldInvalid')}>
                                <span className={cx('formLabel')}>{t('apply.cvLabel')} <span className={cx('req')}>*</span></span>
                                {cvFile ? (
                                    <div className={cx('fileSelected')}>
                                        <i className="fas fa-file-circle-check" aria-hidden="true" />
                                        <span>{cvFile.name}</span>
                                        <button type="button" onClick={() => { setCvFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} aria-label={t('apply.removeFile')}><i className="fas fa-xmark" /></button>
                                    </div>
                                ) : (
                                    <label className={cx('fileDrop')}>
                                        <i className="fas fa-cloud-arrow-up" aria-hidden="true" />
                                        <strong>{t('apply.fileDropHint')}</strong>
                                        <span>{t('apply.fileDropTypes')}</span>
                                        <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => { setCvFile(event.target.files?.[0] || null); setErrors((current) => ({ ...current, cv: undefined })); }} />
                                    </label>
                                )}
                                {errors.cv && <small className={cx('formError')}>{errors.cv}</small>}
                            </div>
                            <div className={cx('formField', 'formFull')}>
                                <label className={cx('formLabel')} htmlFor="coverLetter">{t('apply.coverLetter')}</label>
                                <textarea id="coverLetter" value={form.coverLetter} onChange={(event) => setField('coverLetter', event.target.value)} placeholder={t('apply.coverLetterPlaceholder')} />
                            </div>
                        </div>

                        {submitError && <p className={cx('formError', 'formErrorSpaced')} role="alert"><i className="fas fa-circle-exclamation" aria-hidden="true" /> {submitError}</p>}

                        <div className={cx('formActions')}>
                            <button type="submit" className={cx('btnSubmit')} disabled={submitting}>
                                {submitting ? <><i className="fas fa-spinner fa-spin" /> {t('apply.submitting')}</> : <><i className="fas fa-paper-plane" /> {t('apply.submit')}</>}
                            </button>
                            <p className={cx('formNotice')}>{t('apply.notice')}</p>
                        </div>
                    </form>

                    <aside className={cx('applySide')}>
                        <div className={cx('sideCard', 'sideCardFeatured')}>
                            <h3>{t('apply.sideTitle')}</h3>
                            <div className={cx('sideInfo')}>
                                <div><i className="fas fa-briefcase" aria-hidden="true" /><div><strong>{t('apply.jobTitle')}</strong><span>{job.title}</span></div></div>
                                <div><i className="fas fa-building" aria-hidden="true" /><div><strong>{t('apply.department')}</strong><span>{job.department}</span></div></div>
                                <div><i className="fas fa-location-dot" aria-hidden="true" /><div><strong>{t('apply.location')}</strong><span>{job.location}</span></div></div>
                                {job.deadline && <div><i className="fas fa-calendar-day" aria-hidden="true" /><div><strong>{t('apply.deadline')}</strong><span>{job.deadline}</span></div></div>}
                            </div>
                            <Link className={cx('linkArrow', 'linkSpaced')} to={routes.jobDetail.replace(':slug', job.slug)}>{t('apply.viewJobDetail')} <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
                        </div>
                        <div className={cx('sideCard')}>
                            <h3>{t('apply.tipsTitle')}</h3>
                            <ul className={cx('detailList')}>
                                <li>{t('apply.tip1')}</li>
                                <li>{t('apply.tip2')}</li>
                                <li>{t('apply.tip3')}</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </section>
        </>
    );
}

function Field({ label, required, type = 'text', error, value, onChange, placeholder, min, max }) {
    return (
        <div className={cx('formField', error && 'fieldInvalid')}>
            <label className={cx('formLabel')} htmlFor={`field-${label}`}>{label}{required && <span className={cx('req')}>*</span>}</label>
            <input id={`field-${label}`} type={type} value={value} min={min} max={max} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
            {error && <small className={cx('formError')}>{error}</small>}
        </div>
    );
}
