import { useTranslation } from 'react-i18next';

const People = () => {
    const { t } = useTranslation(['dashboardPeople', 'translation']);
    return (
        <div>
            <h2>{t('peopleTitle', 'People')}</h2>
            <p>{t('peopleSub', 'People page - under construction')}</p>
        </div>
    );
};

export default People;