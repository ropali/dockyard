import React from 'react';
import {SearchField} from '../ui';

interface ImagesTopBarProps {
    searchQuery: string;
    setSearchQuery: (searchQuery: string) => void;
}

function ImagesTopBar({ searchQuery, setSearchQuery }: ImagesTopBarProps) {
    return (
        <div className="w-full">
            <SearchField
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search images"
                ariaLabel="Search images"
            />
        </div>
    );
}

export default ImagesTopBar;
