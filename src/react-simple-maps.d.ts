// The package ships no types. These cover the parts the flat map uses.
declare module 'react-simple-maps' {
  import type { ComponentType, ReactNode, SVGProps } from 'react';

  type MapGeography = { rsmKey: string };

  export const ComposableMap: ComponentType<{
    projectionConfig?: { scale?: number };
    width?: number;
    height?: number;
    children?: ReactNode;
  }>;
  export const Geographies: ComponentType<{
    geography: string;
    children: (data: { geographies: MapGeography[] }) => ReactNode;
  }>;
  export const Geography: ComponentType<SVGProps<SVGPathElement> & { geography: MapGeography }>;
  export const Marker: ComponentType<{ coordinates: [number, number]; children?: ReactNode }>;
}
