// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProtocolSourceDialog } from './ProtocolSourceDialog';

afterEach(() => {
    cleanup();
});

describe('ProtocolSourceDialog', () => {
    it('submits custom URL with saveAsDefault for NapCat', () => {
        const onConfirm = vi.fn();
        const onOpenChange = vi.fn();

        render(
            <ProtocolSourceDialog
                open
                onOpenChange={onOpenChange}
                componentId="napcat"
                stepKind="ensure_installed"
                hostOs="windows"
                defaultCustomUrl="https://dl.example.com/NapCat.Shell.zip"
                onPickArchive={vi.fn()}
                onConfirm={onConfirm}
            />,
        );

        const input = screen.getByLabelText('下载地址');
        expect(input).toHaveValue('https://dl.example.com/NapCat.Shell.zip');

        fireEvent.click(screen.getByRole('button', { name: '开始安装' }));
        expect(onConfirm).toHaveBeenCalledWith({
            sourceKind: 'url',
            customDownloadUrl: 'https://dl.example.com/NapCat.Shell.zip',
            localArchivePath: undefined,
            saveAsDefault: true,
            snowlumaLinuxPackage: undefined,
        });
    });

    it('supports local archive import and SnowLuma package choice', async () => {
        const onConfirm = vi.fn();
        const onPickArchive = vi.fn().mockResolvedValue('/tmp/SnowLuma-lite.tar.gz');

        render(
            <ProtocolSourceDialog
                open
                onOpenChange={vi.fn()}
                componentId="snowluma"
                stepKind="ensure_installed"
                hostOs="linux"
                defaultCustomUrl=""
                onPickArchive={onPickArchive}
                onConfirm={onConfirm}
            />,
        );

        fireEvent.click(screen.getByRole('button', { name: /导入本地安装包/ }));
        fireEvent.click(screen.getByRole('button', { name: '选择文件' }));

        await waitFor(() => {
            expect(screen.getByText('/tmp/SnowLuma-lite.tar.gz')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: /Lite 精简版/ }));
        fireEvent.click(screen.getByRole('button', { name: '开始安装' }));

        expect(onConfirm).toHaveBeenCalledWith({
            sourceKind: 'local',
            customDownloadUrl: undefined,
            localArchivePath: '/tmp/SnowLuma-lite.tar.gz',
            saveAsDefault: false,
            snowlumaLinuxPackage: 'lite',
        });
    });
});
