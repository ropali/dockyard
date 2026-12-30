import React, {useEffect, useState} from "react";
import {invoke} from "@tauri-apps/api/core";

export default function Version(): JSX.Element {
    const [version, setVersion] = useState<string>("");
    const [isAvailable, setIsAvailable] = useState<boolean>(true);

    useEffect(() => {
        invoke<Record<string, string>>('get_version')
            .then((res) => {
                setVersion(res?.Version ?? "");
                setIsAvailable(true);
            })
            .catch(() => {
                setIsAvailable(false);
            });
    }, []);

    const label = version ? `Docker ${version}` : isAvailable ? 'Docker engine' : 'Engine offline';

    return (
        <div
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-base-content/50"
            title={label}
        >
            <span
                className={`size-2 shrink-0 rounded-full ${isAvailable ? 'bg-success' : 'bg-base-content/30'}`}
            />
            <span className="truncate">{label}</span>
        </div>
    );
}
