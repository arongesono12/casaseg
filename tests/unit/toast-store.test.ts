import { afterEach, describe, expect, test } from 'bun:test';
import { SUCCESS_TOAST_DURATION, showSuccessToast, useToastStore } from '../../src/stores/toast-store';

afterEach(() => useToastStore.setState({ toast: null, hosts: [], activeHostId: undefined }));

describe('success toast lifecycle', () => {
  test('a success gets a short expiry and a newer action replaces it', () => {
    const before = Date.now();
    showSuccessToast('Saved');
    const first = useToastStore.getState().toast!;
    expect(first.expiresAt).toBeGreaterThanOrEqual(before + SUCCESS_TOAST_DURATION);
    expect(first.expiresAt).toBeLessThanOrEqual(Date.now() + SUCCESS_TOAST_DURATION);
    showSuccessToast('Updated');
    expect(useToastStore.getState().toast?.message).toBe('Updated');
    expect(useToastStore.getState().toast?.id).not.toBe(first.id);
  });
  test('an old dismissal cannot erase a newer message', () => {
    showSuccessToast('First');
    const firstId = useToastStore.getState().toast!.id;
    showSuccessToast('Second');
    useToastStore.getState().dismiss(firstId);
    expect(useToastStore.getState().toast?.message).toBe('Second');
    useToastStore.getState().dismiss(useToastStore.getState().toast!.id);
    expect(useToastStore.getState().toast).toBeNull();
  });
  test('a native modal wins even when the root host registers later', () => {
    const store = useToastStore.getState();
    store.registerHost('modal', 1);
    store.registerHost('root', 0);
    expect(useToastStore.getState().activeHostId).toBe('modal');
    store.registerHost('nested-modal', 1);
    expect(useToastStore.getState().activeHostId).toBe('nested-modal');
    store.unregisterHost('nested-modal');
    expect(useToastStore.getState().activeHostId).toBe('modal');
    store.unregisterHost('modal');
    expect(useToastStore.getState().activeHostId).toBe('root');
  });
});
