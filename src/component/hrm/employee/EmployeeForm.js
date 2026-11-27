import classNames from 'classnames/bind';
import { Link } from 'react-router-dom';

import routes from '../../../config/routes';
import { Modal } from '../common/ui';
import { useTranslation } from 'react-i18next';
import styles from '../hrm-pages.module.scss';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

/** Empty form default values (identical schema used on create and edit). */
export const EMPTY_EMPLOYEE_FORM = {
    employeeId: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    department: 'Engineering',
    position: '',
    manager: 'Not assigned',
    employmentType: 'Full-time',
    location: '',
    joiningDate: '',
    address: '',
    emergencyName: '',
    emergencyRelation: 'Family',
    emergencyPhone: '',
    formulaId: '',
};

/** Fallbacks only used while the API options are still loading. */
const DEFAULT_DEPARTMENT_OPTIONS = ['Engineering', 'Product & Design', 'People & Culture', 'Finance', 'Executive'];

/** Employment type options. */
const EMPLOYMENT_OPTIONS = ['Full-time', 'Part-time', 'Contract'];

/** Relation options for emergency contact. */
const RELATION_OPTIONS = ['Spouse', 'Parent', 'Sibling', 'Friend', 'Other'];

/** A grouped block of related fields inside the form. */
function FormSection({ title, description, children }) {
    return (
        <fieldset className={cx('formSection')}>
            <legend className={cx('formSectionTitle')}>{title}</legend>
            {description && <p className={cx('formHint')}>{description}</p>}
            <div className={cx('formGrid')}>{children}</div>
        </fieldset>
    );
}

function Field({ label, name, type = 'text', value, error, placeholder, onChange, required }) {
    return (
        <label className={cx('formField')}>
            <span>
                {label}
                {required && <em aria-hidden="true"> *</em>}
            </span>
            <input
                name={name}
                type={type}
                value={value}
                placeholder={placeholder}
                onChange={onChange}
                aria-invalid={Boolean(error)}
                required={required}
            />
            {error && <small className={cx('formError')}>{error}</small>}
        </label>
    );
}

