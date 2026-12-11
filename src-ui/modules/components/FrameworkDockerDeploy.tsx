// 框架行「拉镜像」：口味已在按钮上选定；可选手动镜像源。

import React, { useState } from 'react';
import { ChevronDown, Container, Loader2 } from 'lucide-react';
import { Button, Popover, PopoverContent, PopoverTrigger, TextField } from '../../shared/ui';
import { MotionIcon } from '../../shared/ui/motion';
import { formatDockerDeploySuccessContent } from '../../core/domain/docker/deployInfoBar';
import { dockerDeployProgressStore } from '../../hooks/docker/dockerDeployProgressStore';
import { dockerActionStore } from '../../hooks/docker/dockerActionStore';
import { taskQueueMetaStore } from '../../hooks/task-queue/taskQueueMetaStore';
import { pushInfoBar } from '../../hooks/ui/globalInfoBarStore';
import type { DeployedContainer, DockerFlavor } from '../../core/ipc/types';

const MIRROR_OPTIONS = [
    { id: 'auto', label: '自动换源', hint: '优先国内站；有进度可拉很久，久无输出才换源' },
    { id: 'docker.1ms.run', label: '毫秒镜像', hint: 'docker.1ms.run' },
    { id: 'docker.m.daocloud.io', label: 'DaoCloud', hint: 'docker.m.daocloud.io' },
    { id: 'hub', label: '仅 Docker Hub', hint: '官方源（国内常很慢）' },
];

function registryHost(input: string): string | null {
    const host = input
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/\/+$/, '')
        .toLowerCase();
    const match = /^(\[[0-9a-f:.]+\]|[a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::(\d+))?$/.exec(host);
    if (!match) return null;
    const [, name, port] = match;
    // Docker 将无端口的单段名称解释成 Hub 命名空间，localhost 除外。
    if (!port && name !== 'localhost' && !name.includes('.') && !name.startsWith('[')) return null;
    if (name.split('.').some((label) => label.startsWith('-') || label.endsWith('-'))) return null;
    try {
        const { hostname } = new URL(`https://${host}`);
        if (port && Number(port) === 0) return null;
        return port ? `${hostname}:${port}` : hostname;
    } catch {
        return null;
    }
}

interface FrameworkDockerDeployButtonProps {
    flavor: DockerFlavor;
    hostId: string;
    hostLabel?: string;
    isDeploying: boolean;
    alreadyDeployed: boolean;
    onPullImage: (
        hostId: string,
        flavor: DockerFlavor,
        taskId: string,
        mirror?: string | null,
    ) => Promise<DeployedContainer>;
    onPullError?: (error: unknown) => void;
    onPulled?: (result: DeployedContainer) => void;
}

