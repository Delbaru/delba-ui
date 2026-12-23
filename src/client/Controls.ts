import * as DisclosureController from '../core/Disclosure/DisclosureScope';
import * as DisclosureContract from '../core/Disclosure/Disclosure.types';
import * as DurationContract from '../core/Duration/Duration.types';
import * as EditContract from '../core/Edit/Edit.types';
import * as CalendarGridContract from '../core/Calendar/Calendar';
import * as CalendarOptionsContract from '../core/Calendar/useCalendar';
import * as CollectionContract from '../core/Collection/CollectionDefinition';
import * as Collection from '../core/Collection';
import * as CollectionCheck from '../core/Collection/useCollectionCheck';
import * as Disclosure from '../core/Disclosure';
import * as Calendar from '../core/Calendar';
import * as Edit from '../core/Edit';
import * as Duration from '../core/Duration';
import * as Collapse from '../core/Collapse/Collapse';
import * as CalendarProps from '../components/Calendar/Calendar.types';

export namespace collection {
    export const define = Collection.defineCollection;
    export const use = Collection.useCollection;
    export const item = { use: Collection.useCollectionItem };
    export namespace check {
        export const use = Collection.useCollectionCheck;
        export const applyRange = Collection.applyRange;
        export const items = Collection.items;
    }
}

export namespace calendar {
    export const use = Calendar.useCalendar;
    export const toUtcDate = Calendar.calendar.toUtcDate;
    export const parseDate = Calendar.calendar.parseDate;
    export const today = Calendar.calendar.today;
    export const monthOf = Calendar.calendar.monthOf;
    export const addDays = Calendar.calendar.addDays;
    export const shiftMonth = Calendar.calendar.shiftMonth;
    export const isWeekend = Calendar.calendar.isWeekend;
    export const isWithinBounds = Calendar.calendar.isWithinBounds;
    export const openingMonth = Calendar.calendar.openingMonth;
    export const weekStart = Calendar.calendar.weekStart;
    export const monthGrid = Calendar.calendar.monthGrid;
    export const groupItems = Calendar.calendar.groupItems;
    export const focusDate = Calendar.calendar.focusDate;
}

export namespace edit {
    export const use = Edit.useEdit;
    export const activity = { use: Edit.useEditActivity };
}

export namespace duration {
    export const use = Duration.useDuration;
}

export namespace collapse {
    export const use = Collapse.useCollapse;
}

export namespace disclosure {
    export const define = Disclosure.defineDisclosure;
    export const use = Disclosure.useDisclosure;
    export const item = { use: Disclosure.useDisclosureItem };
}

export declare namespace collection.check {
    export import Options = CollectionCheck.Options;
    export import Controller = CollectionCheck.Controller;
}

export declare namespace collection {
    export import Definition = CollectionContract.Definition;
    export import Controller = CollectionContract.Controller;
    export import Scope = CollectionContract.Scope;
    export import Item = CollectionContract.Item;
    export import Options = CollectionContract.Options;
}

export declare namespace calendar {
    export import Props = CalendarProps.Props;
    export import Options = CalendarOptionsContract.Options;
    export import Day = CalendarOptionsContract.Day;
    export import GridOptions = CalendarGridContract.GridOptions;
}

export declare namespace edit {
    export import Options = EditContract.Options;
    export import Controller = EditContract.Controller;
    export import State = EditContract.State;
    export import Submission = EditContract.Submission;
    export import Element = EditContract.Element;
}

export declare namespace duration {
    export import Options = DurationContract.Options;
    export import Controller = DurationContract.Controller;
    export import Unit = DurationContract.Unit;
    export import InputProps = DurationContract.InputProps;
}

export declare namespace collapse {
    export import Input = Collapse.Input;
    export import Controller = Collapse.Controller;
    export import Options = Collapse.Options;
}

export declare namespace disclosure {
    export import Props = DisclosureContract.Props;
    export import ItemProps = DisclosureContract.ItemProps;
    export import Controller = DisclosureController.Controller;
}
