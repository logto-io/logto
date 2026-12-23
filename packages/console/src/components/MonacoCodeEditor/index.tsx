import { Theme } from '@logto/schemas';
import { onKeyDownHandler } from '@logto/shared/a11y';
import { Editor, useMonaco, type BeforeMount, type OnMount } from '@monaco-editor/react';
import { type Nullable } from '@silverhand/essentials';
import classNames from 'classnames';
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';

import { useReadOnlyField } from '@/contexts/ReadOnlyFieldScope';
import CopyToClipboard from '@/ds-components/CopyToClipboard';
import useTheme from '@/hooks/use-theme';

import CodeRestoreButton from './ActionButton/CodeRestoreButton.js';
import DashBoard, { type Props as DashboardProps } from './Dashboard';
import { defaultOptions, logtoDarkTheme, logtoLightTheme } from './config.js';
import styles from './index.module.scss';
import type { IStandaloneCodeEditor, ModelSettings } from './type.js';
import useEditorHeight from './use-editor-height.js';

const logtoEditorThemeName = 'logto-dark';

export type { Props as DashboardProps } from './Dashboard';
export type { ModelControl, ModelSettings } from './type.js';

type ActionButtonType = 'restore' | 'copy';

type Props = {
  readonly className?: string;
  readonly enabledActions?: ActionButtonType[];
  readonly models: ModelSettings[];
  readonly activeModelName?: string;
  readonly setActiveModel?: (name: string) => void;
  readonly value?: string;
  readonly environmentVariablesDefinition?: string;
  readonly onChange?: (value: string | undefined) => void;
  readonly onMountHandler?: (editor: IStandaloneCodeEditor) => void;
  readonly actionButtons?: ReactNode;
  readonly dashboard?: DashboardProps;
  readonly restoreActionTip?: string;
  readonly restoreActionSuccessTip?: string;
};
/**
 * Monaco code editor component.
 * @param {Props} prop
 * @param {string} [prop.className] - The class name of the component.
 * @param {ActionButtonType[]} prop.enabledActions - The enabled action buttons, available values are 'restore', 'copy'.
 * @param {ModelSettings[]} prop.models - The static model settings (all tabs) for the code editor.
 * @param {string} prop.activeModelName - The active model name.
 * @param {(name: string) => void} prop.setActiveModel - The callback function to set the active model. Used to switch between tabs.
 * @param {string} prop.value - The value of the code editor for the current active model.
 * @param {(value: string | undefined) => void} prop.onChange - The callback function to handle the value change of the code editor.
 * @param {string} [prop.environmentVariablesDefinition] - The environment variables type definition for the script section.
 * @param {ReactNode} [actionButtons] - Additional action buttons shown on the header
 * @param {DashboardProps} [dashboard] - The dashboard component shown at the bottom of the editor.
 *
 * @returns
 */
