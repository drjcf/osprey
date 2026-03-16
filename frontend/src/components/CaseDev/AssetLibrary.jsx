import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { listAssets, uploadAsset, deleteAsset } from '../../services/caseDevApi';

const BODY_SYSTEMS = ['cardiac', 'pulmonary', 'abdominal', 'neurological', 'musculoskeletal', 'dermatological', 'vitals', 'general'];
const EXAM_TYPES = ['auscultation', 'palpation', 'percussion', 'inspection', 'vitals', 'imaging', 'other'];

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * AssetLibrary — Browse, upload, and manage clinical exam assets.
 */
export default function AssetLibrary() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterSystem, setFilterSystem] = useState('');
  const [filterType, setFilterType] = useState('');

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadMeta, setUploadMeta] = useState({
    bodySystem: 'cardiac',
    examType: 'auscultation',
    finding: '',
    variant: 'pathological',
    tags: '',
    description: '',
  });

  const loadAssets = () => {
    setLoading(true);
    listAssets({
      bodySystem: filterSystem || undefined,
      type: filterType || undefined,
    })
      .then(setAssets)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAssets();
  }, [filterSystem, filterType]);

  const handleUpload = async () => {
    if (!uploadFile || !uploadMeta.finding.trim()) {
      toast.error('Select a file and enter a finding name');
      return;
    }

    setUploading(true);
    try {
      const asset = await uploadAsset(uploadFile, uploadMeta);
      toast.success(`Uploaded: ${asset.assetId}`);
      setUploadFile(null);
      setUploadMeta((m) => ({ ...m, finding: '', tags: '', description: '' }));
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadAssets();
    } catch (err) {
      toast.error(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (assetId) => {
    if (!confirm(`Delete asset "${assetId}"? This cannot be undone.`)) return;
    try {
      await deleteAsset(assetId);
      toast.success('Asset deleted');
      loadAssets();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Group assets by body system
  const grouped = {};
  for (const asset of assets) {
    const sys = asset.bodySystem || 'general';
    if (!grouped[sys]) grouped[sys] = [];
    grouped[sys].push(asset);
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dev')}
            className="text-gray-400 hover:text-white text-sm transition-colors"
          >
            &larr; Back to Cases
          </button>
          <h1 className="text-xl font-bold text-white">Asset Library</h1>
        </div>
        <span className="text-gray-500 text-sm">{assets.length} asset(s)</span>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {/* Filters */}
        <div className="flex gap-3 mb-6">
          <select
            value={filterSystem}
            onChange={(e) => setFilterSystem(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
          >
            <option value="">All Body Systems</option>
            {BODY_SYSTEMS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
          >
            <option value="">All Types</option>
            <option value="video">Video</option>
            <option value="audio">Audio</option>
            <option value="image">Image</option>
          </select>
        </div>

        {/* Asset List */}
        {loading && (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!loading && assets.length === 0 && (
          <p className="text-gray-500 text-center py-8">No assets found. Upload your first asset below.</p>
        )}

        {!loading && Object.entries(grouped).sort().map(([system, sysAssets]) => (
          <div key={system} className="mb-6">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
              {system} ({sysAssets.length})
            </h3>
            <div className="space-y-2">
              {sysAssets.map((asset) => (
                <div
                  key={asset.assetId}
                  className="p-4 bg-gray-800 border border-gray-700 rounded-lg flex items-center justify-between"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-1.5 py-0.5 rounded ${
                        asset.type === 'video' ? 'bg-blue-400/10 text-blue-400' :
                        asset.type === 'audio' ? 'bg-green-400/10 text-green-400' :
                        'bg-purple-400/10 text-purple-400'
                      }`}>
                        {asset.type}
                      </span>
                      <span className="text-sm text-white font-medium">{asset.finding}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span>{asset.examType}</span>
                      <span>{asset.mimeType}</span>
                      <span>{formatBytes(asset.fileSize)}</span>
                    </div>
                    <p className="text-xs text-gray-600 font-mono mt-1">{asset.servePath}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-4 shrink-0">
                    {asset.downloadUrl && (
                      <a
                        href={asset.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 text-xs text-gray-400 hover:text-white border border-gray-600 rounded transition-colors"
                      >
                        Preview
                      </a>
                    )}
                    <button
                      onClick={() => handleDelete(asset.assetId)}
                      className="px-2.5 py-1 text-xs text-gray-400 hover:text-red-400 border border-gray-600 hover:border-red-600 rounded transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Upload Section */}
        <div className="mt-8 p-6 bg-gray-800/50 border border-gray-700 rounded-xl">
          <h3 className="text-lg font-semibold text-white mb-4">Upload New Asset</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">File *</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*,image/*"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-gray-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:bg-gray-700 file:text-gray-300 hover:file:bg-gray-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Finding Name *</label>
              <input
                type="text"
                value={uploadMeta.finding}
                onChange={(e) => setUploadMeta((m) => ({ ...m, finding: e.target.value }))}
                placeholder="e.g., S3 Gallop"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Body System *</label>
              <select
                value={uploadMeta.bodySystem}
                onChange={(e) => setUploadMeta((m) => ({ ...m, bodySystem: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                {BODY_SYSTEMS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Exam Type *</label>
              <select
                value={uploadMeta.examType}
                onChange={(e) => setUploadMeta((m) => ({ ...m, examType: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Variant</label>
              <select
                value={uploadMeta.variant}
                onChange={(e) => setUploadMeta((m) => ({ ...m, variant: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                <option value="pathological">Pathological</option>
                <option value="normal">Normal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Tags (comma-sep)</label>
              <input
                type="text"
                value={uploadMeta.tags}
                onChange={(e) => setUploadMeta((m) => ({ ...m, tags: e.target.value }))}
                placeholder="e.g., s3,gallop"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-400 mb-1">Description</label>
            <input
              type="text"
              value={uploadMeta.description}
              onChange={(e) => setUploadMeta((m) => ({ ...m, description: e.target.value }))}
              placeholder="Optional description"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>

          <button
            onClick={handleUpload}
            disabled={uploading || !uploadFile || !uploadMeta.finding.trim()}
            className="px-5 py-2 text-sm bg-osprey-600 hover:bg-osprey-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? 'Uploading...' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}
