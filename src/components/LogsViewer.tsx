import React, {useState} from 'react';

import {CircleArrowDown, CircleArrowUp, WrapText} from "lucide-react";

import {LogViewer, LogViewerSearch} from '@patternfly/react-log-viewer';
import {Toolbar, ToolbarContent, ToolbarGroup, ToolbarItem} from '@patternfly/react-core';

interface LogsViewerProps {
    logs: string[];
}

const toolbarButton = "inline-flex size-8 items-center justify-center rounded-md text-base-content/55 transition hover:bg-base-300/60 hover:text-base-content disabled:pointer-events-none disabled:opacity-35";

const LogsViewer = ({ logs }: LogsViewerProps) => {
    const [isTextWrapped, setIsTextWrapped] = useState(false);
    const [scrollTo, setScrollTo] = useState(0);

    if (logs.length === 0) {
        return (
            <div className="log-console flex h-full items-center justify-center text-sm text-base-content/45">
                No logs to display.
            </div>
        );
    }

    const toolbar = (
        <Toolbar className="w-full">
            <ToolbarContent className="flex w-full items-center gap-2 bg-transparent">
                <ToolbarItem className="min-w-0 flex-1">
                    <LogViewerSearch placeholder="Search logs" minSearchChars={3}/>
                </ToolbarItem>
                <ToolbarGroup align={{ default: 'alignRight' }}>
                    <ToolbarItem>
                        <div className="flex items-center gap-1 rounded-lg border border-base-300 bg-base-100 p-0.5">
                            <button
                                type="button"
                                className={toolbarButton}
                                aria-label="Scroll to bottom"
                                title="Scroll to bottom"
                                onClick={() => setScrollTo(logs.length)}
                            >
                                <CircleArrowDown className="size-4" />
                            </button>
                            <button
                                type="button"
                                className={toolbarButton}
                                aria-label="Scroll to top"
                                title="Scroll to top"
                                onClick={() => setScrollTo(1)}
                            >
                                <CircleArrowUp className="size-4" />
                            </button>
                            <button
                                type="button"
                                className={`${toolbarButton} ${isTextWrapped ? 'bg-primary text-primary-content ring-1 ring-primary/25 hover:bg-primary/90 hover:text-primary-content' : ''}`}
                                aria-label={isTextWrapped ? 'Unwrap text' : 'Wrap text'}
                                aria-pressed={isTextWrapped}
                                title={isTextWrapped ? 'Unwrap text' : 'Wrap text'}
                                onClick={() => setIsTextWrapped(!isTextWrapped)}
                            >
                                <WrapText className="size-4" />
                            </button>
                        </div>
                    </ToolbarItem>
                </ToolbarGroup>
            </ToolbarContent>
        </Toolbar>
    );

    return (
        <div className="log-console h-full">
            <LogViewer
                data={logs.join("\n")}
                theme="light"
                isTextWrapped={isTextWrapped}
                height="100%"
                scrollToRow={scrollTo}
                toolbar={toolbar}
            />
        </div>
    );
};

export default LogsViewer;
