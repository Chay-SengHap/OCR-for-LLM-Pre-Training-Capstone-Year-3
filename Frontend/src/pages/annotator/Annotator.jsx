import React, { useState, useEffect, useRef, useCallback } from 'react';
import './Annotator.css';
import ThemeToggle from '../../components/ThemeToggle';

// User images loaded for annotation
const SAMPLE_ITEMS = [
    {
        image: './images/carbon.png',
        text: 'function calculateMetrics(records) {\n    const total = records.length;\n    const validated = records.filter(r => r.corrected).length;\n    return {\n        total,\n        validated,\n        accuracy: (validated / total) * 100\n    };\n}',
        corrected_output: '',
        corrected: false
    },
    {
        image: './images/photo_2025-04-12_10-36-21.jpg',
        text: 'ជំពូកទី ១៖ ការវិភាគឯកសារ និងទិន្នន័យអក្សរសិល្ប៍ខ្មែរ\n\nការស្រាវជ្រាវលើឯកសារអប់រំ និងប្រវត្តិសាស្ត្រខ្មែរ ដើរតួនាទីយ៉ាងសំខាន់ក្នុងការអភិរក្សភាសា និងវប្បធម៌ជាតិ។ ប្រព័ន្ធ OCR ជួយបំលែងឯកសាររូបភាពទៅជាទម្រង់អត្ថបទឌីជីថល ដើម្បីបម្រើដល់ការរៀនម៉ូដែលបញ្ញាសិប្បនិម្មិត (LLM Pre-training)។',
        corrected_output: '',
        corrected: false
    },
    {
        image: './images/sample.png',
        text: 'ទំព័រគំរូ ៖ ឯកសារអប់រំកម្ពុជា\n\n- កាលបរិច្ឆេទ៖ ឆ្នាំសិក្សា ២០២៥-២០២៦\n- មុខវិជ្ជា៖ វិទ្យាសាស្ត្រកុំព្យូទ័រ និងបញ្ញាសិប្បនិម្មិត\n- គោលបំណង៖ ការបំប្លែងអក្សរពីរូបភាព (Khmer OCR Pipeline)',
        corrected_output: 'ទំព័រគំរូ ៖ ឯកសារអប់រំកម្ពុជា\n\n- កាលបរិច្ឆេទ៖ ឆ្នាំសិក្សា ២០២៥-២០២៦\n- មុខវិជ្ជា៖ វិទ្យាសាស្ត្រកុំព្យូទ័រ និងបញ្ញាសិប្បនិម្មិត (AI)\n- គោលបំណង៖ ការបំប្លែងអក្សរពីរូបភាព (Khmer OCR Pipeline)',
        corrected: true
    }
];

