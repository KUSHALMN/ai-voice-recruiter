import React, { useState } from 'react';
import Editor from '@monaco-editor/react';
import { Play, Send, Code2 } from 'lucide-react';

interface CodeEditorProps {
    initialCode?: string;
    language?: string;
    onChange?: (value: string | undefined) => void;
    onSubmit: (code: string) => void;
    isSubmitting?: boolean;
}

export default function CodeEditor({
    initialCode = '// Write your solution here...',
    language = 'javascript',
    onChange,
    onSubmit,
    isSubmitting = false
}: CodeEditorProps) {
    const [code, setCode] = useState(initialCode);
    const [currentLang, setCurrentLang] = useState(language);

    const handleEditorChange = (value: string | undefined) => {
        setCode(value || '');
        if (onChange) onChange(value);
    };

    return (
        <div className="flex flex-col h-full w-full min-w-0 min-h-0 bg-[#1e1e1e] rounded-2xl overflow-hidden shadow-2xl border border-slate-800">
            {/* Toolbar */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#252526] border-b border-[#333] shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center gap-2 text-blue-400 shrink-0">
                        <Code2 className="w-5 h-5" />
                        <span className="font-semibold text-sm whitespace-nowrap">Live Code Editor</span>
                    </div>
                    <div className="h-4 w-px bg-gray-600 mx-1 shrink-0"></div>
                    <select
                        value={currentLang}
                        onChange={(e) => setCurrentLang(e.target.value)}
                        className="bg-[#3c3c3c] text-gray-200 text-xs rounded-lg px-2.5 py-1.5 border border-gray-600 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                        <option value="javascript">JavaScript</option>
                        <option value="typescript">TypeScript</option>
                        <option value="python">Python</option>
                        <option value="java">Java</option>
                        <option value="cpp">C++</option>
                        <option value="go">Go</option>
                    </select>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        onClick={() => onSubmit(code)}
                        disabled={isSubmitting}
                        className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                    >
                        {isSubmitting ? (
                            <span className="flex items-center gap-1 px-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" style={{ animationDelay: '150ms' }} />
                            </span>
                        ) : (
                            <Send className="w-4 h-4" />
                        )}
                        Submit Solution
                    </button>
                </div>
            </div>

            {/* Editor Area */}
            <div className="flex-1 min-h-0 relative">
                <Editor
                    height="100%"
                    defaultLanguage={currentLang}
                    language={currentLang}
                    value={code}
                    theme="vs-dark"
                    onChange={handleEditorChange}
                    options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        lineNumbers: 'on',
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        padding: { top: 16, bottom: 16 },
                        fontFamily: "'Fira Code', 'Consolas', monospace",
                    }}
                />
            </div>
        </div>
    );
}
