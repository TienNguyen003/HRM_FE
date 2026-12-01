/**
 * Lightweight, dependency-free chart primitives built with inline SVG.
 *
 * The project ships no charting library, so these keep the dashboard charts
 * accessible, responsive and consistent with the HRM design tokens without
 * adding a dependency.
 *
 * BUG FIXED: the area gradient used a hard-coded `id="trendFill"`. Rendering
 * two TrendCharts on the same page produced duplicate SVG ids, so the second
 * chart could reference the first one's gradient. Ids are now generated per
 * instance with `useId()`.
 */
import { useId } from 'react';
import classNames from 'classnames/bind';

import styles from './charts.module.scss';
import { useTranslation } from 'react-i18next';

const cx = classNames.bind(styles);

/**
 * Chart palette — a single, harmonious set used by every chart so a page
 * never mixes two colour systems. Indigo leads (it is the product accent),
 * then the semantic tones, then two supporting hues.
 */
const PALETTE = ['#4f46e5', '#0ea5e9', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#e11d48', '#65a30d'];
const TONE_MAP = {
    success: '#16a34a',
    warning: '#f59e0b',
    danger: '#dc2626',
    info: '#0ea5e9',
    primary: '#4f46e5',
    neutral: '#94a3b8',
};

const valueOf = (item) => Number(item?.value ?? item?.total ?? 0) || 0;

/** Area + line chart used for employee growth trends. */
export function TrendChart({ data = [], xKey = 'month', yKey = 'total', height = 220, tone = 'primary', ariaLabel }) {
    const gradientId = `trend-fill-${useId().replace(/:/g, '')}`;
    const { t, i18n } = useTranslation('ui');

    const locale = i18n.language === 'vi' ? 'vi-VN' : 'en-US';

    const formatMonth = (value, locale) => {
        const date = new Date(value);

        return new Intl.DateTimeFormat(locale, {
            month: 'short',
            year: '2-digit',
        }).format(date);
    };

    const points = data.map((item) => ({
        label: formatMonth(item[xKey], locale),
        value: Number(item[yKey]) || 0,
    }));

    if (points.length < 2) {
        return <p className={cx('chartEmpty')}>{t('charts.trendEmpty')}</p>;
    }

    const width = 640;
    const padding = { top: 20, right: 16, bottom: 30, left: 20 };
    const values = points.map((point) => point.value);
    const max = Math.max(...values);
    const min = Math.min(...values);
    const range = max - min || 1;
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = height - padding.top - padding.bottom;

    const coords = points.map((point, index) => {
        const x = padding.left + (index / (points.length - 1)) * innerWidth;
        const y = padding.top + innerHeight - ((point.value - min) / range) * innerHeight;
        return { ...point, x, y };
    });

    const line = coords.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
    const area = `${line} L${coords[coords.length - 1].x.toFixed(1)},${padding.top + innerHeight} L${coords[0].x.toFixed(1)},${padding.top + innerHeight} Z`;
    const color = TONE_MAP[tone] || TONE_MAP.primary;    

    return (
        <figure className={cx('chart', 'trendChart')}>
            <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel || t('charts.trend')} preserveAspectRatio="xMidYMid meet">
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                        <stop offset="100%" stopColor={color} stopOpacity="0.02" />
                    </linearGradient>
                </defs>
                {[0, 0.5, 1].map((ratio) => (
                    <line
                        key={ratio}
                        x1={padding.left}
                        y1={padding.top + innerHeight * ratio}
                        x2={width - padding.right}
                        y2={padding.top + innerHeight * ratio}
                        className={cx('chartGridLine')}
                    />
                ))}
                <path d={area} fill={`url(#${gradientId})`} />
                <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                {coords.map((point) => (
                    <g key={point.label}>
                        <circle cx={point.x} cy={point.y} r="4" fill="#fff" stroke={color} strokeWidth="2">
                            <title>{`${point.label}: ${point.value}`}</title>
                        </circle>
                        <text x={point.x} y={height - 8} textAnchor="middle" className={cx('chartAxisText')}>
                            {point.label}
                        </text>
                        <text x={point.x} y={point.y - 12} textAnchor="middle" className={cx('chartValueText')}>
                            {point.value}
                        </text>
                    </g>
                ))}
            </svg>
        </figure>
    );
}

/** Horizontal bar list — easier to read than a pie for small categorical sets. */
export function BarListChart({ data = [], ariaLabel, showPercent = true }) {
    const { t } = useTranslation('ui');
    const items = data.filter((item) => valueOf(item) > 0);
    if (!items.length) return <p className={cx('chartEmpty')}>{t('charts.barEmpty')}</p>;
    const total = items.reduce((sum, item) => sum + valueOf(item), 0);

    return (
        <figure className={cx('chart', 'barChart')}>
            <ul className={cx('barList')} aria-label={ariaLabel || t('charts.bar')}>
                {items.map((item, index) => {
                    const value = valueOf(item);
                    const percent = total ? Math.round((value / total) * 100) : 0;
                    return (
                        <li className={cx('barRow')} key={item.name || index}>
                            <div className={cx('barLabel')}>
                                <span className={cx('barDot')} style={{ background: PALETTE[index % PALETTE.length] }} aria-hidden="true" />
                                <span>{item.name}</span>
                                {showPercent && <strong>{percent}%</strong>}
                            </div>
                            <div className={cx('barTrack')}>
                                <span className={cx('barFill')} style={{ width: `${percent}%`, background: PALETTE[index % PALETTE.length] }} />
                            </div>
                        </li>
                    );
                })}
            </ul>
        </figure>
    );
}

/** Donut chart with a centered total. */
export function DonutChart({ data = [], size = 168, thickness = 22, ariaLabel }) {
    const { t } = useTranslation('ui');
    const items = data.filter((item) => valueOf(item) > 0);
    const total = items.reduce((sum, item) => sum + valueOf(item), 0);
    if (!total) return <p className={cx('chartEmpty')}>{t('charts.empty')}</p>;

    const radius = (size - thickness) / 2;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (
        <figure className={cx('chart', 'donutChart')}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel || t('charts.donut')}>
                <g transform={`translate(${size / 2}, ${size / 2}) rotate(-90)`}>
                    {items.map((item, index) => {
                        const fraction = valueOf(item) / total;
                        const dash = fraction * circumference;
                        const segment = (
                            <circle
                                key={item.name || index}
                                cx="0"
                                cy="0"
                                r={radius}
                                fill="none"
                                stroke={PALETTE[index % PALETTE.length]}
                                strokeWidth={thickness}
                                strokeDasharray={`${dash} ${circumference - dash}`}
                                strokeDashoffset={-offset}
                            />
                        );
                        offset += dash;
                        return segment;
                    })}
                </g>
                <text x="50%" y="47%" textAnchor="middle" className={cx('donutTotal')}>
                    {total}
                </text>
                <text x="50%" y="63%" textAnchor="middle" className={cx('donutLabel')}>
                    {t('charts.total')}
                </text>
            </svg>
            <ul className={cx('donutLegend')}>
                {items.map((item, index) => (
                    <li key={item.name || index}>
                        <span className={cx('barDot')} style={{ background: PALETTE[index % PALETTE.length] }} aria-hidden="true" />
                        <span>{item.name}</span>
                        <strong>{valueOf(item)}</strong>
                    </li>
                ))}
            </ul>
        </figure>
    );
}
