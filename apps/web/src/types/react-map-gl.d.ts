declare module "react-map-gl/maplibre" {
  import type { ComponentType, ReactNode } from "react";

  export interface ViewState {
    longitude: number;
    latitude: number;
    zoom: number;
    pitch?: number;
    bearing?: number;
    padding?: { top: number; bottom: number; left: number; right: number };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export interface MapProps {
    initialViewState?: Partial<ViewState>;
    viewState?: Partial<ViewState>;
    style?: React.CSSProperties;
    mapStyle?: string | Record<string, unknown>;
    onMove?: (evt: { viewState: ViewState }) => void;
    onClick?: (evt: MapLayerMouseEvent) => void;
    children?: ReactNode;
    [key: string]: unknown;
  }

  export interface MapLayerMouseEvent {
    lngLat: { lng: number; lat: number };
    point: { x: number; y: number };
    originalEvent: MouseEvent;
    features?: Array<Record<string, unknown>>;
  }

  export interface MarkerEvent {
    originalEvent: MouseEvent;
  }

  export interface MarkerProps {
    longitude: number;
    latitude: number;
    anchor?: "center" | "top" | "bottom" | "left" | "right" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
    offset?: [number, number];
    onClick?: (evt: MarkerEvent) => void;
    children?: ReactNode;
  }

  export interface PopupProps {
    longitude: number;
    latitude: number;
    anchor?: "center" | "top" | "bottom" | "left" | "right" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
    offset?: number | [number, number];
    onClose?: () => void;
    closeOnClick?: boolean;
    className?: string;
    children?: ReactNode;
  }

  export interface NavigationControlProps {
    position?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
    showCompass?: boolean;
    showZoom?: boolean;
  }

  declare const Map: ComponentType<MapProps>;
  export const Marker: ComponentType<MarkerProps>;
  export const Popup: ComponentType<PopupProps>;
  export const NavigationControl: ComponentType<NavigationControlProps>;

  export default Map;
}

declare module "maplibre-gl/dist/maplibre-gl.css";
