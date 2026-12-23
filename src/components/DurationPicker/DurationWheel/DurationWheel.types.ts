export interface WheelProps {
  value: number;
  max: number;
  label: string;
  disabled: boolean;
  onChange(value: number): void;
}

export interface WheelLayer {
  value: number;
  kind: 'in' | 'out' | 'rest';
}

export interface WheelController {
  value: number;
  max: number;
  disabled: boolean;
  onChange(value: number): void;
}
