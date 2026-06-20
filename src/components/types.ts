export interface ObsidiumOptions {
    zoom?: boolean;
    zoomLevels?: number[];
    counter?: boolean;
    preload?: boolean;
    title?: boolean;
    info?: boolean;
    hide?: boolean;
    loadExif?: boolean;
    thumbnails?: boolean;
    thumbnailsSize?: string;
    thumbnailsGap?: string;
    clickOutsideToClose?: boolean;
    translateOnHorizontalSwipe?: boolean;
    translateOnVerticalSwipe?: boolean;
    animation?: string;
    theme?: string;
    exifr?: any;
}

export interface ObsidiumElement {
    src?: string;
    preview?: string;
    title?: string;
    exif?: any;
    type?: 'image' | 'video' | 'text' | false;
    text?: string;
    element?: string;
    width?: number;  // For compability with galleries
    height?: number; // For compability with galleries
}