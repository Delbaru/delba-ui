import { RichEditorContent } from '../../../core/RichEditor';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { classes as cx } from '#core';
import { Flex } from '../../Flex';
import { Text } from '../../Text';
import { richTextClasses, type Variant as LexicalTextVariant } from '../../RichText';
import { isAllowedLink } from '../lexical/links';
import { ContentSyncPlugin, EditorRefPlugin, VariableSelectionPlugin, VariablesPlugin } from '../lexical/plugins';
import type { LexicalTextareaModel } from '../useLexicalTextarea';
import styles from './LexicalTextareaEditor.module.scss';

interface EditorProps {
  id: string;
  editor: LexicalTextareaModel['editor'];
  feedback: LexicalTextareaModel['feedback'];
  label?: string;
  required?: boolean;
  placeholder?: string;
  placeholder_color?: string;
  variant: LexicalTextVariant;
}

/** Editable document and its Lexical plugins share a single composer and document ref. */
export function LexicalTextareaEditor({ id, editor, feedback, label, required, placeholder, placeholder_color, variant }: EditorProps) {
  return (
    <Flex
        display={['block', 'block', 'block']}
        className={styles.LexicalTextareaEditor}
    >
      <EditorRefPlugin editorRef={editor.ref} />
      <ContentSyncPlugin
          content={editor.content}
          contentSignature={editor.signature}
          variableLookup={editor.variables}
          onSync={editor.sync}
      />
      <VariablesPlugin variableLookup={editor.variables} />
      <VariableSelectionPlugin />
      <HistoryPlugin />
      <ListPlugin />
      <LinkPlugin validateUrl={isAllowedLink} />
      <OnChangePlugin
          ignoreSelectionChange
          onChange={editor.change}
      />
      <RichEditorContent
          document={false}
          unstyled
          editable={{
              id,
              className: cx(styles.ContentEditable, richTextClasses.RichText, richTextClasses[variant]),
              'aria-labelledby': label ? `${id}-label` : undefined,
              'aria-describedby': feedback.id,
              'aria-invalid': Boolean(feedback.error),
              'aria-required': required || undefined,
              onBlur: editor.blur,
          }}
          placeholder={placeholder ? (
            <Text
                as='div'
                font={['body', 'body', 'body']}
                color={placeholder_color}
                className={styles.Placeholder}
            >{placeholder}</Text>
          ) : null}
      />
    </Flex>
  );
}
