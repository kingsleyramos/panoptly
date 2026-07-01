import type {
    CellInfo,
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    MirrorStatePayload,
} from '../../../../shared/types'
import type { InspectorCell } from './Inspector.types'

/**
 * Pure builder: map the focused cell's server-state onto the InspectorCell view
 * model the inspector components consume. Returns null when no cell is focused or
 * the focused slot has no entry in the grid state.
 *
 * Extracted from App.tsx (B-4) so it can be unit-tested in isolation and lives
 * next to the inspector components it feeds.
 */
export function buildInspectorCell(
    fInfo: CellInfo | undefined,
    focusedSlot: number,
    fPos: number,
    navStates: Map<number, CellNavStatePayload>,
    proxyVerified: Map<number, CellProxyVerifiedPayload>,
    soloedSlot: number | null,
    mirror: Pick<MirrorStatePayload, 'leaderSlot'>,
): InspectorCell | null {
    if (!fInfo) return null;

    if (fInfo.state === 'live') {
        return {
            slotIndex: focusedSlot,
            isLive: true,
            status: fInfo.status,
            url: navStates.get(focusedSlot)?.url,
            navState: navStates.get(focusedSlot),
            proxyVerified: proxyVerified.get(focusedSlot),
            proxy: fInfo.proxy,
            hasProxy: !!fInfo.proxy?.raw,
            muted: fInfo.muted ?? false,
            soloed: soloedSlot === focusedSlot,
            isLeader: mirror.leaderSlot === focusedSlot,
            persistent: fInfo.persistent ?? false,
            override: fInfo.override,
            identityOverride: fInfo.identityOverride,
            effectiveIdentity: fInfo.effectiveIdentity,
            effectiveIdentityLabel: fInfo.effectiveIdentityLabel,
            geoCountry: fInfo.geoCountry,
            label: fInfo.label,
            defaultName: fInfo.defaultName,
            pos: fPos,
        };
    }

    if (fInfo.state === 'placeholder') {
        return {
            slotIndex: focusedSlot,
            isLive: false,
            isPlaceholder: true,
            status: 'idle' as const,
            url: fInfo.url,
            proxy: fInfo.proxy,
            hasProxy: !!fInfo.proxy?.raw,
            muted: false,
            soloed: false,
            isLeader: false,
            label: fInfo.label,
            defaultName: fInfo.defaultName,
            pos: fPos,
        };
    }

    if (fInfo.state === 'parked') {
        return {
            slotIndex: focusedSlot,
            isLive: false,
            isParked: true,
            status: 'idle' as const,
            parkReason: fInfo.parkReason,
            parkDetail: fInfo.parkDetail,
            partition: fInfo.partition,
            proxy: fInfo.proxy,
            hasProxy: !!fInfo.proxy?.raw,
            muted: false,
            soloed: false,
            isLeader: false,
            label: fInfo.label,
            defaultName: fInfo.defaultName,
            pos: fPos,
        };
    }

    return null;
}
