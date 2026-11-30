type LayoutKey =
    | 'w'
    | 'minW'
    | 'maxW'
    | 'h'
    | 'minH'
    | 'maxH'
    | 'p'
    | 'pt'
    | 'pr'
    | 'pb'
    | 'pl'
    | 'm'
    | 'mt'
    | 'mr'
    | 'mb'
    | 'ml'
    | 'r'
    | 'tlr'
    | 'trr'
    | 'brr'
    | 'blr'
    | 'borderTLR'
    | 'borderTRR'
    | 'borderBRR'
    | 'borderBLR'
    | 'bg'
    | 'borderW'
    | 'borderS'
    | 'borderC'
    | 'borderT'
    | 'borderR'
    | 'borderB'
    | 'borderL'
    | 'dir'
    | 'wrap'
    | 'align'
    | 'justify'
    | 'autoFlow'
    | 'columns'
    | 'rows'
    | 'colSpan'
    | 'rowSpan'
    | 'colStart'
    | 'colEnd'
    | 'rowStart'
    | 'rowEnd'
    | 'grow'
    | 'shrink'
    | 'alignSelf'
    | 'ratio'
    | 'aspectRatio'
    | 'hide'
    | 'text'
    | 'placeholderColor';

type VisualKey =
    | LayoutKey
    | 'display'
    | 'position'
    | 'top'
    | 'bottom'
    | 'left'
    | 'right'
    | 'color'
    | 'gap'
    | 'rowGap'
    | 'columnGap'
    | 'border'
    | 'alignItems'
    | 'justifyContent'
    | 'justifyItems'
    | 'alignContent'
    | 'font'
    | 'fontSize'
    | 'fontWeight'
    | 'lineHeight'
    | 'fontFamily'
    | 'textTransform'
    | 'letterSpacing'
    | 'textAlign'
    | 'whiteSpace'
    | 'objectFit'
    | 'objectPosition'
    | 'opacity'
    | 'cursor'
    | 'overflow'
    | 'overflowX'
    | 'overflowY'
    | 'zIndex'
    | 'boxShadow';

type NativeVisualKey =
    | 'style'
    | 'indicator'
    | 'variant'
    | 'size'
    | 'font'
    | 'fill'
    | 'stroke'
    | 'strokeWidth'
    | 'rotate'
    | 'field'
    | 'layout'
    | 'scroll'
    | 'rootStyle'
    | 'overlayStyle'
    | 'overflowVisible'
    | 'rootW'
    | 'rootMinW'
    | 'rootMaxW'
    | 'rootH'
    | 'rootMinH'
    | 'rootMaxH'
    | 'rootR'
    | 'rootTLR'
    | 'rootTRR'
    | 'rootBRR'
    | 'rootBLR'
    | 'rootBg'
    | 'rootP'
    | 'rootPt'
    | 'rootPr'
    | 'rootPb'
    | 'rootPl'
    | 'rootM'
    | 'rootMt'
    | 'rootMr'
    | 'rootMb'
    | 'rootMl';

/** A preset is visual data. Native attributes, refs and event handlers remain instance props. */
export type PresetStyle<P> = Partial<Pick<P, Extract<keyof P, VisualKey | NativeVisualKey>>>;
/** Native multi-surface configuration is resolved by its owner; state styles target the surface. */
export type PresetStates<P> = Readonly<
    Record<string, Partial<Pick<P, Extract<keyof P, VisualKey>>> | undefined>
>;
export type Preset<P> = PresetStyle<P> & { readonly states?: PresetStates<P> };
export type PresetMap<P> = Readonly<Record<string, Preset<P>>>;
export interface PresetProps<P> {
    preset?: Preset<P>;
    states?: PresetStates<P>;
}

export interface PresetOptions {
    /** Native visual defaults; authored preset and instance props remain stronger. */
    defaults?: Readonly<Record<string, unknown>>;
    /** Input/Textarea keep layout on their root and paint their marked control surface. */
    target?: 'root' | 'field';
    /** Native props whose meaning is owned by this component, not generic CSS utilities. */
    nativeOnly?: readonly string[];
}
