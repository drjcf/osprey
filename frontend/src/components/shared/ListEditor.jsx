import React, { useState } from 'react';

/**
 * ListEditor — Reusable add/remove list for string arrays.
 * Used for conditions, medications, tags, differentials, common errors, etc.
 *
 * @param {{ items: string[], onAdd: (item: string) => void, onRemove: (index: number) => void, onUpdate: (index: number, value: string) => void, placeholder: string, label: string }} props
 */
export default function ListEditor({ items = [], onAdd, onRemove, onUpdate, placeholder, label }) {
  const [newItem, setNewItem] = useState('');

  const handleAdd = () => {
    const trimmed = newItem.trim();
    if (trimmed) {
      onAdd(trimmed);
      setNewItem('');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div>
      {label && <label className="block text-sm font-medium text-gray-300 mb-2">{label}</label>}

      <div className="space-y-2 mb-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="text"
              value={item}
              onChange={(e) => onUpdate(i, e.target.value)}
              className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
            />
            <button
              type="button"
              onClick={() => onRemove(i)}
              className="p-2 text-gray-500 hover:text-red-400 transition-colors"
              title="Remove"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || 'Add item...'}
          className="flex-1 px-3 py-2 bg-gray-700/50 border border-gray-600 border-dashed rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!newItem.trim()}
          className="px-3 py-2 text-sm text-osprey-400 hover:text-osprey-300 disabled:text-gray-600 transition-colors"
        >
          + Add
        </button>
      </div>
    </div>
  );
}