function MonacoCodeEditor({
  className,
  enabledActions = ['copy'],
  models,
  activeModelName,
  value,
  environmentVariablesDefinition,
  setActiveModel,
  onChange,
  onMountHandler,
  actionButtons,
  dashboard,
  restoreActionTip,
  restoreActionSuccessTip,
}: Props) {
  const monaco = useMonaco();
  const editorRef = useRef<Nullable<IStandaloneCodeEditor>>(null);
  const theme = useTheme();
  const isReadOnlyField = useReadOnlyField();

  const activeModel = useMemo(
    () => activeModelName && models.find((model) => model.name === activeModelName),
    [activeModelName, models]
  );

  const isMultiModels = useMemo(() => models.length > 1, [models]);

  // Get the container ref and the editor height
  const { containerRef, editorHeight } = useEditorHeight();

  // Handle editor extraLibs and language compile settings
  useEffect(() => {
    // Monaco will be ready after the editor is mounted, useEffect will be called after the monaco is ready
    if (!monaco || !activeModel) {
      return;
    }

    // Set the global declarations for the active model
    // @see {@link https://microsoft.github.io/monaco-editor/typedoc/interfaces/languages.typescript.LanguageServiceDefaults.html#setExtraLibs}
    if (activeModel.extraLibs) {
      monaco.languages.typescript.typescriptDefaults.setExtraLibs(activeModel.extraLibs);
    }

    // Set the environment variables type definition for the active model
    if (environmentVariablesDefinition) {
      monaco.languages.typescript.typescriptDefaults.addExtraLib(
        environmentVariablesDefinition,
        'environmentVariables.d.ts'
      );
    }

    if (activeModel.language === 'typescript') {
      monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
        noSemanticValidation: false,
        noSyntaxValidation: false,
      });

      // Set the typescript compiler options
      monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
        allowNonTsExtensions: true,
        strictNullChecks: true,
        allowJs: true,
        checkJs: true,
      });
    }
  }, [activeModel, monaco, environmentVariablesDefinition]);

  // Keep the editor theme in sync with the console theme after Monaco is ready.
  useEffect(() => {
    if (!monaco) {
      return;
    }

    const editorTheme = theme === Theme.Light ? logtoLightTheme : logtoDarkTheme;

    monaco.editor.defineTheme(logtoEditorThemeName, editorTheme);
    monaco.editor.setTheme(logtoEditorThemeName);
  }, [monaco, theme]);

  // Define the theme before the editor mounts so Monaco never falls back to the light default.
  const handleEditorWillMount = useCallback<BeforeMount>(
    (monacoInstance) => {
      const editorTheme = theme === Theme.Light ? logtoLightTheme : logtoDarkTheme;
      monacoInstance.editor.defineTheme(logtoEditorThemeName, editorTheme);
    },
    [theme]
  );

  const handleEditorDidMount = useCallback<OnMount>(
    (editor, monacoInstance) => {
      // eslint-disable-next-line @silverhand/fp/no-mutation
      editorRef.current = editor;
      monacoInstance.editor.setTheme(logtoEditorThemeName);
      onMountHandler?.(editor);
    },
    [onMountHandler]
  );

  return (
    <div className={classNames(className, styles.codeEditor)}>
      <header>
        <div className={styles.tabList}>
          {models.map(({ name, title, icon }) => (
            <div
              key={name}
              className={classNames(
                styles.tab,
                isMultiModels && styles.tabButton,
                name === activeModelName && styles.active
              )}
              {...(isMultiModels && {
                role: 'button',
                tabIndex: 0,
                onClick: () => {
                  setActiveModel?.(name);
                },
                onKeyDown: onKeyDownHandler(() => {
                  setActiveModel?.(name);
                }),
              })}
            >
              {icon}
              {title}
            </div>
          ))}
        </div>
        <div className={styles.actionButtons}>
          {!isReadOnlyField &&
            enabledActions.includes('restore') &&
            restoreActionTip &&
            restoreActionSuccessTip && (
              <CodeRestoreButton
                className={styles.iconButton}
                actionTip={restoreActionTip}
                actionSuccessTip={restoreActionSuccessTip}
                onClick={() => {
                  if (activeModel && value !== activeModel.defaultValue) {
                    onChange?.(activeModel.defaultValue);
                  }
                }}
              />
            )}
          {enabledActions.includes('copy') && (
            <CopyToClipboard
              variant="icon"
              value={editorRef.current?.getValue() ?? ''}
              className={styles.iconButton}
            />
          )}
          {actionButtons}
        </div>
      </header>
      <div
        ref={containerRef}
        className={classNames(styles.editorContainer, dashboard && styles.dashboardOpen)}
      >
        {activeModel && (
          <Editor
            height={editorHeight}
            language={activeModel.language}
            path={activeModel.name}
            theme={logtoEditorThemeName}
            options={{
              ...defaultOptions,
              ...activeModel.options,
              // Always set: Monaco keeps an option left out of an update, so a lock would otherwise
              // outlive the read-only scope.
              readOnly: isReadOnlyField || Boolean(activeModel.options?.readOnly),
            }}
            // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- empty string is falsy
            value={value || activeModel.defaultValue}
            beforeMount={handleEditorWillMount}
            onMount={handleEditorDidMount}
            onChange={onChange}
          />
        )}
      </div>
      {dashboard && <DashBoard {...dashboard} className={styles.resultPanel} />}
    </div>
  );
}

export default MonacoCodeEditor;
