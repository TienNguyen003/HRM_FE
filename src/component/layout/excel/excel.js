import * as XLSX from 'xlsx';

/**
 * Exports an array of plain objects as an `.xlsx` file download.
 * Kept intentionally dependency-light: no style mutation, just data → sheet.
 */
export const exportExcel = (data, nameSheet, nameFile) => {
    return new Promise((resolve, reject) => {
        try {
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.json_to_sheet(data);
            XLSX.utils.book_append_sheet(workbook, worksheet, nameSheet);
            XLSX.writeFile(workbook, `${nameFile}.xlsx`);
            resolve('ok');
        } catch (error) {
            reject(error);
        }
    });
};
