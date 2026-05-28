import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    Bell,
    BellRing,
    CalendarDays,
    CheckCircle2,
    Clock3,
    CreditCard,
    Eye,
    FileText,
    Filter,
    Inbox,
    Layers3,
    MailOpen,
    MessageCircle,
    Search,
    Settings,
    ShieldCheck,
    Sparkles,
    UserCog,
    X,
} from 'lucide-react';
import type { ComponentType, FormEvent } from 'react';
import { useMemo, useState } from 'react';

type NotificationItem = {
    id: number | string;
    type?: string | null;
    kind?: string | null;
    action_key?: string | null;
    severity?: 'info' | 'success' | 'warning' | 'danger' | string | null;
    audience?: string | null;
    privacy_scope?: string | null;
    title: string;
    message?: string | null;
    link?: string | null;
    read_at?: string | null;
    created_at?: string | null;
    is_unread?: boolean;
    actor?: {
        id?: number | string;
        name?: string | null;
        email?: string | null;
    } | null;
};

type PaginationLink = {
    url?: string | null;
    label?: string | null;
    active?: boolean;
};

type Feed = {
    data?: NotificationItem[];
    links?: PaginationLink[];
};

type Props = {
    notificationFeed?: Feed | NotificationItem[];
    notifications?: Feed | NotificationItem[];
    notificationFilters?: {
        q?: string;
        status?: 'all' | 'unread' | 'read' | string;
        kind?: string;
    };
    notificationStats?: Record<string, number | undefined>;
    automationLatest?: Feed | NotificationItem[];
    isClientNotificationCenter?: boolean;
    notificationKindOptions?: string[];
};

type IconComponent = ComponentType<{ className?: string }>;

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Notifications',
        href: '/notifications',
    },
];

const optionLabels: Record<string, string> = {
    all: 'All Types',
    automation: 'Automation',
    bookings: 'Bookings',
    payments: 'Payments',
    calendar: 'Calendar',
    services: 'Services',
    users: 'Users / Accounts',
    account: 'My Account',
    inquiries: 'Inquiries',
    mice: 'MICE',
    deadline: 'Deadlines',
    content: 'Content',
    system: 'System',
};

const statusTone: Record<string, string> = {
    all: 'border-[#d6b05c]/30 bg-[#d6b05c]/10 text-[#7a5520] dark:text-[#f4d894]',
    unread: 'border-amber-300/50 bg-amber-50 text-amber-700 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-200',
    read: 'border-emerald-300/50 bg-emerald-50 text-emerald-700 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-200',
};

function collection(value: unknown): NotificationItem[] {
    if (Array.isArray(value)) return value as NotificationItem[];

    if (value && typeof value === 'object' && Array.isArray((value as { data?: unknown[] }).data)) {
        return (value as { data: NotificationItem[] }).data;
    }

    return [];
}

function linksOf(value: unknown): PaginationLink[] {
    if (value && typeof value === 'object' && Array.isArray((value as { links?: PaginationLink[] }).links)) {
        return (value as { links: PaginationLink[] }).links;
    }

    return [];
}

function cleanLabel(value?: string | null) {
    return String(value || 'System')
        .replaceAll('_', ' ')
        .replaceAll('-', ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function compactDateTime(value?: string | null) {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    }).format(date);
}

function formatNumber(value?: number | string | null) {
    if (typeof value === 'number') {
        return new Intl.NumberFormat('en-PH').format(value);
    }

    const numeric = Number(value);
    if (Number.isFinite(numeric) && String(value).trim() !== '') {
        return new Intl.NumberFormat('en-PH').format(numeric);
    }

    return value ?? '0';
}

function notificationIcon(type?: string | null, kind?: string | null) {
    const normalized = `${type || ''} ${kind || ''}`.toLowerCase();

    if (normalized.includes('payment')) return CreditCard;
    if (normalized.includes('booking')) return ShieldCheck;
    if (normalized.includes('calendar')) return CalendarDays;
    if (normalized.includes('automation') || normalized.includes('deadline')) return BellRing;
    if (normalized.includes('mice')) return FileText;
    if (normalized.includes('inquiry')) return MessageCircle;
    if (normalized.includes('user') || normalized.includes('account') || normalized.includes('role')) return UserCog;
    if (normalized.includes('content')) return FileText;
    if (normalized.includes('system')) return Settings;

    return Bell;
}