export const FrameworkDockerDeployButton: React.FC<FrameworkDockerDeployButtonProps> = ({
    flavor,
    hostId,
    hostLabel,
    isDeploying,
    alreadyDeployed,
    onPullImage,
    onPullError,
    onPulled,
}) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [customMirror, setCustomMirror] = useState('');
    const customHost = registryHost(customMirror);
    const storageKey = `ncd:docker-pull-mirror:${hostId}`;
    const openMirrorMenu = (open: boolean) => {
        if (open) {
            try {
                setCustomMirror(localStorage.getItem(storageKey) ?? '');
            } catch {
                setCustomMirror('');
            }
        }
        setMenuOpen(open);
    };
    const frameworkLabel = flavor === 'napcat' ? 'NapCat' : 'SnowLuma';
    const hostCtx = hostLabel?.trim() ? ` · ${hostLabel.trim()}` : '';

    const startPull = (mirror: string) => {
        if (isDeploying || alreadyDeployed) return;
        if (dockerActionStore.isPulling(hostId, flavor)) return;
        setMenuOpen(false);
        const id = crypto.randomUUID();
        dockerDeployProgressStore.started(id);
        taskQueueMetaStore.registerDockerDeploy(id, {
            hostId,
            hostLabel,
            flavor,
        });
        dockerActionStore.markPulling(hostId, flavor, id);
        const mirrorArg = mirror === 'auto' ? null : mirror;
        const mirrorHint =
            mirror === 'auto'
                ? '自动换源'
                : (MIRROR_OPTIONS.find((o) => o.id === mirror)?.label ?? mirror);
        pushInfoBar({
            key: `docker-deploy-start:${id}`,
            tone: 'info',
            title: `${frameworkLabel} 镜像拉取已提交${hostCtx}`,
            content: `源：${mirrorHint}。进度见「任务队列」，可随时停止。`,
            autoDismissMs: 6000,
        });
        void onPullImage(hostId, flavor, id, mirrorArg)
            .then((result) => {
                onPulled?.(result);
                pushInfoBar({
                    key: `docker-deploy-ok:${id}`,
                    tone: 'success',
                    title: `${frameworkLabel} 镜像已就绪${hostCtx}`,
                    content: formatDockerDeploySuccessContent(result),
                    autoDismissMs: 0,
                });
            })
            .catch((error) => {
                onPullError?.(error);
            });
    };

    if (alreadyDeployed) {
        return (
            <Button size="sm" variant="ghost" disabled title="该主机已拉取此框架镜像">
                <Container size={13} />
                已拉取
            </Button>
        );
    }

    if (isDeploying) {
        return (
            <Button size="sm" variant="ghost" disabled title="正在拉取镜像">
                <MotionIcon icon={Loader2} motion="spin" playEnter={false} size={13} />
                拉取中
            </Button>
        );
    }

    return (
        <div className="inline-flex items-center">
            <Button
                size="sm"
                variant="ghost"
                className="rounded-r-none border-r border-border-subtle/60 pr-2"
                onClick={() => startPull('auto')}
                title="自动换源拉取"
            >
                <Container size={13} />
                拉镜像
            </Button>
            <Popover open={menuOpen} onOpenChange={openMirrorMenu} modal={false}>
                <PopoverTrigger asChild>
                    <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-l-none px-1.5"
                        title="选择镜像源"
                        aria-label="选择镜像源"
                    >
                        <ChevronDown size={13} />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="max-h-[var(--radix-popover-content-available-height)] w-64 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-1.5"
                    sideOffset={6}
                >
                    <p className="px-2 py-1.5 text-[11px] font-medium text-text-tertiary">
                        选择镜像源
                    </p>
                    <ul className="flex flex-col gap-0.5">
                        {MIRROR_OPTIONS.map((opt) => (
                            <li key={opt.id}>
                                <button
                                    type="button"
                                    className="flex w-full flex-col items-start rounded-md px-2 py-1.5 text-left hover:bg-surface-hover"
                                    onClick={() => startPull(opt.id)}
                                >
                                    <span className="text-[12.5px] font-medium text-text">
                                        {opt.label}
                                    </span>
                                    <span className="text-[11px] text-text-tertiary">
                                        {opt.hint}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <form
                        className="mt-1.5 grid gap-2 border-t border-border-subtle px-2 py-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (!customHost) return;
                            try {
                                localStorage.setItem(storageKey, customHost);
                            } catch {
                                // 本地存储不可用时仍可拉取。
                            }
                            startPull(customHost);
                        }}
                    >
                        <TextField
                            label="自定义镜像站"
                            placeholder="registry.example.com:5000"
                            value={customMirror}
                            onValueChange={setCustomMirror}
                            spellCheck={false}
                            error={
                                customMirror.trim() && !customHost
                                    ? '请输入镜像站主机名，可带端口'
                                    : undefined
                            }
                        />
                        <Button type="submit" size="sm" disabled={!customHost}>
                            从自定义源拉取
                        </Button>
                    </form>
                </PopoverContent>
            </Popover>
        </div>
    );
};

export default FrameworkDockerDeployButton;
