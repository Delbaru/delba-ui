import type { frontend } from '@delba/frontend';

type Assert<Condition extends true> = Condition;
type ObjectOnly<Value> = Exclude<NonNullable<Value>, object> extends never
    ? Extract<NonNullable<Value>, readonly unknown[]> extends never ? true : false
    : false;
type Motion<Props extends { frontend?: { motion?: unknown } }> =
    NonNullable<NonNullable<Props['frontend']>['motion']>;
type NoLegacyProps<Props> = Extract<keyof Props,
    'animation' | 'transitionKey' | 'reveal' | 'animate' | 'perspective3d' | 'perspective_3d' | 'parallax' | 'collapse'
> extends never ? true : false;

/** Motion has one typed door; root props cannot activate a second executor. */
export type ObjectMotionContract = [
    Assert<ObjectOnly<Motion<frontend.flex.Props>>>,
    Assert<ObjectOnly<Motion<frontend.grid.Props>>>,
    Assert<ObjectOnly<Motion<frontend.text.Props>>>,
    Assert<ObjectOnly<Motion<frontend.richText.Props>>>,
    Assert<ObjectOnly<Motion<frontend.img.Props>>>,
    Assert<ObjectOnly<Motion<frontend.icon.Props>>>,
    Assert<ObjectOnly<Motion<frontend.modal.Props>>>,
    Assert<NoLegacyProps<frontend.flex.Props>>,
    Assert<NoLegacyProps<frontend.grid.Props>>,
    Assert<NoLegacyProps<frontend.text.Props>>,
    Assert<NoLegacyProps<frontend.richText.Props>>,
    Assert<NoLegacyProps<frontend.img.Props>>,
    Assert<NoLegacyProps<frontend.icon.Props>>,
    Assert<NoLegacyProps<frontend.modal.Props>>,
];
