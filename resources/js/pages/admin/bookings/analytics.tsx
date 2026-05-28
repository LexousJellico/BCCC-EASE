import {
    ResourceActionLink,
    ResourcePageShell,
    ResourceSection,
} from '@/components/admin-resource/resource-page-shell';
import type { BreadcrumbItem } from '@/types';
import { usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    BarChart3,
    CalendarDays,
    CheckCircle2,
    Clock3,
    CreditCard,
    FileBarChart,
    LineChart,
    Minus,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';

type AnalyticsSummary = Record<string, number | string | undefined>;

type BreakdownItem = {
    label?: string;
    booking_status?: string;
    status?: string;
    total?: number;
    count?: number;
    value?: number;
};

type MonthlyTrendItem = {
    key?: string;
    month?: string;
    label?: string;
    month_index?: number;
    year?: number;
    is_future?: boolean;
    total?: number;
    count?: number;
    value?: number;
    bookings?: number;
    guests?: number;
    revenue?: number | string;
    confirmed_revenue?: number | string;
    unpaid_balance?: number | string;
    status_counts?: Record<string, number>;
    payment_counts?: Record<string, number>;
};

type WorkloadItem = {
    label?: string;
    date?: string;
    bookings?: number;
    guests?: number;
};

type PageProps = {
    summary?: AnalyticsSummary;
    statusCounts?: BreakdownItem[];
    statusBreakdown?: BreakdownItem[];
    paymentBreakdown?: BreakdownItem[];
    monthly?: MonthlyTrendItem[];
    monthlyTrend?: MonthlyTrendItem[];
    upcomingWorkload?: WorkloadItem[];
};

type ChartSeries = {
    key: string;
    label: string;
    values: Array<number | null>;
    color: string;
    money?: boolean;
};

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Booking Analytics', href: '/admin/bookings/analytics' },
];

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const palette = ['#9d7b3d', '#2f6b4f', '#b45309', '#7c3aed', '#dc2626', '#2563eb', '#be185d', '#0f766e', '#475569', '#ca8a04'];
const bookingStatusOrder = ['pending', 'confirmed', 'active', 'completed', 'cancelled', 'declined'];
const paymentStatusOrder = ['unpaid', 'pending', 'partial', 'submitted', 'confirmed', 'paid', 'overdue', 'refunded'];

function num(value?: number | string) {
    const parsed = Number(value ?? 0);

    return Number.isFinite(parsed) ? parsed : 0;
}

function money(value?: number | string) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
        maximumFractionDigits: 0,
    }).format(num(value));
}

function compactMoney(value?: number | string) {
    const amount = num(value);

    if (Math.abs(amount) >= 1_000_000_000) {
        return `₱${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 }).format(amount / 1_000_000_000)}B`;
    }

    if (Math.abs(amount) >= 1_000_000) {
        return `₱${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 }).format(amount / 1_000_000)}M`;
    }

    return money(amount);
}

