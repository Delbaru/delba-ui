'use client';

import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { LexicalComposer, type InitialConfigType } from '@lexical/react/LexicalComposer';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { $createRangeSelectionFromDom, $setSelection, type EditorThemeClasses } from 'lexical';
import { classes as cx } from '../base/cn';
import styles from './RichEditor.module.scss';

export type Props = {
    initialConfig: InitialConfigType;
    children: ReactNode;
    /** Consumer plugins that must mount after common history/list/link plugins. */
    afterPlugins?: ReactNode;
    history?: boolean;
    lists?: boolean;
    links?: false | ComponentProps<typeof LinkPlugin>;
    markdown?: ComponentProps<typeof MarkdownShortcutPlugin>['transformers'];
    /** Bridge native mouse selection into Lexical before floating controls receive focus. */
    selectionBridge?: boolean;
};

export const richEditorClasses = styles;
export const richEditorTheme = {
    text: {
        bold: styles.bold,
        italic: styles.italic,
        underline: styles.underline,
        strikethrough: styles.strikethrough,
        code: styles.inlineCode,
    },
    code: styles.code,
    quote: styles.quote,
    tableScrollableWrapper: `${styles.tableScroll} ui-scrollbar`,
    codeHighlight: {
        keyword: styles.tokenKeyword!,
        boolean: styles.tokenKeyword!,
        string: styles.tokenString!,
        comment: styles.tokenComment!,
        function: styles.tokenFunction!,
        number: styles.tokenNumber!,
        operator: styles.tokenKeyword!,
        punctuation: styles.tokenComment!,
        tag: styles.tokenKeyword!,
        attr: styles.tokenString!,
    },
} satisfies EditorThemeClasses;

/** Extensible Lexical owner: callers keep document serializers and custom nodes. */
export function RichEditor({
    initialConfig,
    children,
    afterPlugins,
    history = true,
    lists = true,
    links = {},
    markdown,
    selectionBridge = false,
}: Props) {
    return (
        <LexicalComposer initialConfig={initialConfig}>
            {children}

            {history && <HistoryPlugin />}

            {lists && <ListPlugin />}

            {links !== false && <LinkPlugin {...links} />}

            {markdown && <MarkdownShortcutPlugin transformers={markdown} />}

            {selectionBridge && <SelectionBridge />}

            {afterPlugins}
        </LexicalComposer>
    );
}

export type ContentProps = {
    editable: ComponentProps<typeof ContentEditable> & {
        /** Connect a custom document to the nearest named Form field and error focus. */
        'data-ui-form-field'?: string;
    };
    /** False when the consumer already owns the block parent. */
    document?: ComponentProps<'div'> | false;
    /** Preserve the consumer's document typography instead of applying the default content class. */
    unstyled?: boolean;
    placeholder?: ComponentProps<typeof RichTextPlugin>['placeholder'];
};

/** The block parent preserves native selection and focus in Chrome. */
export function RichEditorContent({ editable, document, unstyled = false, placeholder = null }: ContentProps) {
    const content = (
        <RichTextPlugin
            contentEditable={
                <ContentEditable
                    {...editable}
                    className={unstyled ? editable.className : cx(styles.content, editable.className)}
                />
            }
            placeholder={placeholder}
            ErrorBoundary={LexicalErrorBoundary}
        />
    );
    return document === false ? content : (
        <div
            {...document}
            className={cx(styles.document, document?.className)}
        >{content}</div>
    );
}

function SelectionBridge() {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        const capture = () => {
            const root = editor.getRootElement();
            const selection = root?.ownerDocument.getSelection();
            if (
                !selection?.anchorNode ||
                !selection.focusNode ||
                !root?.contains(selection.anchorNode) ||
                !root.contains(selection.focusNode) ||
                selection.isCollapsed
            )
                return;

            editor.update(() => {
                $setSelection($createRangeSelectionFromDom(selection, editor));
            });
        };
        const unregister = editor.registerRootListener((root, previous) => {
            previous?.removeEventListener('mouseup', capture);
            root?.addEventListener('mouseup', capture);
        });

        return () => {
            editor.getRootElement()?.removeEventListener('mouseup', capture);
            unregister();
        };
    }, [editor]);

    return null;
}
