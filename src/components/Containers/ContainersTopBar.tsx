import React from 'react';
import {Search} from 'lucide-react';

interface ContainersTopBarProps {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    onFilterChange: (filter: string) => void;
    onToggleComposeGroups?: () => void;
    composeGroupsExpanded?: boolean;
    hasComposeGroups?: boolean;
}

function ContainersTopBar({ 
    searchQuery, 
    setSearchQuery, 
    onFilterChange, 
    onToggleComposeGroups,
    composeGroupsExpanded = false,
    hasComposeGroups = false
}: ContainersTopBarProps) {
    return (
        <div className="flex flex-row items-center space-x-2 w-full overflow-hidden">
            <div className="flex grow space-x-2">
                <label className="input input-sm flex items-center gap-2 w-full">
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        type="text"
                        className="grow w-full"
                        placeholder="Search..."
                    />
                    <Search className="size-4 opacity-70" />
                </label>

                <select className="select select-sm w-32 shrink-0"
                    onChange={(e) => { onFilterChange(e.target.value) }}
                >
                    <option defaultValue={"All"}>All</option>
                    <option>Running</option>
                    <option>Stopped</option>
                </select>
            </div>
        </div>
    );
}

export default ContainersTopBar;