function typeClass(type?: string | null, kind?: string | null) {
    const normalized = `${type || ''} ${kind || ''}`.toLowerCase();

    if (normalized.includes('payment')) return 'is-payment';
    if (normalized.includes('booking')) return 'is-booking';
    if (normalized.includes('calendar')) return 'is-calendar';
    if (normalized.includes('automation') || normalized.includes('deadline')) return 'is-automation';
    if (normalized.includes('mice')) return 'is-mice';
    if (normalized.includes('inquiry')) return 'is-deadline';

    return '';
}

function severityClass(severity?: string | null) {
    const normalized = String(severity || 'info').toLowerCase();

    if (['success', 'good', 'approved'].includes(normalized)) return 'is-good';
    if (['danger', 'error', 'rejected', 'declined'].includes(normalized)) return 'is-bad';
    if (['warning', 'warn', 'due'].includes(normalized)) return 'is-warn';

    return '';
}

function paginationLabel(label?: string | null) {
    return String(label || '')
        .replace(/<[^>]*>/g, '')
        .replace(/&laquo;|&raquo;/g, '')
        .trim();
}

function Pagination({ links }: { links: PaginationLink[] }) {
    if (!links.length) return null;

    return (
        <div className="flex flex-wrap gap-2 border-t border-slate-200/80 bg-slate-50/70 p-5 dark:border-white/10 dark:bg-white/[0.025]">
            {links.map((link, index) =>
                link.url ? (
                    <Link
                        key={`${link.label}-${index}`}
                        href={link.url}
                        preserveScroll
                        className={`rounded-xl border px-3 py-2 text-xs font-black transition ${
                            link.active
                                ? 'border-[#164734] bg-[#164734] text-white shadow-[0_12px_28px_rgba(22,71,52,0.22)] dark:border-[#f4d894] dark:bg-[#f4d894] dark:text-slate-950'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-[#d6b05c]/50 hover:text-[#7a5520] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/70 dark:hover:border-[#f4d894]/30 dark:hover:text-white'
                        }`}
                        aria-label={paginationLabel(link.label)}
                        dangerouslySetInnerHTML={{ __html: link.label || '' }}
                    />
                ) : (
                    <span
                        key={`${link.label}-${index}`}
                        className="rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-xs font-black text-slate-400 dark:border-white/10 dark:bg-white/[0.035] dark:text-white/28"
                        dangerouslySetInnerHTML={{ __html: link.label || '' }}
                    />
                ),
            )}
        </div>
    );
}

