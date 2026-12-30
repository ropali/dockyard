import React from 'react';
import {SearchField} from '../ui';

interface ContainersTopBarProps {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    filter: string;
    onFilterChange: (filter: string) => void;
}

function ContainersTopBar({
    searchQuery,
    setSearchQuery,
    filter,
    onFilterChange,
}: ContainersTopBarProps) {
    return (
        <div className="flex flex-row items-center gap-2 w-full">
            <div className="min-w-0 flex-1">
                <SearchField
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search containers"
                    ariaLabel="Search containers"
                />
            </div>
            <select
                className="form-select h-9 w-[112px] shrink-0"
                aria-label="Filter containers"
                value={filter}
                onChange={(event) => onFilterChange(event.target.value)}
            >
                <option value="All">All</option>
                <option value="Running">Running</option>
                <option value="Stopped">Stopped</option>
            </select>
        </div>
    );
}

export default ContainersTopBar;
