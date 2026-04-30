import { useMemo, useState, type DragEvent } from 'react'

type TabKey = 'organize' | 'analysis' | 'batch'

type Detection = {
  label: string
  confidence: number
}

type AnalyzeResponse = {
  filename: string
  scene: string | null
  detections: Detection[]
  suggested_name: string
}

type FileMapping = {
  source: string
  original_name: string
  new_name: string
  scene: string | null
  detections: string[]
}

type PreviewResponse = {
  total: number
  ready: number
  skipped: number
  failed: number
  upload_mode?: boolean
  file_mappings: FileMapping[]
}

function App() {
  const [tab, setTab] = useState<TabKey>('organize')
  const [directory, setDirectory] = useState('')
  const [imagePath, setImagePath] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('Ready to process')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [selectedAnalysisFile, setSelectedAnalysisFile] = useState<File | null>(null)

  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResponse | null>(null)
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null)
  const [applyResult, setApplyResult] = useState<{ successful: number; failed: number } | null>(null)

  const canApply = useMemo(
    () =>
      Boolean(
        previewResult &&
          previewResult.file_mappings.length > 0 &&
          !previewResult.upload_mode
      ),
    [previewResult]
  )

  async function runPreview() {
    setLoading(true)
    setError('')
    setApplyResult(null)
    setStatus('Analyzing directory...')
    try {
      let res: Response
      if (selectedFiles.length > 0) {
        const formData = new FormData()
        selectedFiles.forEach((file) => formData.append('files', file, file.name))
        res = await fetch('/api/organize/preview-upload', {
          method: 'POST',
          body: formData,
        })
      } else {
        res = await fetch('/api/organize/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ directory, recursive: true }),
        })
      }
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Preview failed')
      }
      setPreviewResult(data as PreviewResponse)
      setTab('batch')
      setStatus('Preview complete')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      setStatus('Error')
    } finally {
      setLoading(false)
    }
  }

  async function runAnalyze() {
    setLoading(true)
    setError('')
    setStatus('Running AI analysis...')
    try {
      let res: Response
      if (selectedAnalysisFile) {
        const formData = new FormData()
        formData.append('file', selectedAnalysisFile, selectedAnalysisFile.name)
        res = await fetch('/api/analyze-upload', {
          method: 'POST',
          body: formData,
        })
      } else {
        res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_path: imagePath }),
        })
      }
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Analyze failed')
      }
      setAnalyzeResult(data as AnalyzeResponse)
      setStatus('Analysis complete')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      setStatus('Error')
    } finally {
      setLoading(false)
    }
  }

  async function applyRenames() {
    if (!previewResult) return
    setLoading(true)
    setError('')
    setStatus('Applying renames...')
    try {
      const res = await fetch('/api/organize/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_mappings: previewResult.file_mappings }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Rename failed')
      }
      setApplyResult({ successful: data.successful ?? 0, failed: data.failed ?? 0 })
      setStatus('Rename complete')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      setStatus('Error')
    } finally {
      setLoading(false)
    }
  }

  function onDropPreviewFiles(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const files = Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith('image/'))
    setSelectedFiles(files)
    setStatus(`Selected ${files.length} dropped files`)
  }

  function onDropAnalyzeFile(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const file = Array.from(event.dataTransfer.files).find((f) => f.type.startsWith('image/')) ?? null
    setSelectedAnalysisFile(file)
    setStatus(file ? `Selected ${file.name}` : 'No image found in drop')
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <h1 className="text-xl font-bold tracking-tight text-indigo-950">AutoIndex AI</h1>
          <nav className="hidden gap-6 md:flex">
            {(['organize', 'analysis', 'batch'] as TabKey[]).map((key) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`font-medium capitalize transition ${
                  tab === key ? 'text-indigo-900' : 'text-slate-500 hover:text-indigo-900'
                }`}
              >
                {key}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {tab === 'organize' && (
          <section className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-indigo-700">
                AI-Powered Utility
              </p>
              <h2 className="mb-3 text-4xl font-extrabold tracking-tight text-indigo-950">Organize with AI</h2>
              <p className="mb-8 text-slate-600">Scan a folder and preview semantic filenames before applying.</p>
              <label className="mb-2 block text-sm font-medium text-slate-700">Folder Path</label>
              <input
                className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none ring-indigo-500 focus:ring"
                placeholder="/absolute/path/to/images"
                value={directory}
                onChange={(e) => setDirectory(e.target.value)}
              />
              <div
                className="mb-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600"
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDropPreviewFiles}
              >
                Drag and drop image files/folders here, or use picker buttons below.
              </div>
              <div className="mb-4 flex flex-wrap gap-3">
                <label className="cursor-pointer rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-300">
                  Select Files
                  <input
                    hidden
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
                  />
                </label>
                <label className="cursor-pointer rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-300">
                  Select Folder
                  <input
                    hidden
                    type="file"
                    multiple
                    {...({ webkitdirectory: '' } as Record<string, string>)}
                    onChange={(e) => setSelectedFiles(Array.from(e.target.files ?? []))}
                  />
                </label>
                {selectedFiles.length > 0 && (
                  <span className="self-center text-xs text-slate-600">
                    {selectedFiles.length} files selected (upload mode)
                  </span>
                )}
              </div>
              <button
                disabled={loading || (!directory.trim() && selectedFiles.length === 0)}
                onClick={runPreview}
                className="rounded-lg bg-indigo-900 px-5 py-3 font-semibold text-white transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Working...' : 'Analyze Folder'}
              </button>
            </div>
            <aside className="md:col-span-4 space-y-4">
              <div className="rounded-2xl bg-indigo-950 p-6 text-indigo-100">
                <p className="mb-2 text-xs uppercase tracking-widest">Neural Analysis</p>
                <p className="text-sm">Detects objects and proposes descriptive, sortable filenames.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="mb-1 text-sm font-semibold text-slate-900">Workflow</p>
                <p className="text-sm text-slate-600">Upload path → Deconstruct → Apply optimized names.</p>
              </div>
            </aside>
          </section>
        )}

        {tab === 'analysis' && (
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="mb-4 text-2xl font-bold text-indigo-950">AI Analysis</h2>
              <label className="mb-2 block text-sm font-medium text-slate-700">Image Path</label>
              <input
                className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none ring-indigo-500 focus:ring"
                placeholder="/absolute/path/to/image.jpg"
                value={imagePath}
                onChange={(e) => setImagePath(e.target.value)}
              />
              <div
                className="mb-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600"
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDropAnalyzeFile}
              >
                Drag and drop one image here, or use file picker.
              </div>
              <label className="mb-4 inline-block cursor-pointer rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-300">
                Select Image
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelectedAnalysisFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {selectedAnalysisFile && (
                <p className="mb-4 text-xs text-slate-600">Selected: {selectedAnalysisFile.name} (upload mode)</p>
              )}
              <button
                disabled={loading || (!imagePath.trim() && !selectedAnalysisFile)}
                onClick={runAnalyze}
                className="rounded-lg bg-indigo-900 px-5 py-3 font-semibold text-white transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Analyzing...' : 'Analyze Image'}
              </button>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Suggested Filename</p>
                <p className="mt-2 text-lg font-semibold text-indigo-900">
                  {analyzeResult?.suggested_name ?? 'Run analysis to generate a filename'}
                </p>
                <p className="mt-4 text-sm text-slate-600">Scene: {analyzeResult?.scene ?? 'N/A'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Detections</p>
                <div className="flex flex-wrap gap-2">
                  {(analyzeResult?.detections ?? []).slice(0, 10).map((d, idx) => (
                    <span key={`${d.label}-${idx}`} className="rounded-full bg-indigo-100 px-3 py-1 text-sm text-indigo-800">
                      {d.label} ({Math.round(d.confidence * 100)}%)
                    </span>
                  ))}
                  {!analyzeResult?.detections?.length && (
                    <span className="text-sm text-slate-500">No detections yet.</span>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'batch' && (
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="mb-5 flex items-end justify-between">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight text-indigo-950">
                    {previewResult?.ready ?? 0} Files Ready
                  </h2>
                  <p className="text-slate-600">Review suggestions, then apply all in one action.</p>
                </div>
              </div>
              <div className="max-h-[480px] space-y-3 overflow-auto pr-1">
                {(previewResult?.file_mappings ?? []).map((item) => (
                  <div key={item.source} className="rounded-xl border border-slate-200 p-4">
                    <p className="text-xs uppercase tracking-widest text-slate-500">Original</p>
                    <p className="font-medium text-slate-900">{item.original_name}</p>
                    <p className="mt-2 text-xs uppercase tracking-widest text-indigo-700">Suggested</p>
                    <p className="font-semibold text-indigo-900">
                      {item.new_name}
                      {item.original_name.includes('.') ? item.original_name.slice(item.original_name.lastIndexOf('.')) : ''}
                    </p>
                  </div>
                ))}
                {!previewResult?.file_mappings?.length && (
                  <p className="text-sm text-slate-500">Run folder analysis from Organize first.</p>
                )}
              </div>
            </div>
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="mb-3 text-sm font-semibold text-slate-900">Processing Specs</p>
                <div className="space-y-2 text-sm">
                  <p>Total scanned: {previewResult?.total ?? 0}</p>
                  <p>Ready: {previewResult?.ready ?? 0}</p>
                  <p>Skipped: {previewResult?.skipped ?? 0}</p>
                  <p>Failed: {previewResult?.failed ?? 0}</p>
                </div>
              </div>
              <button
                disabled={loading || !canApply}
                onClick={applyRenames}
                className="w-full rounded-lg bg-indigo-900 px-5 py-4 text-lg font-bold text-white transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Applying...' : 'Rename All Ready Files'}
              </button>
              {previewResult?.upload_mode && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Upload mode preview cannot rename original disk files. Use folder path mode to apply renames.
                </div>
              )}
              {applyResult && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  Applied. Success: {applyResult.successful}, Failed: {applyResult.failed}
                </div>
              )}
            </aside>
          </section>
        )}
      </main>

      <footer className="fixed bottom-0 left-0 w-full border-t border-slate-200 bg-white/95 px-6 py-2 text-xs text-slate-600 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <span>{status}</span>
          <span>AutoIndex AI Web</span>
        </div>
      </footer>
    </div>
  )
}

export default App