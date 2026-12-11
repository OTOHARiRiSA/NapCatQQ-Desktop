import React, { useEffect, useState } from 'react';
import { FolderOpen, Globe } from 'lucide-react';
import {
    Button,
    Checkbox,
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    TextField,
} from '../../shared/ui';
import { cn } from '../../shared/utils/cn';
import { validateCustomDownloadUrl } from '../../core/domain/settings/network';
import type { SnowLumaPackage, StepKind } from '../../core/ipc/types';

export interface ProtocolSourceSelection {
    sourceKind: 'url' | 'local';
    customDownloadUrl?: string;
    localArchivePath?: string;
    saveAsDefault?: boolean;
    snowlumaLinuxPackage?: SnowLumaPackage;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    componentId: 'napcat' | 'snowluma';
    stepKind: StepKind;
    hostOs: string;
    defaultCustomUrl: string;
    onPickArchive: (title: string, extensions: string[]) => Promise<string | null>;
    onConfirm: (selection: ProtocolSourceSelection) => void;
}

export const ProtocolSourceDialog: React.FC<Props> = ({
    open,
    onOpenChange,
    componentId,
    stepKind,
    hostOs,
    defaultCustomUrl,
    onPickArchive,
    onConfirm,
}) => {
    const [sourceKind, setSourceKind] = useState<'url' | 'local'>('url');
    const [customUrl, setCustomUrl] = useState('');
    const [saveAsDefault, setSaveAsDefault] = useState(true);
    const [localPath, setLocalPath] = useState('');
    const [pkg, setPkg] = useState<SnowLumaPackage>('full');

    const needsSnowLumaPackage =
        componentId === 'snowluma' &&
        (stepKind === 'ensure_installed' || stepKind === 'force_install');
    const isUpdate = stepKind === 'update';
    const componentName = componentId === 'napcat' ? 'NapCat' : 'SnowLuma';

    useEffect(() => {
        if (!open) return;
        setSourceKind('url');
        setCustomUrl(defaultCustomUrl);
        setSaveAsDefault(true);
        setLocalPath('');
        setPkg('full');
    }, [open, defaultCustomUrl]);

    const trimmedUrl = customUrl.trim();
    const urlError =
        sourceKind === 'url' && trimmedUrl ? validateCustomDownloadUrl(trimmedUrl) : undefined;
    const canSubmit =
        sourceKind === 'url' ? !!trimmedUrl && !urlError : localPath.trim().length > 0;

    const extensions = componentId === 'snowluma' && hostOs !== 'windows' ? ['gz', 'tgz'] : ['zip'];
    const archiveHint =
        componentId === 'snowluma' && hostOs !== 'windows'
            ? '请选择 .tar.gz / .tgz 格式的 SnowLuma Linux 安装包'
            : `请选择 .zip 格式的 ${componentName} 安装包`;

    const handlePickFile = async () => {
        const picked = await onPickArchive(`选择 ${componentName} 本地安装包`, extensions);
        if (picked) {
            setLocalPath(picked);
        }
    };

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!canSubmit) return;
        onConfirm({
            sourceKind,
            customDownloadUrl: sourceKind === 'url' ? trimmedUrl : undefined,
            localArchivePath: sourceKind === 'local' ? localPath.trim() : undefined,
            saveAsDefault: sourceKind === 'url' ? saveAsDefault : false,
            snowlumaLinuxPackage: needsSnowLumaPackage ? pkg : undefined,
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="md" dismissOnOutsideClick={false}>
                <DialogHeader>
                    <DialogTitle>
                        {isUpdate ? `更新 ${componentName}` : `安装 ${componentName}`}
                    </DialogTitle>
                </DialogHeader>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                    <div className="grid grid-cols-2 gap-2">
                        <SourceModeButton
                            selected={sourceKind === 'url'}
                            icon={<Globe size={15} />}
                            title="自定义下载地址"
                            detail="优先从指定链接下载"
                            onSelect={() => setSourceKind('url')}
                        />
                        <SourceModeButton
                            selected={sourceKind === 'local'}
                            icon={<FolderOpen size={15} />}
                            title="导入本地安装包"
                            detail="离线使用本机压缩包"
                            onSelect={() => setSourceKind('local')}
                        />
                    </div>

                    {sourceKind === 'url' ? (
                        <div className="flex flex-col gap-2.5">
                            <TextField
                                label="下载地址"
                                value={customUrl}
                                onValueChange={setCustomUrl}
                                placeholder={
                                    componentId === 'napcat'
                                        ? 'https://example.com/NapCat.Shell.zip'
                                        : hostOs === 'windows'
                                          ? 'https://example.com/SnowLuma-win-x64.zip'
                                          : 'https://example.com/SnowLuma-linux-x64.tar.gz'
                                }
                                error={urlError}
                                spellCheck={false}
                                hint="支持 HTTP(S) 直链；GitHub 链接仍遵循网络设置中的下载线路"
                            />
                            <label className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
                                <Checkbox
                                    checked={saveAsDefault}
                                    onCheckedChange={(checked) => setSaveAsDefault(!!checked)}
                                />
                                <span>同时保存为默认下载地址</span>
                            </label>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2">
                                <div className="min-w-0 flex-1 truncate rounded-sm border border-border-subtle bg-inset px-3 py-2 text-xs text-text">
                                    {localPath || '尚未选择本地安装包'}
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => void handlePickFile()}
                                >
                                    选择文件
                                </Button>
                            </div>
                            <p className="text-2xs text-text-tertiary">{archiveHint}</p>
                        </div>
                    )}

                    {needsSnowLumaPackage && (
                        <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
                            <div className="text-xs font-medium text-text">安装包类型</div>
                            <div className="grid grid-cols-2 gap-2">
                                <PackageChoice
                                    selected={pkg === 'full'}
                                    title="完整版（默认）"
                                    detail="自带 SnowLuma 所需运行时。"
                                    onSelect={() => setPkg('full')}
                                />
                                <PackageChoice
                                    selected={pkg === 'lite'}
                                    title="Lite 精简版"
                                    detail="不含 Node，自动补装 Node.js。"
                                    onSelect={() => setPkg('lite')}
                                />
                            </div>
                        </div>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => onOpenChange(false)}
                        >
                            取消
                        </Button>
                        <Button type="submit" disabled={!canSubmit}>
                            {isUpdate ? '开始更新' : '开始安装'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

function SourceModeButton({
    selected,
    icon,
    title,
    detail,
    onSelect,
}: {
    selected: boolean;
    icon: React.ReactNode;
    title: string;
    detail: string;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                'rounded-sm border px-3 py-2.5 text-left transition-colors',
                selected
                    ? 'border-brand bg-brand-soft ring-1 ring-brand/35'
                    : 'border-border-subtle bg-inset hover:border-border',
            )}
        >
            <div className="flex items-center gap-1.5 text-sm font-medium text-text">
                {icon}
                <span>{title}</span>
            </div>
            <p className="mt-0.5 text-2xs leading-snug text-text-secondary">{detail}</p>
        </button>
    );
}

function PackageChoice({
    selected,
    title,
    detail,
    onSelect,
}: {
    selected: boolean;
    title: string;
    detail: string;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                'rounded-sm border px-3 py-2 text-left transition-colors',
                selected
                    ? 'border-brand bg-brand-soft ring-1 ring-brand/35'
                    : 'border-border-subtle bg-inset hover:border-border',
            )}
        >
            <div className="text-xs font-medium text-text">{title}</div>
            <p className="mt-0.5 text-2xs leading-snug text-text-secondary">{detail}</p>
        </button>
    );
}
