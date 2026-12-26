'use client';

import React, { useEffect, useRef } from 'react';
import Editor, { BeforeMount, loader, OnMount } from '@monaco-editor/react';
import { useTheme } from '@/context/ThemeContext';

loader.config({ paths: { vs: process.env.NEXT_PUBLIC_MONACO_PATH } });

interface CodeEditorProps {
  language: string;
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  readOnly?: boolean;
}

export const MONACO_LANG_MAP: Record<string, string> = {
  python: 'python',
  python3: 'python',
  cpp: 'cpp',
  'c++': 'cpp',
  javascript: 'javascript',
  js: 'javascript',
  java: 'java',
  go: 'go',
};

export const CodeEditor: React.FC<CodeEditorProps> = ({
  language,
  value,
  onChange,
  onRun,
  onSubmit,
  readOnly = false,
}) => {
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const { theme } = useTheme();
  // The shortcuts below are registered once, so they read the current handlers from here.
  const handlersRef = useRef({ onRun, onSubmit });
  useEffect(() => {
    handlersRef.current = { onRun, onSubmit };
  }, [onRun, onSubmit]);

  const handleBeforeMount: BeforeMount = (monaco) => {
    monaco.editor.defineTheme('coderev-amber', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: 'F5B83D', fontStyle: 'bold' },
        { token: 'string', foreground: '3FCF8E' },
        { token: 'number', foreground: 'F5B83D' },
        { token: 'comment', foreground: '6F778C', fontStyle: 'italic' },
        { token: 'type', foreground: 'E8EAF0' },
      ],
      colors: {
        'editor.background': '#0F1117',
        'editor.foreground': '#E8EAF0',
        'editor.lineHighlightBackground': '#181B24',
        'editorCursor.foreground': '#F5B83D',
        'editor.selectionBackground': '#F5B83D33',
        'editorLineNumber.foreground': '#565E73',
        'editorLineNumber.activeForeground': '#F5B83D',
        'editorGutter.background': '#0F1117',
      },
    });
  };

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;

    // Actions belong to this editor. addCommand would take the shortcut over in every editor on the page.
    editor.addAction({
      id: 'coderev-run',
      label: 'Run Code',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => handlersRef.current.onRun?.(),
    });
    editor.addAction({
      id: 'coderev-submit',
      label: 'Submit',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter],
      run: () => handlersRef.current.onSubmit?.(),
    });
  };

  const monacoLanguage = MONACO_LANG_MAP[language.toLowerCase()] || 'python';

  return (
    <div className="w-full h-full min-h-[350px] relative rounded-lg overflow-hidden border theme-border theme-page-bg">
      <Editor
        height="100%"
        width="100%"
        language={monacoLanguage}
        theme={theme === 'amber' ? 'coderev-amber' : 'vs-dark'}
        beforeMount={handleBeforeMount}
        value={value}
        onChange={(val) => onChange(val || '')}
        onMount={handleEditorDidMount}
        options={{
          fontSize: 14,
          fontFamily:
            theme === 'amber'
              ? "'JetBrains Mono', monospace"
              : "'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          readOnly: readOnly,
          tabSize: 4,
          insertSpaces: true,
          lineNumbers: 'on',
          renderLineHighlight: 'all',
          cursorBlinking: 'smooth',
          smoothScrolling: true,
          padding: { top: 12, bottom: 12 },
        }}
      />
    </div>
  );
};

export default CodeEditor;