function SelectField({ label, name, value, options, onChange, error }) {
    return (
        <label className={cx('formField')}>
            <span>{label}</span>
            <LibrarySelect name={name} value={value} onChange={onChange} aria-invalid={Boolean(error)}>
                {options.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </LibrarySelect>
            {error && <small className={cx('formError')}>{error}</small>}
        </label>
    );
}

/** Salary-formula picker: empty selection restores the backend default formula. */
function FormulaSelect({ label, value, options = [], editing, onChange, t }) {
    // Keep an assigned formula visible even if it was deleted from the catalogue.
    const missingCurrent = editing?.formulaId != null && !options.some((formula) => String(formula.id) === String(editing.formulaId));
    return (
        <div className={cx('formField')}>
            <span>{label}</span>
            <LibrarySelect name="formulaId" value={value ?? ''} onChange={onChange}>
                <option value="">{t('defaultFormula')}</option>
                {missingCurrent && <option value={editing.formulaId}>{editing.formulaName || t('missingFormula')}</option>}
                {options.map((formula) => (
                    <option key={formula.id} value={formula.id}>{formula.name}</option>
                ))}
            </LibrarySelect>
            <small className={cx('formHint')}>
                {t('formulaHint')}{' '}
                <Link to={routes.salaryFormulas} target="_blank" rel="noreferrer">{t('manageFormulas')}</Link>
            </small>
        </div>
    );
}

/**
 * Create / edit employee dialog.
 *
 * The form is split into three labelled sections rather than one long scroll,
 * and every control is a real labelled field with an error slot.
 */
export default function EmployeeForm({ open, editing, form, errors, submitting, options = {}, formulaOptions = [], onChange, onClose, onSubmit, onDelete }) {
    // Departments and locations come from `/api/hrm/filter-options`, whose
    // locations now mirror the offices table — no hard-coded city list.
    const departmentOptions = options.departments?.length ? options.departments : DEFAULT_DEPARTMENT_OPTIONS;
    const locationOptions = options.locations || [];
    const { t } = useTranslation(['employeeForm', 'translation']);

    return (
        <Modal
            open={open}
            size="lg"
            title={editing ? t('modalTitleEdit', { name: editing.name }) : t('modalTitleAdd')}
            description={editing ? t('modalDescriptionEdit') : t('modalDescriptionAdd')}
            onClose={onClose}
            footer={
                <>
                    {editing && onDelete && (
                        <button type="button" className={cx('btnDanger', 'pushLeft')} onClick={() => onDelete(editing)} disabled={submitting}>
                            <i className="fas fa-trash" aria-hidden="true" /> {t('buttonDelete')}
                        </button>
                    )}
                    <button type="button" className={cx('btnSecondary')} onClick={onClose} disabled={submitting}>
                        {t('buttonCancel')}
                    </button>
                    <button type="submit" form="employee-form" className={cx('btnPrimary')} disabled={submitting}>
                        {submitting && <i className="fas fa-circle-notch fa-spin" aria-hidden="true" /> }
                        {editing ? t('buttonSave', { edits: 'changes' }) : t('buttonSave')}
                    </button>
                </>
            }
        >
            <form id="employee-form" onSubmit={onSubmit} noValidate>
                <FormSection
                    title={t('sectionPersonalInformation')}
                    description={t('sectionPersonalInformationDesc')}
                >
                    <Field
                        label={t('labelEmployeeID')}
                        name="employeeId"
                        value={form.employeeId}
                        error={errors.employeeId}
                        onChange={onChange}
                        placeholder={t('placeholderEmployeeID')}
                    />
                    <Field
                        label={t('labelFirstName')}
                        name="firstName"
                        value={form.firstName}
                        error={errors.firstName}
                        onChange={onChange}
                        required
                    />
                    <Field
                        label={t('labelLastName')}
                        name="lastName"
                        value={form.lastName}
                        error={errors.lastName}
                        onChange={onChange}
                        required
                    />
                    <Field
                        label={t('labelEmail')}
                        name="email"
                        type="email"
                        value={form.email}
                        error={errors.email}
                        onChange={onChange}
                        required
                    />
                    <Field
                        label={t('labelPhone')}
                        name="phone"
                        type="tel"
                        value={form.phone}
                        error={errors.phone}
                        onChange={onChange}
                    />
                    <Field
                        label={t('labelDateOfBirth')}
                        name="dateOfBirth"
                        type="date"
                        value={form.dateOfBirth}
                        error={errors.dateOfBirth}
                        onChange={onChange}
                    />
                </FormSection>

                <FormSection
                    title={t('sectionEmploymentInformation')}
                    description={t('sectionEmploymentInformationDesc')}
                >
                    <SelectField
                        label={t('labelDepartment')}
                        name="department"
                        value={form.department}
                        onChange={onChange}
                        options={departmentOptions}
                    />
                    <Field
                        label={t('labelPosition')}
                        name="position"
                        value={form.position}
                        error={errors.position}
                        onChange={onChange}
                        placeholder={t('placeholderPosition')}
                    />
                    <Field
                        label={t('labelManager')}
                        name="manager"
                        value={form.manager}
                        error={errors.manager}
                        onChange={onChange}
                        placeholder={t('placeholderManager')}
                    />
                    <SelectField
                        label={t('labelEmploymentType')}
                        name="employmentType"
                        value={form.employmentType}
                        onChange={onChange}
                        options={EMPLOYMENT_OPTIONS}
                    />
                    <SelectField
                        label={t('labelWorkLocation')}
                        name="location"
                        value={form.location}
                        onChange={onChange}
                        options={locationOptions}
                    />
                    <Field
                        label={t('labelJoiningDate')}
                        name="joiningDate"
                        type="date"
                        value={form.joiningDate}
                        error={errors.joiningDate}
                        onChange={onChange}
                    />
                    <FormulaSelect
                        label={t('labelSalaryFormula')}
                        value={form.formulaId}
                        options={formulaOptions}
                        editing={editing}
                        onChange={onChange}
                        t={t}
                    />
                </FormSection>

                <FormSection
                    title={t('sectionContactEmergency')}
                    description={t('sectionContactEmergencyDesc')}
                >
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>{t('labelAddress')}</span>
                        <textarea
                            name="address"
                            rows={2}
                            value={form.address}
                            onChange={onChange}
                            placeholder={t('placeholderAddress')}
                        />
                    </label>
                    <Field
                        label={t('labelEmergencyContact')}
                        name="emergencyName"
                        value={form.emergencyName}
                        error={errors.emergencyName}
                        onChange={onChange}
                        placeholder={t('placeholderEmergencyName')}
                    />
                    <SelectField
                        label={t('labelRelationship')}
                        name="emergencyRelation"
                        value={form.emergencyRelation}
                        onChange={onChange}
                        options={RELATION_OPTIONS}
                    />
                    <Field
                        label={t('labelEmergencyPhone')}
                        name="emergencyPhone"
                        type="tel"
                        value={form.emergencyPhone}
                        error={errors.emergencyPhone}
                        onChange={onChange}
                        placeholder={t('placeholderEmergencyPhone')}
                    />
                </FormSection>
            </form>
        </Modal>
    );
}