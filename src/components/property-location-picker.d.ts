export type PropertyCoordinates = { latitude: number; longitude: number };
export type PropertyLocationPickerProps = {
  value: PropertyCoordinates | null;
  onChange: (coordinates: PropertyCoordinates | null) => void;
  /** Texto de la ubicación: el mapa lo rellena mientras el propietario no escriba el suyo. */
  location: string;
  onLocationChange: (location: string) => void;
  disabled?: boolean;
};
export declare function PropertyLocationPicker(props: PropertyLocationPickerProps): import('react').JSX.Element;