export const Annotator = () => {
    const [items, setItems] = useState(SAMPLE_ITEMS);
    const [activeKey, setActiveKey] = useState(SAMPLE_ITEMS[0]?.image || '');
    const [filter, setFilter] = useState('unsaved'); // 'unsaved' | 'saved'
    const [searchQuery, setSearchQuery] = useState('');
    const [transcription, setTranscription] = useState('');
    const [fontSize, setFontSize] = useState(14);
    const [zoom, setZoom] = useState(100);
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState('');
    const [textPanelWidth, setTextPanelWidth] = useState(480);
    const [isResizing, setIsResizing] = useState(false);

    const viewerBodyRef = useRef(null);
    const textEditorRef = useRef(null);

    // Active item calculation
    const activeItem = items.find((it) => it.image === activeKey);

    // Sync transcription text when active item changes
    useEffect(() => {
        if (activeItem) {
            setTranscription(activeItem.corrected_output || activeItem.text || '');
            setSaveMessage('');
            setZoom(100);
        }
    }, [activeKey]);

    // Stats calculations
    const totalCount = items.length;
    const correctedCount = items.filter((i) => i.corrected).length;
    const unsavedCount = totalCount - correctedCount;

    // Filtered items based on filter tab and search query
    const filteredItems = items.filter((it) => {
        const matchesFilter = filter === 'saved' ? it.corrected : !it.corrected;
        const filename = it.image.split('/').pop().toLowerCase();
        const matchesSearch = searchQuery ? filename.includes(searchQuery.toLowerCase()) : true;
        return matchesFilter && matchesSearch;
    });

    // Save action
    const handleSave = useCallback(async () => {
        if (!activeKey) return;
        setIsSaving(true);
        setSaveMessage('Saving…');

        try {
            // Attempt to sync with backend API if running
            await fetch('/api/correct', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image: activeKey, corrected_output: transcription }),
            }).catch(() => {
                // Backend not connected, will update local state
            });

            // Update local state
            setItems((prevItems) => {
                return prevItems.map((item) => {
                    if (item.image === activeKey) {
                        return {
                            ...item,
                            corrected_output: transcription,
                            corrected: true,
                        };
                    }
                    return item;
                });
            });

            setSaveMessage('✓ Saved');

            // If in "unsaved" tab, advance to next visible unsaved item
            if (filter === 'unsaved') {
                const currentIndex = filteredItems.findIndex((it) => it.image === activeKey);
                const nextItem = filteredItems[currentIndex + 1] || filteredItems[currentIndex - 1];
                if (nextItem) {
                    setActiveKey(nextItem.image);
                }
            }
        } catch (err) {
            setSaveMessage('Error saving');
        } finally {
            setIsSaving(false);
        }
    }, [activeKey, transcription, filter, filteredItems]);

    // Keyboard shortcut: Ctrl + S to save
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                handleSave();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleSave]);

    // Split panel resizing
    const handleMouseDownResize = (e) => {
        e.preventDefault();
        setIsResizing(true);
    };

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isResizing || !viewerBodyRef.current) return;
            const containerRect = viewerBodyRef.current.getBoundingClientRect();
            const newWidth = containerRect.right - e.clientX;
            if (newWidth > 260 && newWidth < containerRect.width - 200) {
                setTextPanelWidth(newWidth);
            }
        };

        const handleMouseUp = () => {
            if (isResizing) setIsResizing(false);
        };

        if (isResizing) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing]);

    // Image Zoom via Ctrl + Wheel
    const handleImageWheel = (e) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -10 : 10;
            setZoom((prev) => Math.min(600, Math.max(30, prev + delta)));
        }
    };

    // Navigation buttons
    const activeIndex = filteredItems.findIndex((it) => it.image === activeKey);
    const hasPrev = activeIndex > 0;
    const hasNext = activeIndex >= 0 && activeIndex < filteredItems.length - 1;

    const goToPrev = () => {
        if (hasPrev) setActiveKey(filteredItems[activeIndex - 1].image);
    };

    const goToNext = () => {
        if (hasNext) setActiveKey(filteredItems[activeIndex + 1].image);
    };

    return (
        <div className="annotator-root">
            {/* Topbar */}
            <header className="annotator-topbar">
                <div className="annotator-brand">
                    <svg className="annotator-brand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
                    </svg>
                    <h1 className="annotator-title">Khmer Edu Doc &ndash; Annotation Review</h1>
                </div>

                <div className="annotator-topbar-right">
                    <div className="annotator-stats">
                        <div className="stat-item">
                            <span>Total:</span>
                            <span className="stat-value">{totalCount}</span>
                        </div>
                        <span>|</span>
                        <div className="stat-item">
                            <span>Unsaved:</span>
                            <span className="stat-value">{unsavedCount}</span>
                        </div>
                        <span>|</span>
                        <div className="stat-item">
                            <span>Corrected:</span>
                            <span className="stat-value highlight">{correctedCount}</span>
                        </div>
                    </div>
                    <ThemeToggle />
                </div>
            </header>

            {/* Layout */}
            <div className="annotator-layout">
                {/* Sidebar */}
                <aside className="annotator-sidebar">
                    <div className="sidebar-controls">
                        <div className="sidebar-search-box">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                type="text"
                                className="sidebar-search-input"
                                placeholder="Search filename…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        <div className="sidebar-filter-tabs">
                            <button
                                type="button"
                                className={`filter-tab ${filter === 'unsaved' ? 'active' : ''}`}
                                onClick={() => setFilter('unsaved')}
                            >
                                Unsaved ({unsavedCount})
                            </button>
                            <button
                                type="button"
                                className={`filter-tab ${filter === 'saved' ? 'active' : ''}`}
                                onClick={() => setFilter('saved')}
                            >
                                Saved ({correctedCount})
                            </button>
                        </div>
                    </div>

                    <div className="sidebar-info">
                        <span>{filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'} found</span>
                    </div>

                    <div className="sidebar-list">
                        {filteredItems.length === 0 ? (
                            <div className="sidebar-empty">No items match your filter.</div>
                        ) : (
                            filteredItems.map((item) => {
                                const filename = item.image.split('/').pop();
                                const isActive = item.image === activeKey;
                                return (
                                    <div
                                        key={item.image}
                                        className={`sidebar-item ${isActive ? 'active' : ''}`}
                                        onClick={() => setActiveKey(item.image)}
                                    >
                                        <img
                                            src={item.image.replace('./images/', '/images/')}
                                            alt=""
                                            className="sidebar-item-thumb"
                                            onError={(e) => {
                                                e.target.style.display = 'none';
                                            }}
                                        />
                                        <div className="sidebar-item-meta">
                                            <div className="sidebar-item-name">{filename}</div>
                                            <div className="sidebar-item-sub">
                                                {item.corrected ? '✓ Corrected' : 'Pending review'}
                                            </div>
                                        </div>
                                        {item.corrected && <span className="sidebar-item-badge">✓</span>}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </aside>

                {/* Main Content Workspace */}
                <main className="annotator-main">
                    {!activeItem ? (
                        <div className="annotator-placeholder">
                            <svg className="annotator-placeholder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                                <circle cx="8.5" cy="8.5" r="1.5" />
                                <polyline points="21 15 16 10 5 21" />
                            </svg>
                            <p>Select an image from the sidebar to review annotations</p>
                        </div>
                    ) : (
                        <div className="annotator-viewer">
                            {/* Viewer Header */}
                            <div className="viewer-header">
                                <div className="viewer-header-left">
                                    <span className="viewer-key">{activeItem.image}</span>
                                    {activeItem.corrected && (
                                        <span className="badge-corrected">✓ Corrected</span>
                                    )}
                                </div>

                                <div className="viewer-nav-actions">
                                    <button
                                        type="button"
                                        className="viewer-nav-btn"
                                        disabled={!hasPrev}
                                        onClick={goToPrev}
                                        title="Previous item"
                                    >
                                        &larr; Prev
                                    </button>
                                    <button
                                        type="button"
                                        className="viewer-nav-btn"
                                        disabled={!hasNext}
                                        onClick={goToNext}
                                        title="Next item"
                                    >
                                        Next &rarr;
                                    </button>
                                </div>
                            </div>

                            {/* Viewer Body with Splitter */}
                            <div className="viewer-body" ref={viewerBodyRef}>
                                {/* Left Panel: Image */}
                                <div className="viewer-img-panel" onWheel={handleImageWheel}>
                                    <div className="viewer-img-container">
                                        <img
                                            src={activeItem.image.replace('./images/', '/images/')}
                                            alt={activeItem.image}
                                            className="viewer-img"
                                            style={{
                                                width: `${zoom}%`,
                                                maxWidth: zoom === 100 ? '100%' : 'none',
                                            }}
                                            onError={(e) => {
                                                e.target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="100%" height="100%" fill="%23e5e7eb"/><text x="50%" y="50%" fill="%236b7280" font-family="sans-serif" font-size="14" text-anchor="middle" dominant-baseline="middle">Image preview unavailable</text></svg>';
                                            }}
                                        />
                                    </div>

                                    {/* Zoom Floating Toolbar */}
                                    <div className="viewer-zoom-toolbar">
                                        <button
                                            type="button"
                                            className="zoom-btn"
                                            onClick={() => setZoom((z) => Math.max(30, z - 15))}
                                            title="Zoom Out"
                                        >
                                            -
                                        </button>
                                        <span className="zoom-label">{zoom}%</span>
                                        <button
                                            type="button"
                                            className="zoom-btn"
                                            onClick={() => setZoom((z) => Math.min(600, z + 15))}
                                            title="Zoom In"
                                        >
                                            +
                                        </button>
                                        <button
                                            type="button"
                                            className="zoom-btn"
                                            onClick={() => setZoom(100)}
                                            title="Reset Zoom"
                                        >
                                            Fit
                                        </button>
                                    </div>
                                </div>

                                {/* Resizer Handle */}
                                <div
                                    className={`viewer-resizer ${isResizing ? 'active' : ''}`}
                                    onMouseDown={handleMouseDownResize}
                                />

                                {/* Right Panel: Transcription Editor */}
                                <div className="viewer-text-panel" style={{ width: `${textPanelWidth}px` }}>
                                    <div className="text-panel-header">
                                        <span className="text-panel-title">Transcription</span>
                                        <div className="font-controls">
                                            <button
                                                type="button"
                                                className="font-btn"
                                                onClick={() => setFontSize((s) => Math.max(10, s - 1))}
                                                title="Decrease font size"
                                            >
                                                A-
                                            </button>
                                            <button
                                                type="button"
                                                className="font-btn"
                                                onClick={() => setFontSize((s) => Math.min(32, s + 1))}
                                                title="Increase font size"
                                            >
                                                A+
                                            </button>
                                        </div>
                                    </div>

                                    <textarea
                                        ref={textEditorRef}
                                        className="text-editor"
                                        style={{ fontSize: `${fontSize}px` }}
                                        value={transcription}
                                        onChange={(e) => setTranscription(e.target.value)}
                                        spellCheck={false}
                                        placeholder="Type or correct transcription text here..."
                                    />

                                    <div className="text-panel-footer">
                                        <div className="save-action-group">
                                            <button
                                                type="button"
                                                className="save-btn"
                                                disabled={isSaving}
                                                onClick={handleSave}
                                            >
                                                {isSaving ? 'Saving…' : 'Save'}
                                            </button>
                                            {saveMessage && (
                                                <span className="save-status-msg">{saveMessage}</span>
                                            )}
                                        </div>
                                        <span className="save-shortcut-hint">Ctrl + S to save</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
};

export default Annotator;
