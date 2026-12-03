import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';

import LibrarySelect from '../common/LibrarySelect.js';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

/** Filter options may be plain strings or objects with name/id/value/label keys. */
export const optionValue = (item) => {
    if (typeof item === 'string') return item;
    if (item?.value !== undefined) return item.value;
    return item?.name || item?.id || '';
};
export const optionLabel = (item) => (typeof item === 'string' ? item : item?.name || item?.label || String(optionValue(item)));

/** A plain labelled input, optionally full width. */
export function Field({ label, name, value, placeholder, onChange, type = 'text', full, error, required }) {
    return (
        <label className={cx('formField', { formFieldFull: full })}>
            <span>{label}{required ? ' *' : ''}</span>
            <input
                name={name}
                type={type}
                value={value ?? ''}
                placeholder={placeholder}
                onChange={onChange}
                aria-invalid={error ? 'true' : undefined}
            />
            {error ? <small className={cx('formError')}>{error}</small> : null}
        </label>
    );
}

/** A labelled textarea (used for `description`). */
export function TextAreaField({ label, name, value, placeholder, onChange, rows = 4, full, error, required, hint }) {
    return (
        <label className={cx('formField', { formFieldFull: full })}>
            <span>{label}{required ? ' *' : ''}</span>
            <textarea
                name={name}
                rows={rows}
                value={value ?? ''}
                placeholder={placeholder}
                onChange={onChange}
                aria-invalid={error ? 'true' : undefined}
            />
            {hint ? <small className={cx('formHint')}>{hint}</small> : null}
            {error ? <small className={cx('formError')}>{error}</small> : null}
        </label>
    );
}

/** One-item-per-line editor for the backend's JSON array-of-strings fields. */
export function LinesField({ label, name, value, placeholder, onChange, hint }) {
    const text = Array.isArray(value) ? value.join('\n') : value ?? '';
    return (
        <label className={cx('formField', 'formFieldFull')}>
            <span>{label}</span>
            <textarea
                name={name}
                rows={4}
                value={text}
                placeholder={placeholder}
                onChange={(event) => onChange(event.target.value.split(/\r?\n/))}
            />
            {hint ? <small className={cx('formHint')}>{hint}</small> : null}
        </label>
    );
}

/** Native select mirrored by LibrarySelect for react-select styling. */
export function SelectField({ label, name, value, onChange, options, full, error }) {
    return (
        <label className={cx('formField', { formFieldFull: full })}>
            <span>{label}</span>
            <LibrarySelect name={name} value={value ?? ''} onChange={onChange} aria-invalid={error ? 'true' : undefined}>
                {options.map((option) => {
                    const itemValue = optionValue(option);
                    return <option key={itemValue} value={itemValue}>{optionLabel(option)}</option>;
                })}
            </LibrarySelect>
            {error ? <small className={cx('formError')}>{error}</small> : null}
        </label>
    );
}

/** Yes/No toggle rendered as a select for a backend boolean field. */
export function BooleanField({ label, name, value, onChange }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    return (
        <SelectField
            label={label}
            name={name}
            value={value ? 'true' : 'false'}
            onChange={(event) => onChange(event.target.value === 'true')}
            options={[
                { value: 'true', name: t('booleans.yes') },
                { value: 'false', name: t('booleans.no') },
            ]}
        />
    );
}

