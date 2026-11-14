import { create } from 'zustand';

export const SUCCESS_TOAST_DURATION = 3500;
type Toast = { id: number; message: string; expiresAt: number };
type Host = { id: string; priority: number };
let nextId = 0;
const topHost = (hosts: Host[]) => hosts.reduce<Host | undefined>((top, host) => !top || host.priority >= top.priority ? host : top, undefined)?.id;

export const useToastStore = create<{
  toast: Toast | null;
  hosts: Host[];
  activeHostId?: string;
  showSuccess: (message: string) => void;
  dismiss: (id: number) => void;
  registerHost: (id: string, priority: number) => void;
  unregisterHost: (id: string) => void;
}>((set) => ({
  toast: null,
  hosts: [],
  showSuccess: (message) => set({ toast: { id: ++nextId, message, expiresAt: Date.now() + SUCCESS_TOAST_DURATION } }),
  dismiss: (id) => set((state) => state.toast?.id === id ? { toast: null } : state),
  registerHost: (id, priority) => set((state) => {
    const hosts = [...state.hosts.filter((host) => host.id !== id), { id, priority }];
    return { hosts, activeHostId: topHost(hosts) };
  }),
  unregisterHost: (id) => set((state) => {
    const hosts = state.hosts.filter((host) => host.id !== id);
    return { hosts, activeHostId: topHost(hosts) };
  }),
}));

export const showSuccessToast = (message: string) => useToastStore.getState().showSuccess(message);
