import classNames from 'classnames/bind';

import { Modal } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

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
    location: 'Ho Chi Minh City',
    joiningDate: '',
    address: '',
    emergencyName: '',
    emergencyRelation: 'Family',
    emergencyPhone: '',
};

const DEPARTMENT_OPTIONS = ['Engineering', 'Product & Design', 'People & Culture', 'Finance', 'Executive'];
const EMPLOYMENT_OPTIONS = ['Full-time', 'Part-time', 'Contract'];
const LOCATION_OPTIONS = ['Ho Chi Minh City', 'Hanoi', 'Da Nang'];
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
            <select name={name} value={value} onChange={onChange} aria-invalid={Boolean(error)}>
                {options.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </select>
            {error && <small className={cx('formError')}>{error}</small>}
        </label>
    );
}

/**
 * Create / edit employee dialog.
 *
 * The form is split into three labelled sections rather than one long scroll,
 * and every control is a real labelled field with an error slot.
 */
export default function EmployeeForm({ open, editing, form, errors, submitting, onChange, onClose, onSubmit, onDelete }) {
    return (
        <Modal
            open={open}
            size="lg"
            title={editing ? `Edit ${editing.name}` : 'Add employee'}
            description={editing ? 'Update this employee record.' : 'Create a new employee record.'}
            onClose={onClose}
            footer={
                <>
                    {editing && onDelete && (
                        <button type="button" className={cx('btnDanger', 'pushLeft')} onClick={() => onDelete(editing)} disabled={submitting}>
                            <i className="fas fa-trash" aria-hidden="true" /> Delete
                        </button>
                    )}
                    <button type="button" className={cx('btnSecondary')} onClick={onClose} disabled={submitting}>
                        Cancel
                    </button>
                    <button type="submit" form="employee-form" className={cx('btnPrimary')} disabled={submitting}>
                        {submitting && <i className="fas fa-circle-notch fa-spin" aria-hidden="true" />}
                        {editing ? 'Save changes' : 'Create employee'}
                    </button>
                </>
            }
        >
            <form id="employee-form" onSubmit={onSubmit} noValidate>
                <FormSection title="Personal information" description="Legal name and primary contact details.">
                    <Field label="Employee ID" name="employeeId" value={form.employeeId} error={errors.employeeId} onChange={onChange} placeholder="Auto-generated if left blank" />
                    <Field label="First name" name="firstName" value={form.firstName} error={errors.firstName} onChange={onChange} required />
                    <Field label="Last name" name="lastName" value={form.lastName} error={errors.lastName} onChange={onChange} required />
                    <Field label="Email" name="email" type="email" value={form.email} error={errors.email} onChange={onChange} required />
                    <Field label="Phone" name="phone" type="tel" value={form.phone} error={errors.phone} onChange={onChange} />
                    <Field label="Date of birth" name="dateOfBirth" type="date" value={form.dateOfBirth} error={errors.dateOfBirth} onChange={onChange} />
                </FormSection>

                <FormSection title="Employment information" description="Where this employee works and who they report to.">
                    <SelectField label="Department" name="department" value={form.department} onChange={onChange} options={DEPARTMENT_OPTIONS} />
                    <Field label="Position" name="position" value={form.position} error={errors.position} onChange={onChange} placeholder="e.g. HR Business Partner" required />
                    <Field label="Manager" name="manager" value={form.manager} error={errors.manager} onChange={onChange} placeholder="e.g. Tran Thi Mai" />
                    <SelectField label="Employment type" name="employmentType" value={form.employmentType} onChange={onChange} options={EMPLOYMENT_OPTIONS} />
                    <SelectField label="Work location" name="location" value={form.location} onChange={onChange} options={LOCATION_OPTIONS} />
                    <Field label="Joining date" name="joiningDate" type="date" value={form.joiningDate} error={errors.joiningDate} onChange={onChange} />
                </FormSection>

                <FormSection title="Contact & emergency" description="Where the employee lives and who to contact in an emergency.">
                    <label className={cx('formField', 'formFieldFull')}>
                        <span>Address</span>
                        <textarea name="address" rows={2} value={form.address} onChange={onChange} placeholder="Street, district, city" />
                    </label>
                    <Field label="Emergency contact" name="emergencyName" value={form.emergencyName} error={errors.emergencyName} onChange={onChange} placeholder="Full name" />
                    <SelectField label="Relationship" name="emergencyRelation" value={form.emergencyRelation} onChange={onChange} options={RELATION_OPTIONS} />
                    <Field label="Emergency phone" name="emergencyPhone" type="tel" value={form.emergencyPhone} error={errors.emergencyPhone} onChange={onChange} placeholder="+84 090 000 0000" />
                </FormSection>
            </form>
        </Modal>
    );
}

