import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';

import type { PropertyLocationPickerProps } from '@/components/property-location-picker';
import { shouldFillAddress, type Coordinates } from '@/features/properties/picked-address';
import { reverseGeocode } from '@/features/properties/reverse-geocode';
import { useI18n } from '@/providers/i18n-context';

export type AddressState = 'idle' | 'loading' | 'found' | 'missing';
export type LocateState = 'idle' | 'loading' | 'denied' | 'error';

/** Punto elegido, dirección aproximada y «usar mi ubicación», iguales en móvil y navegador. */
export function useLocationSelection({ onChange, location, onLocationChange, disabled }: PropertyLocationPickerProps) {
  const { locale } = useI18n();
  const [address, setAddress] = useState<string | null>(null);
  const [addressState, setAddressState] = useState<AddressState>('idle');
  const [locateState, setLocateState] = useState<LocateState>('idle');
  const request = useRef(0);
  const lastFilled = useRef<string | null>(null);
  // La dirección llega después de tocar: se compara con lo que haya escrito entonces.
  const latest = useRef({ location, onLocationChange, disabled });
  useEffect(() => { latest.current = { location, onLocationChange, disabled }; }, [location, onLocationChange, disabled]);
  useEffect(() => () => { request.current += 1; }, []);

  const applyAddress = (next: string) => {
    lastFilled.current = next;
    latest.current.onLocationChange(next);
  };

  const select = async (point: Coordinates) => {
    if (latest.current.disabled) return;
    const id = ++request.current;
    onChange({ latitude: point.latitude, longitude: point.longitude });
    setAddress(null);
    setAddressState('loading');
    const found = await reverseGeocode(point, locale).catch(() => null);
    if (id !== request.current) return;
    setAddress(found);
    setAddressState(found ? 'found' : 'missing');
    if (found && !latest.current.disabled && shouldFillAddress(latest.current.location, lastFilled.current)) applyAddress(found);
  };

  /** Devuelve el punto para que el mapa se centre en él, o null si no se pudo obtener. */
  const locate = async (): Promise<Coordinates | null> => {
    const started = request.current;
    setLocateState('loading');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocateState('denied');
        return null;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLocateState('idle');
      // Si mientras tanto ha tocado el mapa o ha salido, manda lo que eligió.
      if (started !== request.current) return null;
      const point = { latitude: coords.latitude, longitude: coords.longitude };
      void select(point);
      return point;
    } catch {
      setLocateState('error');
      return null;
    }
  };

  return { address, addressState, locateState, select, locate, applyAddress, canApplyAddress: Boolean(address) && address !== location };
}

export type LocationSelection = ReturnType<typeof useLocationSelection>;