function cleanLabel(value?: string) {
    return String(value || 'Unknown')
        .replaceAll('_', ' ')
        .replaceAll('-', ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function percentChange(current: number, previous: number) {
    if (previous <= 0 && current <= 0) {
        return 0;
    }

    if (previous <= 0) {
        return 100;
    }

    return ((current - previous) / previous) * 100;
}

function getMonthIndex(item: MonthlyTrendItem, index: number) {
    const explicit = Number(item.month_index ?? 0);

    if (explicit >= 1 && explicit <= 12) {
        return explicit - 1;
    }

    const keyMonth = Number(String(item.key ?? '').split('-')[1]);

    if (keyMonth >= 1 && keyMonth <= 12) {
        return keyMonth - 1;
    }

    const labelIndex = monthLabels.findIndex((label) => label.toLowerCase() === String(item.label ?? item.month ?? '').slice(0, 3).toLowerCase());

    return labelIndex >= 0 ? labelIndex : index;
}

function makeYearMonths(items: MonthlyTrendItem[]) {
    const rows = monthLabels.map((label, index) => ({
        key: `${index + 1}`,
        label,
        month: label,
        month_index: index + 1,
        is_future: index + 1 > new Date().getMonth() + 1,
        bookings: 0,
        guests: 0,
        revenue: 0,
        confirmed_revenue: 0,
        unpaid_balance: 0,
        status_counts: {} as Record<string, number>,
        payment_counts: {} as Record<string, number>,
    }));

    items.forEach((item, index) => {
        const monthIndex = getMonthIndex(item, index);

        if (monthIndex < 0 || monthIndex > 11) {
            return;
        }

        rows[monthIndex] = {
            ...rows[monthIndex],
            ...item,
            label: item.label || monthLabels[monthIndex],
            bookings: num(item.bookings ?? item.value ?? item.total ?? item.count),
            guests: num(item.guests),
            revenue: num(item.revenue ?? item.confirmed_revenue),
            confirmed_revenue: num(item.confirmed_revenue),
            unpaid_balance: num(item.unpaid_balance),
            status_counts: item.status_counts ?? {},
            payment_counts: item.payment_counts ?? {},
            is_future: Boolean(item.is_future ?? rows[monthIndex].is_future),
        };
    });

    return rows;
}

function linePath(points: Array<{ x: number; y: number }>) {
    return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
}

function ChartShell({ title, eyebrow, description, children, footer }: { title: string; eyebrow: string; description: string; children: ReactNode; footer?: ReactNode }) {
    return (
        <article className="group relative overflow-hidden rounded-[1.7rem] border border-[#eadcc2]/85 bg-[#fffaf0]/78 p-4 shadow-[0_22px_70px_rgba(47,37,23,0.08)] backdrop-blur dark:border-white/10 dark:bg-white/[0.045]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(157,123,61,0.16),transparent_42%),linear-gradient(135deg,rgba(255,255,255,0.42),transparent_35%)] opacity-80 dark:bg-[radial-gradient(circle_at_top_right,rgba(241,216,155,0.12),transparent_42%)]" />
            <div className="relative">
                <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9d7b3d] dark:text-[#f1d89b]">{eyebrow}</p>
                        <h3 className="mt-1 text-2xl font-semibold tracking-[-0.055em] text-[#21180d] dark:text-white">{title}</h3>
                        <p className="mt-2 max-w-2xl text-xs leading-6 text-[#7a6b55] dark:text-white/52">{description}</p>
                    </div>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-[#d6b56d]/60 bg-white/70 text-[#8b672d] shadow-sm dark:border-white/10 dark:bg-white/10 dark:text-[#f1d89b]">
                        <LineChart className="h-5 w-5" />
                    </span>
                </div>
                {children}
                {footer ? <div className="mt-4">{footer}</div> : null}
            </div>
        </article>
    );
}

function EmptyChart({ message }: { message: string }) {
    return (
        <p className="rounded-[1.25rem] border border-dashed border-[#d9c7a6]/80 bg-[#fffaf0]/58 p-6 text-center text-sm font-semibold text-[#21180d] dark:border-white/10 dark:bg-white/[0.035] dark:text-white">
            {message}
        </p>
    );
}

function LineGraph({ series, labels, moneyAxis = false, hideFuture = true }: { series: ChartSeries[]; labels: string[]; moneyAxis?: boolean; hideFuture?: boolean }) {
    const width = 920;
    const height = 270;
    const padding = { top: 18, right: 28, bottom: 44, left: 54 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const visibleValues = series.flatMap((item) => item.values.filter((value) => value !== null && Number.isFinite(value)) as number[]);
    const max = Math.max(...visibleValues, 1);
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((factor) => Math.ceil(max * factor));

    if (series.length === 0 || visibleValues.length === 0) {
        return <EmptyChart message="No chart data available yet." />;
    }

    return (
        <div className="overflow-x-auto rounded-[1.35rem] border border-[#eadcc2]/80 bg-white/72 p-3 dark:border-white/10 dark:bg-black/10">
            <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[46rem] w-full" role="img" aria-label="Yearly analytics line graph">
                <defs>
                    <linearGradient id="analyticsGridFade" x1="0" x2="1" y1="0" y2="1">
                        <stop offset="0%" stopColor="#9d7b3d" stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#9d7b3d" stopOpacity="0" />
                    </linearGradient>
                </defs>
                <rect x="0" y="0" width={width} height={height} rx="24" fill="url(#analyticsGridFade)" />

                {yTicks.map((tick) => {
                    const y = padding.top + chartHeight - (tick / max) * chartHeight;

                    return (
                        <g key={tick}>
                            <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#d9c7a6" strokeDasharray="5 8" strokeOpacity="0.58" />
                            <text x={padding.left - 10} y={y + 4} textAnchor="end" className="fill-[#8a7a63] text-[10px] font-semibold dark:fill-white/45">
                                {moneyAxis ? compactMoney(tick) : tick}
                            </text>
                        </g>
                    );
                })}

                {labels.map((label, index) => {
                    const x = padding.left + (index / Math.max(labels.length - 1, 1)) * chartWidth;
                    const future = hideFuture && index + 1 > new Date().getMonth() + 1;

                    return (
                        <g key={`${label}-${index}`}>
                            <line x1={x} x2={x} y1={padding.top} y2={height - padding.bottom} stroke="#eadcc2" strokeOpacity={future ? 0.24 : 0.5} />
                            <text x={x} y={height - 17} textAnchor="middle" className={future ? 'fill-[#b8aa91] text-[10px] font-bold dark:fill-white/25' : 'fill-[#6e604c] text-[10px] font-bold dark:fill-white/55'}>
                                {label}
                            </text>
                        </g>
                    );
                })}

                {series.map((item) => {
                    const points = item.values
                        .map((value, index) => {
                            if (value === null || !Number.isFinite(value)) {
                                return null;
                            }

                            const x = padding.left + (index / Math.max(labels.length - 1, 1)) * chartWidth;
                            const y = padding.top + chartHeight - (value / max) * chartHeight;

                            return { x, y, value };
                        })
                        .filter(Boolean) as Array<{ x: number; y: number; value: number }>;

                    if (points.length === 0) {
                        return null;
                    }

                    return (
                        <g key={item.key}>
                            <path d={linePath(points)} fill="none" stroke={item.color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                            {points.map((point, index) => (
                                <g key={`${item.key}-${index}`}>
                                    <circle cx={point.x} cy={point.y} r="4.2" fill="#fffaf0" stroke={item.color} strokeWidth="2.5" />
                                    {index === points.length - 1 ? (
                                        <text x={Math.min(point.x + 12, width - padding.right)} y={Math.max(point.y - 8, 14)} className="fill-[#21180d] text-[10px] font-bold dark:fill-white">
                                            {item.money ? compactMoney(point.value) : point.value}
                                        </text>
                                    ) : null}
                                </g>
                            ))}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

function Legend({ series }: { series: ChartSeries[] }) {
    return (
        <div className="flex flex-wrap gap-2">
            {series.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-2 rounded-full border border-[#eadcc2]/80 bg-white/72 px-3 py-1 text-xs font-semibold text-[#5e503f] dark:border-white/10 dark:bg-white/[0.055] dark:text-white/62">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.label}
                </span>
            ))}
        </div>
    );
}

function MetricCard({ label, value, description, icon: Icon, tone = 'default', children }: { label: string; value: ReactNode; description?: string; icon?: typeof CalendarDays; tone?: 'default' | 'warning' | 'success' | 'danger'; children?: ReactNode }) {
    const toneClass = {
        default: 'from-[#fffaf0] to-white text-[#8b672d] dark:from-white/10 dark:to-white/[0.035] dark:text-[#f1d89b]',
        warning: 'from-[#fff7ed] to-white text-[#b45309] dark:from-orange-500/10 dark:to-white/[0.035] dark:text-orange-200',
        success: 'from-[#ecfdf5] to-white text-[#047857] dark:from-emerald-500/10 dark:to-white/[0.035] dark:text-emerald-200',
        danger: 'from-[#fef2f2] to-white text-[#dc2626] dark:from-red-500/10 dark:to-white/[0.035] dark:text-red-200',
    }[tone];

    return (
        <article className="relative overflow-hidden rounded-[1.45rem] border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.055]">
            <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${toneClass} opacity-70`} />
            <div className="relative flex h-full flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9d7b3d] dark:text-[#f1d89b]">{label}</p>
                        <div className="mt-2 break-words text-[clamp(1.45rem,2.45vw,2.35rem)] font-semibold leading-none tracking-[-0.06em] text-[#21180d] dark:text-white">
                            {value}
                        </div>
                    </div>

                    {Icon ? (
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#d6b56d]/60 bg-white/70 text-[#8b672d] dark:border-white/10 dark:bg-white/10 dark:text-[#f1d89b]">
                            <Icon className="h-5 w-5" />
                        </span>
                    ) : null}
                </div>

                {children ? <div>{children}</div> : null}
                {description ? <p className="text-sm leading-6 text-[#6e604c] dark:text-white/56">{description}</p> : null}
            </div>
        </article>
    );
}

function MonthlyRateCard({ currentBookings, previousBookings, currentRevenue, previousRevenue }: { currentBookings: number; previousBookings: number; currentRevenue: number; previousRevenue: number }) {
    const bookingChange = percentChange(currentBookings, previousBookings);
    const revenueDelta = currentRevenue - previousRevenue;
    const improving = bookingChange > 0 || revenueDelta > 0;
    const declining = bookingChange < 0 || revenueDelta < 0;
    const Icon = improving ? ArrowUpRight : declining ? ArrowDownRight : Minus;
    const tone = improving ? 'success' : declining ? 'danger' : 'default';

    return (
        <MetricCard
            label="Monthly Growth Rate"
            value={`${bookingChange > 0 ? '+' : ''}${bookingChange.toFixed(1)}%`}
            description="Compared with the previous month."
            icon={Icon}
            tone={tone}
        >
            <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-[#eadcc2]/75 bg-white/70 p-3 dark:border-white/10 dark:bg-black/10">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8a7a63] dark:text-white/45">Bookings</p>
                    <p className="mt-1 text-lg font-semibold text-[#21180d] dark:text-white">{currentBookings}</p>
                </div>
                <div className="rounded-2xl border border-[#eadcc2]/75 bg-white/70 p-3 dark:border-white/10 dark:bg-black/10">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8a7a63] dark:text-white/45">Revenue</p>
                    <p className="mt-1 text-lg font-semibold text-[#21180d] dark:text-white">{revenueDelta >= 0 ? '+' : ''}{compactMoney(revenueDelta)}</p>
                </div>
            </div>
        </MetricCard>
    );
}

function buildCategorySeries(monthly: ReturnType<typeof makeYearMonths>, category: 'status_counts' | 'payment_counts', order: string[]) {
    const discovered = Array.from(new Set(monthly.flatMap((month) => Object.keys(month[category] ?? {}))));
    const keys = [...order.filter((key) => discovered.includes(key)), ...discovered.filter((key) => !order.includes(key))].slice(0, 8);

    return keys.map((key, index) => ({
        key,
        label: cleanLabel(key),
        values: monthly.map((month) => (month.is_future ? null : num(month[category]?.[key]))),
        color: palette[index % palette.length],
    }));
}

export default function AdminBookingAnalytics() {
    const { props } = usePage<PageProps>();
    const summary = props.summary ?? {};

    const statusCounts = (props.statusBreakdown ?? props.statusCounts ?? []).map((item) => ({
        label: cleanLabel(item.label || item.booking_status || item.status),
        value: num(item.value ?? item.total ?? item.count),
    }));

    const paymentCounts = (props.paymentBreakdown ?? []).map((item) => ({
        label: cleanLabel(item.label || item.status),
        value: num(item.value ?? item.total ?? item.count),
    }));

    const monthly = makeYearMonths(props.monthlyTrend ?? props.monthly ?? []);
    const elapsedMonths = monthly.filter((item) => !item.is_future);
    const currentMonthIndex = Math.max(elapsedMonths.length - 1, 0);
    const previousMonthIndex = Math.max(currentMonthIndex - 1, 0);
    const currentMonth = monthly[currentMonthIndex] ?? monthly[0];
    const previousMonth = monthly[previousMonthIndex] ?? monthly[0];
    const averageMonthlyBookings = elapsedMonths.length ? Math.round(elapsedMonths.reduce((sum, item) => sum + num(item.bookings), 0) / elapsedMonths.length) : 0;
    const averageMonthlyGuests = elapsedMonths.length ? Math.round(elapsedMonths.reduce((sum, item) => sum + num(item.guests), 0) / elapsedMonths.length) : 0;
    const currentMonthlyRevenue = num(currentMonth?.revenue);

    const totalBookingSeries: ChartSeries[] = [
        {
            key: 'bookings',
            label: 'Bookings',
            values: monthly.map((item) => (item.is_future ? null : num(item.bookings))),
            color: '#9d7b3d',
        },
        {
            key: 'guests',
            label: 'Guests',
            values: monthly.map((item) => (item.is_future ? null : num(item.guests))),
            color: '#2563eb',
        },
    ];

    const revenueSeries: ChartSeries[] = [
        {
            key: 'total_revenue',
            label: 'Total Revenue',
            values: monthly.map((item) => (item.is_future ? null : num(item.revenue))),
            color: '#2f6b4f',
            money: true,
        },
        {
            key: 'unpaid_balance',
            label: 'Unpaid Balance',
            values: monthly.map((item) => (item.is_future ? null : num(item.unpaid_balance))),
            color: '#dc2626',
            money: true,
        },
    ];

    const statusSeries = buildCategorySeries(monthly, 'status_counts', bookingStatusOrder);
    const paymentSeries = buildCategorySeries(monthly, 'payment_counts', paymentStatusOrder);
    const totalRevenue = num(summary.total_revenue ?? summary.net_booking_total ?? summary.confirmed_revenue);
    const totalUnpaid = num(summary.total_unpaid_balance ?? summary.outstanding_balance);

    return (
        <ResourcePageShell
            title="Booking Analytics"
            eyebrow="Review & Reports"
            icon={BarChart3}
            breadcrumbs={breadcrumbs}
            subtitle="Clean year-wide booking volume, payment compliance, total revenue, unpaid balance, monthly movement, and operational workload from the booking database."
            actions={
                <>
                    <ResourceActionLink href="/admin/bookings" variant="secondary">Bookings</ResourceActionLink>
                    <ResourceActionLink href="/admin/bookings/analytics/print" variant="secondary">Print</ResourceActionLink>
                    <ResourceActionLink href="/admin/bookings/analytics/export">Export CSV</ResourceActionLink>
                </>
            }
        >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
                <MetricCard label="Total Bookings" value={num(summary.total_bookings)} description="All matching booking records." icon={CalendarDays} />
                <MetricCard label="Pending" value={num(summary.pending)} description="Requests needing action." icon={Clock3} />
                <MetricCard label="Confirmed" value={num(summary.confirmed) + num(summary.active)} description="Confirmed or active." icon={CheckCircle2} tone="success" />
                <MetricCard label="Completed" value={num(summary.completed)} description="Finished records." icon={FileBarChart} />
                <MetricCard label="Guests" value={num(summary.total_guests)} description="Total estimated guests." icon={Users} />
                <MetricCard label="Total Revenue" value={money(totalRevenue)} description="Total net booking amount." icon={CreditCard} tone="success" />
                <MetricCard label="Total Unpaid Balance" value={money(totalUnpaid)} description="Remaining unpaid booking balance." icon={AlertTriangle} tone={totalUnpaid > 0 ? 'warning' : 'default'} />
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Average Monthly Bookings" value={averageMonthlyBookings} description="Average booking count from January to the current month." icon={CalendarDays} />
                <MetricCard label="Average Monthly Guests" value={averageMonthlyGuests} description="Average estimated guest count from January to the current month." icon={Users} />
                <MetricCard label="Monthly Revenue" value={money(currentMonthlyRevenue)} description={`${currentMonth?.label ?? 'Current month'} total booking revenue.`} icon={CreditCard} tone="success" />
                <MonthlyRateCard currentBookings={num(currentMonth?.bookings)} previousBookings={num(previousMonth?.bookings)} currentRevenue={currentMonthlyRevenue} previousRevenue={num(previousMonth?.revenue)} />
            </div>

            <ResourceSection
                className="mt-5"
                title="Yearly analytics movement"
                eyebrow="January to December"
                description="All lower analytics cards now use the same clean line-graph style. Future months remain visible for planning, but the live lines stop at the current month."
            >
                <div className="grid gap-5 xl:grid-cols-2">
                    <ChartShell title="Monthly Booking & Guest Movement" eyebrow="Monthly" description="Bookings and estimated guests across the current year.">
                        <LineGraph series={totalBookingSeries} labels={monthLabels} />
                        <Legend series={totalBookingSeries} />
                    </ChartShell>

                    <ChartShell title="Monthly Revenue & Unpaid Balance" eyebrow="Revenue" description="Total booking revenue and remaining unpaid balance by month.">
                        <LineGraph series={revenueSeries} labels={monthLabels} moneyAxis />
                        <Legend series={revenueSeries} />
                    </ChartShell>

                    <ChartShell title="Booking Status by Month" eyebrow="Booking Status" description="Status movement categorized month-by-month across the whole year.">
                        <LineGraph series={statusSeries} labels={monthLabels} />
                        <Legend series={statusSeries} />
                    </ChartShell>

                    <ChartShell title="Payment Status by Month" eyebrow="Payment Status" description="Payment status movement categorized month-by-month across the whole year.">
                        <LineGraph series={paymentSeries} labels={monthLabels} />
                        <Legend series={paymentSeries} />
                    </ChartShell>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {statusCounts.slice(0, 4).map((item, index) => (
                        <div key={item.label} className="rounded-[1.2rem] border border-[#eadcc2]/80 bg-[#fffaf0]/65 p-4 dark:border-white/10 dark:bg-white/[0.035]">
                            <div className="flex items-center justify-between gap-3">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#21180d] dark:text-white">
                                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} />
                                    {item.label}
                                </span>
                                <span className="text-xl font-semibold text-[#21180d] dark:text-white">{item.value}</span>
                            </div>
                        </div>
                    ))}
                    {paymentCounts.slice(0, Math.max(0, 4 - statusCounts.slice(0, 4).length)).map((item, index) => (
                        <div key={item.label} className="rounded-[1.2rem] border border-[#eadcc2]/80 bg-[#fffaf0]/65 p-4 dark:border-white/10 dark:bg-white/[0.035]">
                            <div className="flex items-center justify-between gap-3">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#21180d] dark:text-white">
                                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette[(index + 4) % palette.length] }} />
                                    {item.label}
                                </span>
                                <span className="text-xl font-semibold text-[#21180d] dark:text-white">{item.value}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </ResourceSection>
        </ResourcePageShell>
    );
}