/** Full position form shared by the create and edit modals. */
export function PositionForm({ form, setForm, options, errors = {}, stageOptions }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
    const departments = options?.departments?.length ? options.departments : ['Engineering', 'Product & Design', 'People & Culture', 'Finance'];
    const locations = options?.locations || [];

    return (
        <div className={cx('formGrid')}>
            <Field label={t('form.positionTitle')} name="title" value={form.title} onChange={set('title')} placeholder={t('form.positionTitlePlaceholder')} error={errors.title} required />
            <Field label={t('form.slug')} name="slug" value={form.slug} onChange={set('slug')} placeholder={t('form.slugPlaceholder')} hint={t('form.slugHint')} />
            <SelectField label={t('form.department')} name="department" value={form.department} onChange={set('department')} options={departments} />
            <SelectField label={t('form.location')} name="location" value={form.location} onChange={set('location')} options={locations.length ? locations : ['Ho Chi Minh City', 'Ha Noi', 'Remote']} />
            <SelectField label={t('form.employmentType')} name="type" value={form.type} onChange={set('type')} options={options?.employmentTypes?.length ? options.employmentTypes : ['Full-time', 'Part-time', 'Contract']} />
            <label className={cx('formField')}>
                <span>{t('form.status')}</span>
                <LibrarySelect name="status" value={form.status || 'Open'} onChange={set('status')}>
                    <option value="Open">{t('statuses.open')}</option>
                    <option value="Closed">{t('statuses.closed')}</option>
                </LibrarySelect>
                {/* <small className={cx('formHint')}>{t('form.statusHint')}</small> */}
            </label>
            <Field label={t('form.openings')} name="openings" type="number" min="1" value={form.openings} onChange={set('openings')} error={errors.openings} />
            <Field label={t('form.deadline')} name="deadline" type="date" value={form.deadline} onChange={set('deadline')} error={errors.deadline} />
            <Field label={t('form.salary')} name="salary" value={form.salary} onChange={set('salary')} placeholder={t('form.salaryPlaceholder')} />
            <Field label={t('form.experience')} name="experience" value={form.experience} onChange={set('experience')} placeholder={t('form.experiencePlaceholder')} />
            <BooleanField label={t('form.published')} name="published" value={form.published} onChange={(value) => setForm((current) => ({ ...current, published: value }))} />
            <BooleanField label={t('form.featured')} name="featured" value={form.featured} onChange={(value) => setForm((current) => ({ ...current, featured: value }))} />
            <TextAreaField
                label={t('form.description')}
                name="description"
                value={form.description}
                onChange={set('description')}
                placeholder={t('form.descriptionPlaceholder')}
                error={errors.description}
                hint={t('form.descriptionHint')}
                full
                required
            />
            <LinesField label={t('form.responsibilities')} name="responsibilities" value={form.responsibilities} onChange={(value) => setForm((current) => ({ ...current, responsibilities: value }))} placeholder={t('form.linesPlaceholder')} hint={t('form.linesHint')} />
            <LinesField label={t('form.requirements')} name="requirements" value={form.requirements} onChange={(value) => setForm((current) => ({ ...current, requirements: value }))} placeholder={t('form.linesPlaceholder')} hint={t('form.linesHint')} />
            <LinesField label={t('form.benefits')} name="benefits" value={form.benefits} onChange={(value) => setForm((current) => ({ ...current, benefits: value }))} placeholder={t('form.linesPlaceholder')} hint={t('form.linesHint')} />
        </div>
    );
}

/** Full candidate form shared by the create and edit modals. */
export function CandidateForm({ form, setForm, stages = [], errors = {} }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
    const stageOptions = stages.length ? stages : ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];

    return (
        <div className={cx('formGrid')}>
            <Field label={t('form.candidateName')} name="name" value={form.name} onChange={set('name')} error={errors.name} required />
            <Field label={t('form.initials')} name="initials" value={form.initials} onChange={set('initials')} placeholder={t('form.initialsPlaceholder')} />
            <Field label={t('form.role')} name="role" value={form.role} onChange={set('role')} placeholder={t('form.rolePlaceholder')} />
            <SelectField label={t('form.stage')} name="stage" value={form.stage} onChange={set('stage')} options={stageOptions.map((stage) => ({ value: optionValue(stage), name: t(`stages.${String(optionValue(stage)).toLowerCase()}`, { defaultValue: optionLabel(stage) }) }))} />
            <Field label={t('form.applied')} name="applied" type="date" value={form.applied} onChange={set('applied')} />
            <Field label={t('form.location')} name="location" value={form.location} onChange={set('location')} />
            <Field label={t('labels.email')} name="email" type="email" value={form.email} onChange={set('email')} />
            <Field label={t('labels.phone')} name="phone" value={form.phone} onChange={set('phone')} />
            <Field label={t('labels.rating')} name="rating" type="number" min="0" max="5" step="0.1" value={form.rating} onChange={set('rating')} />
            <Field label={t('form.experience')} name="experience" value={form.experience} onChange={set('experience')} placeholder={t('form.experiencePlaceholder')} />
            <Field label={t('labels.source')} name="source" value={form.source} onChange={set('source')} />
        </div>
    );
}

/** Interview form used by both the schedule and edit modals. */
export function InterviewForm({ form, setForm, errors = {} }) {
    const { t } = useTranslation(['recruitment', 'translation']);
    const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

    return (
        <div className={cx('formGrid')}>
            <Field label={t('form.date')} name="date" type="date" value={form.date} onChange={set('date')} error={errors.date} required />
            <Field label={t('form.time')} name="time" type="time" value={form.time} onChange={set('time')} />
            <Field label={t('form.duration')} name="duration" type="number" min="15" max="480" value={form.duration} onChange={set('duration')} error={errors.duration} />
            <SelectField label={t('form.mode')} name="mode" value={form.mode} onChange={set('mode')} options={[
                { value: 'Google Meet', name: t('modes.googleMeet') },
                { value: 'On-site', name: t('modes.onSite') },
                { value: 'Phone', name: t('modes.phone') },
            ]} />
            <Field label={t('form.interviewer')} name="interviewer" value={form.interviewer} onChange={set('interviewer')} placeholder={t('form.interviewerPlaceholder')} full />
        </div>
    );
}