function StatCard({
    label,
    value,
    helper,
    icon: Icon,
    tone = 'emerald',
}: {
    label: string;
    value: number | string;
    helper: string;
    icon: IconComponent;
    tone?: 'emerald' | 'amber' | 'slate' | 'blue';
}) {
    const toneClass = {
        emerald: 'from-emerald-500/16 to-teal-500/8 text-emerald-700 dark:text-emerald-200',
        amber: 'from-amber-500/18 to-yellow-500/8 text-amber-700 dark:text-amber-200',
        slate: 'from-slate-500/14 to-slate-500/6 text-slate-700 dark:text-slate-200',
        blue: 'from-sky-500/16 to-blue-500/8 text-sky-700 dark:text-sky-200',
    }[tone];

    return (
        <article className="notification-kpi group relative overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white p-5 shadow-[0_20px_60px_rgba(15,23,42,0.08)] transition duration-300 hover:-translate-y-1 hover:border-[#d6b05c]/50 dark:border-white/10 dark:bg-[#11161d]">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#164734] via-[#d6b05c] to-[#7dd7c6] opacity-80" />
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                    <p className="backend-booking-label">{label}</p>
                    <strong className="mt-2 block truncate text-3xl font-black tracking-[-0.05em] text-slate-950 dark:text-white">
                        {formatNumber(value)}
                    </strong>
                </div>
                <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${toneClass}`}>
                    <Icon className="h-5 w-5" />
                </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-white/50">{helper}</p>
        </article>
    );
}

function ClientConversation({ feed, links }: { feed: NotificationItem[]; links: PaginationLink[] }) {
    return (
        <main className="notification-conversation-shell">
            <div className="notification-conversation-header">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[#e7f2f0] text-[#1f7465] dark:bg-white/10 dark:text-[#7dd7c6]">
                    <MessageCircle className="h-5 w-5" />
                </span>
                <div>
                    <p className="backend-booking-label">Private system conversation</p>
                    <h2>BCCC EASE System</h2>
                    <span>Only your own booking, payment, account, and system messages are shown here.</span>
                </div>
            </div>

            <div className="notification-conversation-thread">
                {feed.length > 0 ? (
                    feed.map((item) => {
                        const Icon = notificationIcon(item.type, item.kind);
                        const unread = item.is_unread || !item.read_at;

                        return (
                            <article key={item.id} className={`notification-chat-message ${unread ? 'is-unread' : ''}`}>
                                <div className="notification-chat-avatar">
                                    <Icon className="h-4 w-4" />
                                </div>
                                <div className="notification-chat-bubble">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`alh-status-chip ${severityClass(item.severity)}`}>{cleanLabel(item.severity || item.kind || item.type)}</span>
                                        {unread ? <span className="alh-status-chip is-warn">Unread</span> : null}
                                        <span className="booking-mini-pill"><Clock3 className="h-3.5 w-3.5" /> {compactDateTime(item.created_at)}</span>
                                    </div>
                                    <h3>{item.title}</h3>
                                    {item.message ? <p>{item.message}</p> : null}
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        <Link href={`/notifications/${item.id}/open`} className="alh-primary-button">
                                            <Eye className="h-4 w-4" />
                                            Open
                                        </Link>
                                    </div>
                                </div>
                            </article>
                        );
                    })
                ) : (
                    <div className="ops-empty-state">
                        <Bell className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
                        <h3>No private messages yet</h3>
                        <p>Your booking, payment, deadline, and account messages will appear here.</p>
                    </div>
                )}
            </div>

            <Pagination links={links} />
        </main>
    );
}

function NotificationFeedCard({ item, index }: { item: NotificationItem; index: number }) {
    const Icon = notificationIcon(item.type, item.kind);
    const unread = item.is_unread || !item.read_at;

    return (
        <article className={`notification-row group relative overflow-hidden rounded-[1.45rem] border bg-white/94 p-4 shadow-[0_16px_50px_rgba(15,23,42,0.07)] transition duration-300 hover:-translate-y-0.5 hover:border-[#d6b05c]/55 hover:shadow-[0_24px_70px_rgba(15,23,42,0.12)] dark:bg-white/[0.055] ${unread ? 'is-unread border-[#d6b05c]/45 dark:border-[#f4d894]/28' : 'border-slate-200/80 dark:border-white/10'}`}>
            {unread ? <div className="absolute inset-y-5 left-0 w-1 rounded-r-full bg-gradient-to-b from-[#d6b05c] to-[#164734]" /> : null}

            <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                    <div className={`notification-row-icon ${typeClass(item.type, item.kind)} grid h-12 w-12 place-items-center rounded-2xl`}>
                        <Icon className="h-5 w-5" />
                    </div>
                    <span className="absolute -right-2 -bottom-2 grid h-7 min-w-7 place-items-center rounded-full border border-slate-200 bg-white px-1 text-[10px] font-black text-slate-500 dark:border-white/10 dark:bg-[#0f141b] dark:text-white/48">
                        {index + 1}
                    </span>
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className={`alh-status-chip ${unread ? 'is-warn' : 'is-good'}`}>{unread ? 'Unread' : 'Read'}</span>
                        <span className={`alh-status-chip ${severityClass(item.severity)}`}>{cleanLabel(item.severity || 'info')}</span>
                        <span className="booking-mini-pill">{cleanLabel(item.kind || item.type)}</span>
                        <span className="booking-mini-pill"><Clock3 className="h-3.5 w-3.5" /> {compactDateTime(item.created_at)}</span>
                    </div>

                    <h3 className="mt-3 text-lg font-black tracking-[-0.03em] text-slate-950 dark:text-white">{item.title}</h3>
                    {item.message ? <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-white/60">{item.message}</p> : null}
                    {item.actor ? (
                        <p className="mt-3 text-[11px] font-black uppercase tracking-[0.16em] text-slate-400 dark:text-white/35">
                            Actor: {item.actor.name || 'System'} {item.actor.email ? `· ${item.actor.email}` : ''}
                        </p>
                    ) : null}
                </div>

                <div className="flex shrink-0 flex-col gap-2 sm:flex-row xl:flex-col 2xl:flex-row">
                    <Link href={`/notifications/${item.id}/open`} className="alh-primary-button justify-center whitespace-nowrap">
                        <Eye className="h-4 w-4" /> Open
                    </Link>
                    {item.link ? (
                        <a href={item.link} className="alh-secondary-button justify-center whitespace-nowrap">
                            Direct Link <ArrowRight className="h-4 w-4" />
                        </a>
                    ) : null}
                </div>
            </div>
        </article>
    );
}

function AutomationPanel({ automation }: { automation: NotificationItem[] }) {
    return (
        <section className="notification-panel overflow-hidden rounded-[1.6rem] border border-slate-200/80 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#11161d]">
            <div className="notification-panel-header border-b border-slate-200/80 bg-gradient-to-r from-slate-50 to-white p-5 dark:border-white/10 dark:from-white/[0.05] dark:to-transparent">
                <div>
                    <p className="backend-booking-label">Automation Latest</p>
                    <h2>Recent automation</h2>
                    <span>Deadline, lifecycle, and system-generated notices.</span>
                </div>
            </div>
            <div className="grid gap-3 p-5">
                {automation.length > 0 ? automation.map((item) => {
                    const Icon = notificationIcon(item.type, item.kind);

                    return (
                        <Link key={item.id} href={`/notifications/${item.id}/open`} className="notification-side-card group rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 transition hover:-translate-y-0.5 hover:border-[#d6b05c]/50 hover:bg-white dark:border-white/10 dark:bg-white/[0.035] dark:hover:bg-white/[0.07]">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#164734]/10 text-[#164734] dark:bg-[#7dd7c6]/10 dark:text-[#7dd7c6]">
                                <Icon className="h-4 w-4" />
                            </span>
                            <span>
                                <strong>{item.title}</strong>
                                <small>{compactDateTime(item.created_at)}</small>
                            </span>
                        </Link>
                    );
                }) : (
                    <div className="ops-empty-state !p-8">
                        <Sparkles className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-700" />
                        <h3>No automation alerts</h3>
                        <p>Lifecycle notifications will appear here.</p>
                    </div>
                )}
            </div>
        </section>
    );
}

function BreakdownPanel({ stats }: { stats: Record<string, number | undefined> }) {
    const rows = [
        ['Bookings', stats.bookings ?? 0, ShieldCheck],
        ['Payments', stats.payments ?? 0, CreditCard],
        ['Calendar', stats.calendar ?? 0, CalendarDays],
        ['Inquiries', stats.inquiries ?? 0, MessageCircle],
        ['MICE', stats.mice ?? 0, FileText],
        ['Users', stats.users ?? 0, UserCog],
        ['Content', stats.content ?? 0, Layers3],
        ['System', stats.system ?? 0, Settings],
    ] as Array<[string, number, IconComponent]>;

    const maxValue = Math.max(1, ...rows.map(([, value]) => Number(value) || 0));

    return (
        <section className="notification-panel overflow-hidden rounded-[1.6rem] border border-slate-200/80 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#11161d]">
            <div className="notification-panel-header border-b border-slate-200/80 bg-gradient-to-r from-slate-50 to-white p-5 dark:border-white/10 dark:from-white/[0.05] dark:to-transparent">
                <div>
                    <p className="backend-booking-label">Breakdown</p>
                    <h2>Notification types</h2>
                    <span>Quick count of system activity by module.</span>
                </div>
            </div>
            <div className="grid gap-3 p-5">
                {rows.map(([label, value, Icon]) => (
                    <div key={label} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.035]">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#164734] shadow-sm dark:bg-white/[0.07] dark:text-[#7dd7c6]">
                                    <Icon className="h-4 w-4" />
                                </span>
                                <span className="truncate text-sm font-bold text-slate-700 dark:text-white/72">{label}</span>
                            </div>
                            <strong className="text-sm font-black text-slate-950 dark:text-white">{formatNumber(value)}</strong>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-[#164734] via-[#d6b05c] to-[#7dd7c6]"
                                style={{ width: `${Math.max(4, (Number(value) / maxValue) * 100)}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}

export default function NotificationsIndex({
    notificationFeed,
    notifications,
    notificationFilters,
    notificationStats,
    automationLatest,
    isClientNotificationCenter = false,
    notificationKindOptions,
}: Props) {
    const feedSource = notificationFeed ?? notifications;
    const feed = useMemo(() => collection(feedSource), [feedSource]);
    const pageLinks = useMemo(() => linksOf(feedSource), [feedSource]);
    const automation = useMemo(() => collection(automationLatest), [automationLatest]);

    const [q, setQ] = useState(String(notificationFilters?.q ?? ''));
    const [status, setStatus] = useState(String(notificationFilters?.status ?? 'all'));
    const [kind, setKind] = useState(String(notificationFilters?.kind ?? 'all'));

    const stats = notificationStats ?? {};
    const unreadCount = stats.unread ?? feed.filter((item) => item.is_unread || !item.read_at).length;
    const readCount = stats.read ?? feed.filter((item) => !item.is_unread && item.read_at).length;
    const totalCount = stats.total ?? stats.all ?? feed.length;
    const kindOptions = (notificationKindOptions && notificationKindOptions.length > 0 ? notificationKindOptions : ['all', 'automation', 'bookings', 'payments', 'calendar', 'services', 'users', 'system']).map((value) => ({
        value,
        label: optionLabels[value] ?? cleanLabel(value),
    }));

    function applyFilters(event?: FormEvent<HTMLFormElement>) {
        event?.preventDefault();

        router.get('/notifications', {
            q: q || undefined,
            status: status && status !== 'all' ? status : undefined,
            kind: kind && kind !== 'all' ? kind : undefined,
        }, {
            preserveScroll: true,
            preserveState: true,
            replace: true,
        });
    }

    function resetFilters() {
        setQ('');
        setStatus('all');
        setKind('all');

        router.get('/notifications', {}, {
            preserveScroll: true,
            preserveState: true,
            replace: true,
        });
    }

    function quickFilter(value: string) {
        setKind(value);

        router.get('/notifications', {
            q: q || undefined,
            status: status && status !== 'all' ? status : undefined,
            kind: value !== 'all' ? value : undefined,
        }, { preserveScroll: false, preserveState: true, replace: true });
    }

    function markAllRead() {
        router.post('/notifications/read-all', {}, { preserveScroll: true });
    }

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Notifications" />

            <div className="notifications-responsive-page backend-admin-page space-y-5">
                <section className={isClientNotificationCenter ? 'notification-hero notification-hero-client' : 'notification-hero relative overflow-hidden rounded-[2rem] border border-[#d6b05c]/25 bg-[radial-gradient(circle_at_top_left,rgba(214,176,92,0.20),transparent_34%),linear-gradient(135deg,#0d1614_0%,#14231e_44%,#1f2937_100%)] p-5 text-white shadow-[0_28px_80px_rgba(15,23,42,0.22)] md:p-7'}>
                    {!isClientNotificationCenter ? (
                        <>
                            <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#7dd7c6]/14 blur-3xl" />
                            <div className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-[#d6b05c]/12 blur-3xl" />
                        </>
                    ) : null}

                    <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur">
                                {isClientNotificationCenter ? <MessageCircle className="h-6 w-6 text-[#7dd7c6]" /> : <Inbox className="h-6 w-6 text-[#f4d894]" />}
                            </span>
                            <div className="min-w-0">
                                <p className={isClientNotificationCenter ? 'backend-booking-label' : 'text-xs font-black uppercase tracking-[0.22em] text-[#f4d894]/85'}>Notifications</p>
                                <h1 className={isClientNotificationCenter ? undefined : 'mt-2 max-w-4xl text-2xl font-black tracking-[-0.05em] text-white md:text-4xl'}>
                                    {isClientNotificationCenter ? 'Your private BCCC EASE messages.' : 'System monitoring center.'}
                                </h1>
                                <span className={isClientNotificationCenter ? undefined : 'mt-3 block max-w-3xl text-sm leading-7 text-white/66'}>
                                    {isClientNotificationCenter
                                        ? 'This inbox works like a private conversation from the system. You only see your own booking, payment, deadline, and account updates.'
                                        : 'A polished admin inbox for booking, account, staff, manager, content, calendar, inquiry, payment, automation, and MICE activity.'}
                                </span>
                            </div>
                        </div>

                        <div className="relative z-10 flex flex-wrap gap-2">
                            {!isClientNotificationCenter ? (
                                <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-white/12 bg-white/10 px-4 text-xs font-black uppercase tracking-[0.16em] text-white/78 backdrop-blur">
                                    <Activity className="h-4 w-4 text-[#7dd7c6]" /> {formatNumber(totalCount)} Total Alerts
                                </span>
                            ) : null}
                            <button type="button" onClick={markAllRead} className={isClientNotificationCenter ? 'alh-primary-button' : 'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#f4d894] px-4 text-sm font-black text-[#17201b] shadow-[0_16px_40px_rgba(214,176,92,0.24)] transition hover:-translate-y-0.5 hover:bg-white'}>
                                <CheckCircle2 className="h-4 w-4" />
                                Mark All Read
                            </button>
                        </div>
                    </div>
                </section>

                <section className="notification-stat-grid grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <StatCard label="Total" value={totalCount} helper="Notifications visible to your current role." icon={Bell} tone="slate" />
                    <StatCard label="Unread" value={unreadCount} helper="Messages still requiring attention." icon={BellRing} tone="amber" />
                    <StatCard label="Read" value={readCount} helper="Already opened or marked read." icon={MailOpen} tone="emerald" />
                    <StatCard label={isClientNotificationCenter ? 'Private' : 'Automation'} value={isClientNotificationCenter ? 'Scoped' : (stats.automation ?? automation.length)} helper={isClientNotificationCenter ? 'Filtered to your account only.' : 'Lifecycle automation notifications.'} icon={Sparkles} tone="blue" />
                </section>

                <form onSubmit={applyFilters} className="notification-filter-grid notification-panel grid gap-3 rounded-[1.6rem] border border-slate-200/80 bg-white p-4 shadow-[0_20px_60px_rgba(15,23,42,0.08)] md:grid-cols-2 xl:grid-cols-[minmax(0,1.7fr)_180px_180px_auto_auto] dark:border-white/10 dark:bg-[#11161d]">
                    <div className="relative xl:col-span-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input value={q} onChange={(event) => setQ(event.target.value)} className="backend-booking-input pl-10" placeholder="Search notification title or message..." />
                    </div>

                    <select value={status} onChange={(event) => setStatus(event.target.value)} className="backend-booking-input">
                        <option value="all">All statuses</option>
                        <option value="unread">Unread</option>
                        <option value="read">Read</option>
                    </select>

                    <select value={kind} onChange={(event) => setKind(event.target.value)} className="backend-booking-input">
                        {kindOptions.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                    </select>

                    <button type="submit" className="alh-primary-button justify-center"><Filter className="h-4 w-4" /> Apply</button>
                    <button type="button" onClick={resetFilters} className="alh-secondary-button justify-center"><X className="h-4 w-4" /> Reset</button>
                </form>

                <section className="notification-panel rounded-[1.6rem] border border-slate-200/80 bg-white/92 p-3 shadow-[0_16px_50px_rgba(15,23,42,0.07)] dark:border-white/10 dark:bg-[#11161d]">
                    <div className="flex flex-wrap items-center gap-2">
                        {kindOptions.slice(0, 10).map((option) => (
                            <button
                                key={`quick-${option.value}`}
                                type="button"
                                onClick={() => quickFilter(option.value)}
                                className={`rounded-full border px-3 py-1.5 text-xs font-black uppercase tracking-[0.14em] transition hover:-translate-y-0.5 ${kind === option.value ? 'border-[#164734] bg-[#164734] text-white shadow-[0_12px_28px_rgba(22,71,52,0.18)] dark:border-[#f4d894] dark:bg-[#f4d894] dark:text-slate-950' : (statusTone[option.value] ?? 'border-slate-200 bg-slate-100 text-slate-600 hover:border-[#d6b05c]/50 hover:bg-white dark:border-white/10 dark:bg-white/[0.055] dark:text-white/60 dark:hover:bg-white/[0.09]')}`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </section>

                {isClientNotificationCenter ? (
                    <ClientConversation feed={feed} links={pageLinks} />
                ) : (
                    <section className="notification-monitoring-layout grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
                        <main className="notification-panel overflow-hidden rounded-[1.6rem] border border-slate-200/80 bg-slate-50/60 shadow-[0_20px_70px_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-[#0f141b]">
                            <div className="notification-panel-header border-b border-slate-200/80 bg-white p-5 dark:border-white/10 dark:bg-white/[0.045]">
                                <div>
                                    <p className="backend-booking-label">Monitoring Feed</p>
                                    <h2>{formatNumber(feed.length)} visible notification{feed.length === 1 ? '' : 's'}</h2>
                                    <span>Newest admin notifications are grouped into readable cards for faster review.</span>
                                </div>
                            </div>

                            <div className="grid gap-4 p-4 md:p-5">
                                {feed.length > 0 ? (
                                    feed.map((item, index) => <NotificationFeedCard key={item.id} item={item} index={index} />)
                                ) : (
                                    <div className="ops-empty-state rounded-[1.5rem] bg-white dark:bg-white/[0.035]">
                                        <Bell className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
                                        <h3>No notifications found</h3>
                                        <p>System and booking notifications will appear here when available.</p>
                                    </div>
                                )}
                            </div>

                            <Pagination links={pageLinks} />
                        </main>

                        <aside className="space-y-5">
                            <AutomationPanel automation={automation} />
                            <BreakdownPanel stats={stats} />
                        </aside>
                    </section>
                )}
            </div>
        </AppLayout>
    );
}
