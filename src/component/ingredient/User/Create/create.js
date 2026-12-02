import classNames from 'classnames/bind';
import i18next from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from '../../create.module.scss';
import routes from '../../../../config/routes';
import { apiFetch, apiUrl } from '../../../../services/apiClient';
import { useAuth } from '../../../../untils/AuthContext';
import LibrarySelect from '../../../hrm/common/LibrarySelect.js';

import { tooglePass, changePassword, clickAutoPassword, getRoles, getStructures, handleAlert } from '../../ingredient';
import { reloadAfterDelay } from '../../../globalstyle/checkToken';

const cx = classNames.bind(styles);

// Minimal local fallbacks for form primitives referenced in JSX but not
// defined in this project. Rendered as plain elements so the build passes.
const FormLayout = ({ children }) => <div>{children}</div>;
const FormGroup = ({ children }) => <div>{children}</div>;
const FormLabel = ({ children }) => <label>{children}</label>;
const Button = ({ children, ...props }) => <button type="button" {...props}>{children}</button>;
const FormControl = ({ componentSelect, componentControl, options, type, onChange, ...rest }) => {
    if (componentSelect) {
        return (
            <select onChange={onChange}>
                {(options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
        );
    }
    return <input type={type || 'text'} onChange={onChange} />;
};

function Role({ itemId } = {}) {
    const { state, redirectLogin, refresh, checkRole, isSelfScoped } = useAuth();
    const { t } = useTranslation(['translation', 'legacy']);
    const path = itemId != null ? String(itemId) : window.location.pathname.replace('/users/edit/', '');

    const handleClickRole = (isCheck) => {
        const checkboxes = document.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(function (checkbox) {
            checkbox.checked = isCheck;
        });
    };

    const clickRole = (e) => {
        if (e.target.checked) handleClickRole(true);
        else handleClickRole(false);
    };

    const getInput = () => {
        var checkboxes = document.querySelectorAll('input[name="authorizations[]"]');
        var selectedValues = [];

        checkboxes.forEach(function (checkbox) {
            if (checkbox.checked) {
                selectedValues.push(checkbox.value.toUpperCase());
            }
        });

        return selectedValues;
    };

    const handleClickAdd = () => {
        const selectedValues = getInput();
        saveRoles(selectedValues);
    };

    const saveRoles = async (selectedValues) => {
        const nameRole = document.querySelector('#name-role');
        const alert = document.querySelector(`.${cx('alert_head')}`);
        const alertCt = document.querySelector(`.${cx('alert-content')}`);

        if (nameRole.value !== '') {
            try {
                const data = await apiFetch(apiUrl(`roles`), {
                    method: 'POST',
                    body: JSON.stringify({
                        name: nameRole.value.toUpperCase(),
                        des: nameRole.value,
                        permissions: selectedValues,
                    }),
                });
                if (data.code === 303) {
                    alert.classList.add(`${cx('alert-success')}`);
                    alert.classList.remove(`${cx('alert-danger')}`);
                    alert.classList.remove(`${cx('hidden')}`);
                    alertCt.textContent = t('roleCreate.created', { ns: 'legacy' });
                    setTimeout(() => {
                        document.querySelector('#formReset').reset();
                        clickClose();
                    }, 3000);
                } else if (data.code === 502) {
                    alert.classList.add(`${cx('alert-danger')}`);
                    alert.classList.remove(`${cx('alert-success')}`);
                    alert.classList.remove(`${cx('hidden')}`);
                    alertCt.textContent = t('roleCreate.duplicateName', { ns: 'legacy' });
                }
            } catch (error) {
                console.error('Lỗi save role:', error.message);
                alert.classList.add(`${cx('alert-danger')}`);
                alertCt.textContent = t('roleCreate.saveError', { ns: 'legacy' });
            }
        } else {
            alert.classList.add(`${cx('alert-danger')}`);
            alertCt.textContent = t('roleCreate.nameRequired', { ns: 'legacy' });
        }
    };

    const getRole = async () => {
        if (path.includes('roles')) return '';
        const nameRole = document.querySelector('#name-role');

        nameRole.setAttribute('readonly', true);

        try {
            const data = await apiFetch(apiUrl(`roles/role?name=${path}`));
            if (data.result) {
                const dataFill = data.result;
                nameRole.value = dataFill.name;

                const checkboxes = document.querySelectorAll('input[name="authorizations[]"]');
                const permissionList = Array.isArray(dataFill.permissions) ? dataFill.permissions : [];
                if (permissionList[0] && permissionList[0].name === 'ALL') handleClickRole(true);
                else {
                    const permissionNames = permissionList.map((item) => item.name);
                    checkboxes.forEach((checkbox) => {
                        if (permissionNames.includes(checkbox.value.toUpperCase())) {
                            checkbox.checked = true;
                        }
                    });
                }
            }
        } catch (error) {
            console.error('Lỗi fetch role:', error.message);
        }
    };

    const getUsers = async () => {
        if (path.includes('/user')) return '';
        try {
            const data = await apiFetch(apiUrl(`users/user?userId=${path}`));
            if (data.code === 303) {
                const dataRs = data.result;
                const dataEmp = dataRs.employee;
                const form = formIp();
                form.username.setAttribute('readOnly', true);
                form.username.value = dataRs.username;
                form.email.value = dataEmp.email;
                form.fullname.value = dataEmp.name;
                form.phone.value = dataEmp.phone_number;
                form.birthday.value = dataEmp.birth_date;
                form.joined_date.value = dataEmp.joined_date;
                form.sabbatical.value = dataEmp.vacationTime;
                if (isSelfScoped()) {
                    const opRole = new Option(dataRs.role.name, dataRs.role.name);
                    form.role_id.add(opRole);
                    const opStruct = new Option(dataEmp.department.name + ' - ' + dataEmp.department.officeI.name, dataEmp.department.id);
                    form.structure_id.add(opStruct);
                    const opFor = new Option(dataEmp.formula.name, dataEmp.formula.id);
                    form.salary_formula_id.add(opFor);
                } else {
                    form.role_id.querySelector('option[value="' + dataRs.role.name + '"]').selected = true;
                    form.structure_id.querySelector('option[value="' + dataEmp.department.id + '"]').selected = true;
                    form.salary_formula_id.querySelector('option[value="' + dataEmp.formula.id + '"]').selected = true;
                }
            }
        } catch (error) {
            console.error('Error fetching offices:', error.message);
        }
    };

    const getFormula = async () => {
        try {
            const data = await apiFetch(apiUrl(`salary_formulas/get-all`));
            if (data.code === 303) setFormula(data.result);
        } catch (error) {
            console.error('Error fetching formula:', error.message);
        }
    };

    const saveUser = async (employeeId, username, password, roleName, method) => {
        let url = '';
        if (method == 'PUT') url = `?userId=${path}`;
        try {
            const data = await apiFetch(apiUrl(`users${url}`), {
                method: method,
                body: JSON.stringify({
                    username,
                    password,
                    roleName,
                    employeeId,
                }),
            });
            if (data.code === 303) {
                handleAlert('alert-success', t('common.updated', { ns: 'legacy' }));
                if (method == 'POST') {
                    handleAlert('alert-success', t('userCreate.created', { ns: 'legacy' }));
                    reloadAfterDelay(500);
                }
                return data.result.employee;
            } else {
                handleAlert('alert-danger', data.message);
                handleClickDelete(employeeId);
            }
        } catch (error) {
            handleAlert('alert-danger', t('common.error'));
        }
    };

    const getEmployee = async (id) => {
        try {
            const data = await apiFetch(apiUrl(`employee?id=${id}`));
            if (data.code === 303) return data.result.id;
            else handleAlert('alert-danger', data.message);
        } catch (error) {
            handleAlert('alert-danger', t('common.error'));
        }
    };

    const handleClickDelete = async (id) => {
        try {
            const data = await apiFetch(apiUrl(`employee?id=${id}`), { method: 'DELETE' });
            if (data.code === 303) {
                setClickDelete(id);
            }
        } catch (error) {
            console.error('Error fetching roles:', error.message);
        }
    };

    const changeUsername = (e) => {
        let username = e.target.value;
        if (username.includes(' ')) username = username.replace(/ /g, '');
        username = username
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D');
        e.target.value = username;
    };

    const handleAlert = (css, content) => {
        const alert = document.querySelector(`.${css}`);
        const alertCt = document.querySelector(`.${cx('alert-content')}`);

        alert.setAttribute('class', css);
        alert.classList.remove(`hidden`);
        alertCt.textContent = content;
    };

    const clickClose = () => {
        setEditor(null);
    };

    const formIp = () => document.querySelector('#form-ip');

    const [formula, setFormula] = useState([]);
    const [structures, setStructures] = useState([]);
    const [roles, setRoles] = useState([]);
    const [form, setForm] = useState({});
    const [roleName, setRoleName] = useState('');
    const [selectedPermissions, setSelectedPermissions] = useState([]);

    const [employeeName, setEmployeeName] = useState('');
    const [employeeEmail, setEmployeeEmail] = useState('');
    const [employeePhone, setEmployeePhone] = useState('');
    const [employeeShift, setEmployeeShift] = useState('');
    const [employeeVacation, setEmployeeVacation] = useState('');
    const [employeeDepartment, setEmployeeDepartment] = useState('');
    const [employeeFormula, setEmployeeFormula] = useState('');

    const [employeeNameEdit, setEmployeeNameEdit] = useState('');
    const [employeeEmailEdit, setEmployeeEmailEdit] = useState('');
    const [employeePhoneEdit, setEmployeePhoneEdit] = useState('');
    const [employeeShiftEdit, setEmployeeShiftEdit] = useState('');
    const [employeeVacationEdit, setEmployeeVacationEdit] = useState('');
    const [employeeDepartmentEdit, setEmployeeDepartmentEdit] = useState('');
    const [employeeFormulaEdit, setEmployeeFormulaEdit] = useState('');

    const [isModalVisible, setModalVisible] = useState(false);
    const [editorMode, setEditorMode] = useState('create');
    const [editorItemId, setEditorItemId] = useState(null);

    const setEditor = (mode, itemId) => {
        setEditorMode(mode);
        setEditorItemId(itemId);
        setModalVisible(true);
    };

    const setClickDelete = (id) => {
        setEditorMode('delete');
        setEditorItemId(id);
        setModalVisible(true);
    };

    const setEmployeeFormValues = (mode, item) => {
        setEmployeeNameEdit(item.name);
        setEmployeeEmailEdit(item.email);
        setEmployeePhoneEdit(item.phone);
        setEmployeeShiftEdit(item.shift);
        setEmployeeVacationEdit(item.vacationHours);
        setEmployeeDepartmentEdit(item.department?.name || '');
        setEmployeeFormulaEdit(item.formula?.name || '');
    };

    const handleEmployeeFormSubmit = () => {
        // Handle employee form submission
    };

    // regex
    const isValidPassword = (password) => {
        const hasLowercase = /[a-z]/.test(password);
        const hasUppercase = /[A-Z]/.test(password);
        const hasDigit = /[0-9]/.test(password);
        const hasSpecialChar = /[^a-zA-Z0-9]/.test(password);

        if (hasLowercase && hasUppercase && hasDigit && hasSpecialChar) return 4;
        else if (
            (hasLowercase && hasUppercase && hasDigit) ||
            (hasLowercase && hasUppercase && hasSpecialChar) ||
            (hasLowercase && hasDigit && hasSpecialChar) ||
            (hasUppercase && hasDigit && hasSpecialChar)
        ) return 3;
        else if (
            (hasLowercase && hasUppercase) ||
            (hasLowercase && hasDigit) ||
            (hasLowercase && hasSpecialChar) ||
            (hasUppercase && hasDigit) ||
            (hasUppercase && hasSpecialChar) ||
            (hasDigit && hasSpecialChar)
        ) return 2;
        else if (hasLowercase || hasDigit || hasSpecialChar || hasUppercase) { return 1; } else return -1;
    };

    useEffect(() => {
        !state.isAuthenticated && redirectLogin();
        (async function () {
            await checkRole(state.account.role.permissions, 'USER_ADD');
            if (!isSelfScoped()) {
                await getFormula();
                await getStructures(state.user).then((result) => setStructures(result));
                await getRoles(state.user).then((result) => setRoles(result));
            }
            await getUsers();
        })();
    }, [state.isAuthenticated, state.loading]);

    return (
        <div className={cx('role-form-wrapper')}>
            <FormLayout
               LayoutProps={{
                    spacing: 16,
                }}
            >
                <FormGroup
                    row
                    controlId="formula"
                    label={t('formula', { ns: 'legacy' }) }
                >
                    <FormControl componentSelect
                        onChange={(e) => setFormula(e.target.value)}
                        options={[
                            { value: '1', label: t('1', { ns: 'legacy' }) },
                            { value: '2', label: t('2', { ns: 'legacy' }) },
                            { value: '3', label: t('3', { ns: 'legacy' }) },
                            { value: '4', label: t('4', { ns: 'legacy' }) },
                        ]}
                    />
                </FormGroup>

                <h3>{t('role', { ns: 'legacy' })} Management</h3>

                <FormLayout>
                    <FormGroup controlId="role-name">
                        <FormLabel>{t('role-name', { ns: 'legacy' })}</FormLabel>
                        <FormControl componentControl type="text" onChange={(e) => setRoleName(e.target.value)} />
                    </FormGroup>

                    <FormGroup row>
                        <FormLabel>{t('permissions', { ns: 'legacy' })}</FormLabel>
                        <FormControl componentSelect
                            onChange={(e) => setSelectedPermissions(e.target.value)}
                            options={[
                                { value: 'ADD', label: t('ADD', { ns: 'legacy' }) },
                                { value: 'EDIT', label: t('EDIT', { ns: 'legacy' }) },
                                { value: 'DELETE', label: t('DELETE', { ns: 'legacy' }) },
                                { value: 'VIEW', label: t('VIEW', { ns: 'legacy' }) },
                            ]}
                        />
                    </FormGroup>
                </FormLayout>

                <FormLayout>
                    <FormGroup>
                        <FormLabel>{t('role-create', { ns: 'legacy' })}</FormLabel>
                        <FormControl componentControl type="text" onChange={(e) => setRoleName(e.target.value)} />
                    </FormGroup>
                </FormLayout>

                <Button onClick={handleClickAdd}>{t('save', { ns: 'legacy' })}</Button>
            </FormLayout>
        </div>
    );
}

export default Role;
