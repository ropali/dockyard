import React from 'react';
import {Search} from 'lucide-react';

export function MasterDetail({list, children}: {list: React.ReactNode; children: React.ReactNode}) {
    return (
        <div className="app-panel">
            <aside className="list-pane">{list}</aside>
            <section className="detail-pane">{children}</section>
        </div>
    );
}

export function SearchField({
    value,
    onChange,
    placeholder,
    ariaLabel,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    ariaLabel?: string;
}) {
    return (
        <label className="flex h-9 items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <Search className="size-4 shrink-0 text-base-content/40" />
            <input
                value={value}
                onChange={(event) => onChange(event.target.value)}
                type="text"
                aria-label={ariaLabel ?? placeholder}
                className="min-w-0 flex-1 bg-transparent text-sm text-base-content outline-hidden placeholder:text-base-content/40 focus-visible:outline-hidden"
                placeholder={placeholder}
            />
        </label>
    );
}

export function TabBar<T extends string>({
    tabs,
    active,
    onChange,
}: {
    tabs: Array<{id: T; label: string}>;
    active: T;
    onChange: (id: T) => void;
}) {
    return (
        <div role="tablist" className="flex items-center gap-1 overflow-x-auto border-b border-base-300">
            {tabs.map((tab) => {
                const selected = tab.id === active;
                return (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => onChange(tab.id)}
                        className={`-mb-px shrink-0 border-b-2 px-3 pb-2.5 pt-2 text-sm font-medium transition-colors ${
                            selected
                                ? 'border-primary text-base-content'
                                : 'border-transparent text-base-content/50 hover:text-base-content'
                        }`}
                    >
                        {tab.label}
                    </button>
                );
            })}
        </div>
    );
}

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    label: string;
    loading?: boolean;
    variant?: 'default' | 'primary' | 'danger';
}

export function IconButton({
    label,
    loading = false,
    variant = 'default',
    children,
    className = '',
    ...props
}: IconButtonProps) {
    const variantClass =
        variant === 'primary'
            ? 'border-primary bg-primary text-primary-content hover:border-primary hover:bg-primary/90 hover:text-primary-content'
            : variant === 'danger'
              ? 'icon-button-danger'
              : '';

    return (
        <span className="tooltip tooltip-bottom" data-tip={label}>
            <button
                type="button"
                aria-label={label}
                aria-busy={loading || undefined}
                className={`icon-button ${variantClass} ${className}`}
                {...props}
            >
                {loading ? <span className="loading loading-spinner loading-xs" /> : children}
            </button>
        </span>
    );
}

export function StatusPill({
    tone = 'muted',
    children,
}: {
    tone?: 'success' | 'danger' | 'warning' | 'primary' | 'muted';
    children: React.ReactNode;
}) {
    const tones: Record<string, string> = {
        success: 'bg-success/10 text-success ring-success/20',
        danger: 'bg-error/10 text-error ring-error/20',
        warning: 'bg-warning/10 text-warning ring-warning/20',
        primary: 'bg-primary/10 text-primary ring-primary/20',
        muted: 'bg-base-200 text-base-content/60 ring-base-300',
    };
    const dots: Record<string, string> = {
        success: 'bg-success',
        danger: 'bg-error',
        warning: 'bg-warning',
        primary: 'bg-primary',
        muted: 'bg-base-content/40',
    };

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[13px] font-medium ring-1 ring-inset ${tones[tone]}`}
        >
            <span className={`size-1.5 rounded-full ${dots[tone]}`} />
            {children}
        </span>
    );
}

export function PaneTitle({title, count}: {title: string; count?: number}) {
    return (
        <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-lg font-medium tracking-tight text-base-content">{title}</h1>
            {typeof count === 'number' && (
                <span className="rounded-full border border-base-300 bg-base-100 px-2 py-0.5 text-[13px] font-medium text-base-content/55">
                    {count}
                </span>
            )}
        </div>
    );
}
