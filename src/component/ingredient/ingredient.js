import classNames from 'classnames/bind';
import i18next from 'i18next';

import styles from './create.module.scss';
import { apiFetch, apiUrl } from '../../services/apiClient';

const cx = classNames.bind(styles);

// dinh dang tien
export const formatter = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
});

// css alert
export const handleAlert = (css, content) => {
    const alert = document.querySelector(`.${cx('alert')}`);
    const alertCt = document.querySelector(`.${cx('alert-content')}`);

    alert.setAttribute('class', `${cx('alert')}`);
    alert.classList.remove(`${cx('hidden')}`);
    alert.classList.add(`${cx(css)}`);
    alertCt.textContent = content;
};

// check mạnh yếu mật khẩu
const checkValid = (password) => {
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
    )
        return 3;
    else if (
        (hasLowercase && hasUppercase) ||
        (hasLowercase && hasDigit) ||
        (hasLowercase && hasSpecialChar) ||
        (hasUppercase && hasDigit) ||
        (hasUppercase && hasSpecialChar) ||
        (hasDigit && hasSpecialChar)
    )
        return 2;
    else if (hasLowercase || hasDigit || hasSpecialChar || hasUppercase) {
        return 1;
    } else return -1;
};

// check mật khẩu de css
const evaluatePasswordStrength = (password) => {
    const isValid = checkValid(password);
    const weak = i18next.t('legacy:password.strengthWeak');
    const veryWeak = i18next.t('legacy:password.strengthVeryWeak');
    const normal = i18next.t('legacy:password.strengthNormal');
    const strong = i18next.t('legacy:password.strengthStrong');
    const veryStrong = i18next.t('legacy:password.strengthVeryStrong');

    if (password.length === 0) evaluatePasswordColor(0, '', '', '');
    else if (password.length <= 4) {
        if (isValid >= 3 && isValid <= 4) evaluatePasswordColor(2, 'box4', 'text-orange', weak);
        else evaluatePasswordColor(1, 'box5', 'text-red', veryWeak);
    } else if (password.length <= 6) {
        if (isValid > 3 && isValid <= 4) evaluatePasswordColor(3, 'box3', 'text-grey', normal);
        else if (isValid >= 2 && isValid <= 3) evaluatePasswordColor(2, 'box4', 'text-orange', weak);
        else evaluatePasswordColor(1, 'box5', 'text-red', veryWeak);
    } else if (password.length <= 8) {
        if (isValid > 3 && isValid <= 4) evaluatePasswordColor(4, 'box2', 'text-blue', strong);
        else if (isValid >= 2 && isValid <= 3) evaluatePasswordColor(3, 'box3', 'text-grey', normal);
        else evaluatePasswordColor(2, 'box4', 'text-orange', weak);
    } else {
        if (isValid > 3 && isValid <= 4) evaluatePasswordColor(5, 'box1', 'text-green', veryStrong);
        else if (isValid >= 2 && isValid <= 3) evaluatePasswordColor(4, 'box2', 'text-blue', strong);
        else evaluatePasswordColor(2, 'box4', 'text-orange', weak);
    }
};

// css cho mật khẩu
const evaluatePasswordColor = (length, className, classText, value) => {
    const strongPass = document.querySelectorAll(`.${cx('strong-pass')}`);
    const result = document.querySelector(`.${cx('result')}`);
    if (length > 0) {
        result.setAttribute('class', 'result');
        result.classList.add(`${cx(classText)}`);
        result.classList.add(`${cx('text-result')}`);
        result.textContent = value;

        strongPass.forEach((element) => {
            element.setAttribute('class', 'strong-pass');
        });
        for (let index = 0; index < length; index++) {
            strongPass[index].classList.add(`${cx(className)}`);
        }
    } else {
        result.textContent = '';
        result.setAttribute('class', 'result');

        strongPass.forEach((element) => {
            element.setAttribute('class', 'strong-pass');
        });
    }
};

export const tooglePass = (isVisible) => {
    const showPassw = document.querySelector('#iconShow');
    const hiddenPassw = document.querySelector('#iconHidden');
    const password = document.querySelector('#password');
    showPassw.classList.toggle(`${cx('hidden')}`);
    hiddenPassw.classList.toggle(`${cx('hidden')}`);
    password.type = isVisible ? 'text' : 'password';
};

// input thay đổi giá trị
export const changePassword = (e) => {
    let password = e.target.value;
    if (password.includes(' ')) password = password.replace(/ /g, '');
    password = password
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
    evaluatePasswordStrength(password);
    e.target.value = password;
    let confim_pass = document.querySelector('#comfirm_password');
    if (confim_pass) confim_pass.value = password;
};

// tự tạo mật khẩu
export const clickAutoPassword = () => {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_+=[]{}|;:,.<>?';
    let password = '';
    for (let i = 0; i < 12; i++) {
        const randomIndex = Math.floor(Math.random() * charset.length);
        password += charset[randomIndex];
    }
    const prompt = window.prompt(i18next.t('legacy:password.autoGeneratedPrompt'), password);
    if (prompt) {
        evaluatePasswordStrength(prompt);
        let confim_pass = document.querySelector('#comfirm_password');
        document.querySelector('#password').value = prompt;
        if (confim_pass) confim_pass.value = prompt;
    }
};

// The `token` argument is kept for backwards compatibility with existing
// callers. apiFetch reads the current token via getToken() and adds the
// Authorization header (and refreshes it on 401), so callers no longer need to
// pass it explicitly.
export async function getStructures(token) {
    try {
        return await apiFetch(apiUrl('structures/struc'));
    } catch (error) {
        console.error('Error fetching offices:', error.message);
    }
}

// lấy role
export async function getRoles(token) {
    try {
        return await apiFetch(apiUrl('roles/get'));
    } catch (error) {
        console.error('Error fetching offices:', error.message);
    }
}

// lấy user
export async function getAllUser(token) {
    try {
        return await apiFetch(apiUrl('users/getAll'));
    } catch (error) {
        console.error('Error fetching roles:', error.message);
    }
}

export const getUser = async (token, userId) => {
    try {
        return await apiFetch(apiUrl(`users/user?userId=${userId}`));
    } catch (error) {
        console.error('Error fetching roles:', error.message);
    }
};

// danh sach ngay nghi
export const getDayOffCate = async (token) => {
    try {
        return await apiFetch(apiUrl('day_off_categories'));
    } catch (error) {
        console.error('Error fetching day off categories:', error.message);
    }
};

// tong thoi gian nghi le theo thang
export const getTotalTimeHoliday = async (token, time) => {
    try {
        return await apiFetch(apiUrl(`holidays/time?time=${time}`));
    } catch (error) {
        console.error('Error fetching holiday hours:', error.message);
    }
};

// danh sach ngay nghi
export const getAdvances = async (advancesId, token) => {
    try {
        return await apiFetch(apiUrl(`advances/advance?advaceId=${advancesId}`));
    } catch (error) {
        console.error('Error fetching advances:', error.message);
    }
};

// danh muc luong theo loai
export const getSalaryCate = async (type, token) => {
    try {
        return await apiFetch(apiUrl(`salary_categories/type?type=${type}`));
    } catch (error) {
        console.error('Error fetching salary categories:', error.message);
    }
};
