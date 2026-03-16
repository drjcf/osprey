import React, { useEffect, useState } from 'react';
import { listAssets } from '../../services/caseDevApi';

const BODY_SYSTEMS = ['', 'cardiac', 'pulmonary', 'abdominal', 'neurological', 'musculoskeletal', 'dermatological', 'vitals', 'general'];
const ASSET_TYPES = ['', 'video', 'audio', 'image'];

/**
 * AssetPicker — Modal for selecting an asset from the library.
 *
 * @param {{ open: boolean, onClose: () => void, onSelect: (asset: Object) => void, filterType?: string, filterSystem?: string }} props
 */
export default function AssetPicker({ open, onClose, onSelect, filterType, filterSystem }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [system, setSystem] = useState(filterSystem || '');
  const [type, setType] = useState(filterType || '');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    listAssets({
      bodySystem: system || undefined,
      type: type || undefined,
    })
      .then(setAssets)
      .catch(() => setAssets([]))
      .finally(() => setLoading(false));
  }, [open, system, type]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-2xl max-h-[80vh] bg-gray-800 border border-gray-700 rounded-xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-700 flex items-center justify-between shrink-0">
          <h3 className="text-lg font-semibold text-white">Select Asset</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-gray-700 flex gap-3 shrink-0">
          <select
            value={system}
            onChange={(e) => setSystem(e.target.value)}
            className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
          >
            {BODY_SYSTEMS.map((s) => (
              <option key={s} value={s}>{s || 'All Systems'}</option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
          >
            {ASSET_TYPES.map((t) => (
              <option key={t} value={t}>{t || 'All Types'}</option>
            ))}
          </select>
        </div>

        {/* Asset List */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading && (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-osprey-400 border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {!loading && assets.length === 0 && (
            <p className="text-gray-500 text-sm text-center py-8">
              No assets found. Upload assets in the Asset Library first.
            </p>
          )}

          <div className="space-y-2">
            {assets.map((asset) => (
              <button
                key={asset.assetId}
                onClick={() => { onSelect(asset); onClose(); }}
                className="w-full text-left p-3 bg-gray-700/50 hover:bg-gray-700 border border-gray-600 hover:border-osprey-500 rounded-lg transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-1.5 py-0.5 bg-gray-600 text-gray-300 rounded">
                        {asset.type}
                      </span>
                      <span className="text-sm text-white font-medium truncate">
                        {asset.finding}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                      <span>{asset.bodySystem}</span>
                      <span>&middot;</span>
                      <span>{asset.examType}</span>
                      <span>&middot;</span>
                      <span>{formatBytes(asset.fileSize)}</span>
                    </div>
                    <p className="text-xs text-gray-500 font-mono mt-1 truncate">
                      {asset.servePath}
                    </p>
                  </div>
                  <svg className="w-4 h-4 text-gray-500 shrink-0 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
