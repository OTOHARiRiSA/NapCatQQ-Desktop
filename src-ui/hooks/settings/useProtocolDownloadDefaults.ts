import { settingsService } from '../../core/services/settings.service';

export async function getProtocolDownloadUrl(componentId: 'napcat' | 'snowluma'): Promise<string> {
    try {
        const current = await settingsService.get();
        return componentId === 'napcat'
            ? current.network.napcatDownloadUrl
            : current.network.snowlumaDownloadUrl;
    } catch {
        return '';
    }
}

export async function saveProtocolDownloadUrl(
    componentId: 'napcat' | 'snowluma',
    url: string,
): Promise<void> {
    const current = await settingsService.get();
    const network =
        componentId === 'napcat'
            ? { ...current.network, napcatDownloadUrl: url }
            : { ...current.network, snowlumaDownloadUrl: url };
    await settingsService.set({ ...current, network });
}
