import React from 'react';
import {NavLink} from 'react-router-dom';
import {Box, Database, Layers, Network, Settings} from "lucide-react";
import Version from "./Version";

interface SidebarProps {

}

const navigation = [
    {to: '/', label: 'Containers', icon: Box, end: true},
    {to: '/images', label: 'Images', icon: Layers, end: false},
    {to: '/volumes', label: 'Volumes', icon: Database, end: false},
    {to: '/networks', label: 'Networks', icon: Network, end: false},
];

function Sidebar(_: SidebarProps) {
    const linkClass = ({isActive}: {isActive: boolean}) =>
        `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isActive
                ? 'bg-base-200 text-base-content'
                : 'text-base-content/60 hover:bg-base-200/60 hover:text-base-content'
        }`;

    const iconClass = (isActive: boolean) =>
        `size-5 shrink-0 transition-colors ${
            isActive ? 'text-primary' : 'text-base-content/40 group-hover:text-base-content/70'
        }`;

    return (
        <aside className="flex h-screen w-56 shrink-0 flex-col border-r border-base-300 bg-base-100">
            <div className="flex h-16 items-center gap-2.5 px-5">
                <img src="/logo.png" alt="" className="size-8 shrink-0 object-contain" />
                <div className="min-w-0 leading-tight">
                    <span className="block font-display text-lg font-medium tracking-tight text-base-content">
                        Dockyard
                    </span>
                    <span className="block text-[13px] text-base-content/45">Docker client</span>
                </div>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Main">
                <p className="px-3 pb-2 pt-1 text-[13px] font-medium text-base-content/40">Workspace</p>
                <ul className="space-y-1">
                    {navigation.map(({to, label, icon: Icon, end}) => (
                        <li key={to}>
                            <NavLink to={to} end={end} className={linkClass}>
                                {({isActive}) => (
                                    <>
                                        <Icon className={iconClass(isActive)} />
                                        <span>{label}</span>
                                    </>
                                )}
                            </NavLink>
                        </li>
                    ))}
                </ul>
            </nav>

            <div className="space-y-1 border-t border-base-300 p-3">
                <NavLink to="/settings" className={linkClass}>
                    {({isActive}) => (
                        <>
                            <Settings className={iconClass(isActive)} />
                            <span>Settings</span>
                        </>
                    )}
                </NavLink>
                <Version />
            </div>
        </aside>
    );
}

export default Sidebar;
