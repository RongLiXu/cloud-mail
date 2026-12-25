export const MAX_RESTORE_COUNT = 20

export function normalizeRestoreResult(result) {
    if (!result || typeof result !== 'object' || typeof result.restoredCount !== 'number') {
        return null
    }
    const toCount = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
    return {
        restoredCount: toCount(result.restoredCount),
        skippedCount: toCount(result.skippedCount),
        tgEnabled: typeof result.tgEnabled === 'boolean' ? result.tgEnabled : null,
        tgPushed: toCount(result.tgPushed),
        tgPushFailed: toCount(result.tgPushFailed),
    }
}

export function buildRestoreFeedback(t, result) {
    const normalized = normalizeRestoreResult(result)
    if (!normalized) {
        return {
            message: t('restoreSuccessMsg'),
            type: 'success',
            restoredCount: null,
            skippedCount: 0,
        }
    }

    const { restoredCount, skippedCount, tgEnabled, tgPushed, tgPushFailed } = normalized

    if (restoredCount <= 0) {
        return {
            message: skippedCount > 0
                ? t('restoreNoneSkippedMsg', { skipped: skippedCount })
                : t('restoreNoneMsg'),
            type: 'warning',
            restoredCount: 0,
            skippedCount,
        }
    }

    let message = t('restoreCountMsg', { count: restoredCount })
    if (skippedCount > 0) {
        message += t('restoreSkippedSuffix', { skipped: skippedCount })
    }
    if (tgEnabled === false) {
        message += t('restoreTgDisabledSuffix')
    } else if (tgEnabled === true) {
        if (tgPushFailed > 0) {
            message += t('restoreTgFailedSuffix')
        } else if (tgPushed > 0) {
            message += t('restoreTgPushedSuffix')
        } else {
            message += t('restoreTgNotPushedSuffix')
        }
    }

    return {
        message,
        type: skippedCount > 0 ? 'warning' : 'success',
        restoredCount,
        skippedCount,
    }
}
