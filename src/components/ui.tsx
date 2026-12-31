import React from 'react';
import {Check, ListChecks, Search, Trash2} from 'lucide-react';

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
    tabs: Array<{id: T; label: string; onIntent?: () => void}>;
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
                        onPointerEnter={tab.onIntent}
                        onPointerDown={tab.onIntent}
                        onFocus={tab.onIntent}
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
    disabled = false,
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
                disabled={disabled || loading}
                className={`icon-button ${variantClass} ${className}`}
                {...props}
            >
                {loading ? <span className="loading loading-spinner loading-sm" /> : children}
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

export function PaneTitle({title, count, action}: {title: string; count?: number; action?: React.ReactNode}) {
    return (
        <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-lg font-medium tracking-tight text-base-content">{title}</h1>
            <div className="flex items-center gap-2">
                {typeof count === 'number' && (
                    <span className="rounded-full border border-base-300 bg-base-100 px-2 py-0.5 text-[13px] font-medium text-base-content/55">
                        {count}
                    </span>
                )}
                {action}
            </div>
        </div>
    );
}

export function SelectionToggle({
    active,
    onClick,
    disabled = false,
}: {
    active: boolean;
    onClick: () => void;
    disabled?: boolean;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={onClick}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-base-300 bg-base-100 px-2.5 text-[13px] font-medium text-base-content/65 transition hover:bg-base-200 hover:text-base-content disabled:pointer-events-none disabled:opacity-40"
        >
            {active ? <Check className="size-3.5" /> : <ListChecks className="size-3.5" />}
            {active ? 'Done' : 'Select'}
        </button>
    );
}

export function SelectionCheckbox({checked}: {checked: boolean}) {
    return (
        <span
            className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border transition-colors ${
                checked
                    ? 'border-primary bg-primary text-primary-content'
                    : 'border-base-300 bg-base-100 text-transparent'
            }`}
            aria-hidden="true"
        >
            <Check className="size-3" strokeWidth={3} />
        </span>
    );
}

export function SelectionBar({
    selectedCount,
    allSelected,
    onToggleAll,
    onClear,
    disabled = false,
}: {
    selectedCount: number;
    allSelected: boolean;
    onToggleAll: () => void;
    onClear: () => void;
    disabled?: boolean;
}) {
    return (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5">
            <span className="shrink-0 text-[13px] font-medium tabular-nums text-base-content" aria-live="polite">
                {selectedCount} selected
            </span>
            <div className="flex items-center gap-0.5">
                <button
                    type="button"
                    className="rounded-md px-2 py-1 text-[13px] font-medium text-primary transition hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40"
                    onClick={onToggleAll}
                    disabled={disabled}
                >
                    {allSelected ? 'Deselect all' : 'Select all'}
                </button>
                <button
                    type="button"
                    className="rounded-md px-2 py-1 text-[13px] font-medium text-base-content/55 transition hover:bg-base-300/60 hover:text-base-content disabled:pointer-events-none disabled:opacity-40"
                    onClick={onClear}
                    disabled={disabled || selectedCount === 0}
                >
                    Clear
                </button>
            </div>
        </div>
    );
}

export function SelectionFooter({
    label,
    onClick,
    disabled = false,
    busy = false,
    children,
}: {
    label?: string;
    onClick?: () => void;
    disabled?: boolean;
    busy?: boolean;
    children?: React.ReactNode;
}) {
    return (
        <div className="flex items-center gap-2 border-t border-base-300 p-3">
            {children}
            {label && onClick && (
                <button
                    type="button"
                    className="btn btn-error btn-sm h-9 min-w-0 flex-1 gap-2"
                    disabled={disabled || busy}
                    onClick={onClick}
                >
                    {busy ? <span className="loading loading-spinner loading-xs" /> : <Trash2 className="size-4" />}
                    {label}
                </button>
            )}
        </div>
    );
}

export function TagChips({tags, max = 4}: {tags: string[]; max?: number}) {
    if (tags.length === 0) {
        return null;
    }

    const visible = tags.slice(0, max);
    const hiddenCount = tags.length - visible.length;

    return (
        <div className="mt-2 flex flex-wrap items-center gap-1">
            {visible.map((tag) => (
                <span
                    key={tag}
                    className="max-w-full truncate rounded-md border border-base-300/80 bg-base-200/60 px-1.5 py-0.5 text-[12px] leading-4 text-base-content/60"
                >
                    {tag}
                </span>
            ))}
            {hiddenCount > 0 && (
                <span className="text-[12px] leading-4 text-base-content/40">+{hiddenCount}</span>
            )}
        </div>
    );
}
