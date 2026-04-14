import React, { useRef, useState, useCallback } from 'react';

/**
 * FileDropZone — Drag-and-drop file input with visual feedback.
 *
 * @param {{
 *   onFile: (file: File) => void,
 *   accept: string,
 *   maxSizeMB?: number,
 *   label?: string,
 *   sublabel?: string,
 *   disabled?: boolean,
 * }} props
 */
export default function FileDropZone({
  onFile,
  accept = '.json',
  maxSizeMB = 1,
  label = 'Drop file here or click to browse',
  sublabel,
  disabled = false,
}) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const handleFile = useCallback(
    (file) => {
      setError(null);

      // Validate size
      if (file.size > maxSizeMB * 1024 * 1024) {
        setError(`File too large. Maximum size is ${maxSizeMB}MB.`);
        return;
      }

      // Validate extension
      const acceptExts = accept.split(',').map((e) => e.trim().toLowerCase());
      const fileExt = '.' + file.name.split('.').pop().toLowerCase();
      if (acceptExts.length > 0 && acceptExts[0] !== '*' && !acceptExts.includes(fileExt)) {
        setError(`Invalid file type. Accepted: ${accept}`);
        return;
      }

      onFile(file);
    },
    [onFile, accept, maxSizeMB]
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      if (disabled) return;
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile, disabled]
  );

  const onDragOver = useCallback(
    (e) => {
      e.preventDefault();
      if (!disabled) setDragging(true);
    },
    [disabled]
  );

  const onDragLeave = useCallback(() => setDragging(false), []);

  const onChange = useCallback(
    (e) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      // Reset input so same file can be re-selected
      e.target.value = '';
    },
    [handleFile]
  );

  return (
    <div>
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
          disabled
            ? 'border-gray-700 bg-gray-800/30 cursor-not-allowed'
            : dragging
              ? 'border-osprey-400 bg-osprey-400/5'
              : 'border-gray-600 bg-gray-800/50 hover:border-gray-500 hover:bg-gray-800/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={onChange}
          disabled={disabled}
          className="hidden"
        />

        <svg
          className={`w-10 h-10 mb-3 ${dragging ? 'text-osprey-400' : 'text-gray-500'}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
          />
        </svg>

        <p className={`text-sm font-medium ${dragging ? 'text-osprey-400' : 'text-gray-300'}`}>
          {label}
        </p>
        {sublabel && <p className="text-xs text-gray-500 mt-1">{sublabel}</p>}
      </div>

      {error && (
        <p className="text-sm text-red-400 mt-2">{error}</p>
      )}
    </div>
  );
}
